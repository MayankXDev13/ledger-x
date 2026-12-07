import { useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  Text,
  View,
  TextInput,
  Pressable,
  ActivityIndicator,
} from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import * as ScreenCapture from "expo-screen-capture";
import { Ionicons } from "@expo/vector-icons";
import {
  isLockEnabled,
  loadAttemptState,
  resetAttempts,
  saveAttemptState,
  subscribeLockChange,
  verifyPin,
} from "@/lib/app-lock";
import {
  isLocked,
  nextBackgroundedAt,
  recordFailure,
  shouldRelock,
} from "@/lib/app-lock-core";
import { useAuth } from "@/hooks/useAuth";
import { useAppearance } from "@/lib/appearance-provider";
import { BrandLogo } from "@/components/BrandLogo";
import { announce } from "@/lib/announce";

const AUTO_LOCK_MS = 60_000;

/**
 * Device-local lock gate (tasks 9.3/9.4):
 * - cold start locks when a PIN is set,
 * - backgrounding past the auto-lock timer re-locks,
 * - biometrics unlock with PIN fallback,
 * - the app-switcher snapshot is masked via expo-screen-capture,
 * - five consecutive wrong PINs start an exponential cooldown.
 *
 * The lock belongs to the signed-in session: a signed-out app is never
 * locked, and the gate re-reads the lock when the session changes so a
 * sign-out releases the app immediately.
 */
export function AppLockGate({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  const { colors } = useAppearance();
  const [checking, setChecking] = useState(true);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [attempts, setAttempts] = useState(0);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [lockOn, setLockOn] = useState(false);
  const backgroundedAt = useRef<number | null>(null);
  const userId = session?.user.id ?? null;
  const lastEvaluatedUserId = useRef<string | null | undefined>(undefined);
  // Read inside the AppState listener, which must not be re-subscribed on
  // every session change.
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  // Mask the app-switcher snapshot only while app lock is enabled.
  // When the lock is off, screenshots stay available (e.g. sharing a
  // statement image), per spec: masking is required only with lock on.
  useEffect(() => {
    if (lockOn) {
      ScreenCapture.preventScreenCaptureAsync().catch(() => undefined);
    } else {
      ScreenCapture.allowScreenCaptureAsync().catch(() => undefined);
    }
  }, [lockOn]);

  const evaluate = useCallback(async () => {
    // The session is not resolved yet. Keep waiting so the app is never
    // briefly unlocked in front of ledger content.
    if (loading) return;

    // Only re-lock on cold start or when the signed-in user actually changes —
    // never on background session revalidations (which would loop iOS biometrics).
    if (lastEvaluatedUserId.current === userId) return;
    lastEvaluatedUserId.current = userId;

    const enabled = await isLockEnabled();
    setLockOn(enabled);
    // Without a session there is nothing to protect: the lock is removed
    // with the session, so a signed-out app goes straight to the login
    // screen instead of a PIN prompt.
    if (!enabled || !userId) {
      setLocked(false);
      setChecking(false);
      return;
    }
    setLocked(true);
    setChecking(false);

    const biometrics = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    setBioAvailable(biometrics && enrolled);
  }, [loading, userId]);

  const tryBiometrics = useCallback(async () => {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Unlock Ledger-X",
      fallbackLabel: "Use PIN",
    });
    if (result.success) {
      setLocked(false);
      setAttempts(0);
      await resetAttempts();
    }
  }, []);

  useEffect(() => {
    evaluate();
  }, [evaluate]);

  // Sync lockOn & biometrics immediately when the user toggles App Lock in Profile.
  useEffect(() => {
    return subscribeLockChange((enabled) => {
      setLockOn(enabled);
      if (!enabled) {
        setLocked(false);
        return;
      }
      Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
      ])
        .then(([biometrics, enrolled]) => setBioAvailable(biometrics && enrolled))
        .catch(() => setBioAvailable(false));
    });
  }, []);

  // Live 1-second tick while a wrong-PIN cooldown is active so the countdown
  // updates and the Unlock button re-enables automatically when it expires.
  useEffect(() => {
    if (cooldownUntil === null) return;
    setNowMs(Date.now());
    if (cooldownUntil <= Date.now()) {
      setCooldownUntil(null);
      return;
    }
    const timer = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= cooldownUntil) {
        setCooldownUntil(null);
        setError(null);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownUntil]);

  // Auto-lock on background past the timer.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      const now = Date.now();
      const transition = nextBackgroundedAt(backgroundedAt.current, state, now);
      backgroundedAt.current = transition.next;
      if (
        transition.shouldCheckRelock &&
        shouldRelock(transition.elapsedSince, now, { autoLockMs: AUTO_LOCK_MS })
      ) {
        isLockEnabled().then((enabled) => {
          // A signed-out app has no lock to return to.
          if (enabled && sessionRef.current) {
            setLocked(true);
            setPin("");
            setError(null);
          }
        });
      }
    });

    return () => subscription.remove();
  }, []);

  const submitPin = async () => {
    if (pin.length < 4) return;
    const now = Date.now();
    if (cooldownUntil !== null && cooldownUntil > now) return;
    const state = await loadAttemptState();

    if (isLocked(state, now)) {
      setCooldownUntil(state.lockedUntil);
      setError("Too many attempts — wait for the cooldown");
      announce("Too many attempts. Wait for the cooldown before trying again.");
      return;
    }

    const ok = await verifyPin(pin);
    if (ok) {
      setLocked(false);
      setPin("");
      setError(null);
      setAttempts(0);
      await resetAttempts();
      return;
    }

    const next = recordFailure(state, now);
    await saveAttemptState(next);
    setAttempts(next.consecutiveFailures);
    setCooldownUntil(next.lockedUntil);
    const failureMessage = next.lockedUntil
      ? "Too many attempts — wait for the cooldown"
      : "Incorrect PIN";
    setError(failureMessage);
    announce(failureMessage);
    setPin("");
  };

  if (checking) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  if (!locked) return <>{children}</>;

  const cooldownRemaining =
    cooldownUntil !== null ? Math.max(0, cooldownUntil - nowMs) : 0;

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.bg,
        justifyContent: "center",
        paddingHorizontal: 32,
      }}
    >
      <View style={{ alignItems: "center", marginBottom: 28 }}>
        <View style={{ marginBottom: 16 }}>
          <BrandLogo size={58} />
        </View>
        <Text style={{ color: colors.ink, fontSize: 20, fontWeight: "700" }}>
          Ledger-X is locked
        </Text>
        <Text style={{ color: colors.inkMuted, fontSize: 13, marginTop: 6 }}>
          Enter your PIN to continue
        </Text>
      </View>

      <TextInput
        value={pin}
        onChangeText={(text) => {
          setPin(text.replace(/\D/g, "").slice(0, 6));
          setError(null);
        }}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={6}
        placeholder="••••"
        placeholderTextColor={colors.inkFaint}
        style={{
          borderWidth: 1,
          borderColor: colors.line,
          borderRadius: 12,
          backgroundColor: colors.surface,
          color: colors.ink,
          fontSize: 22,
          letterSpacing: 12,
          textAlign: "center",
          paddingVertical: 14,
          marginBottom: 12,
        }}
        onSubmitEditing={submitPin}
      />

      {error && (
        <View accessibilityLiveRegion="assertive">
        <Text style={{ color: colors.dangerText, fontSize: 13, textAlign: "center" }}>
          {error}
          {cooldownRemaining > 0
            ? ` (${Math.ceil(cooldownRemaining / 1000)}s)`
            : ""}
        </Text>
        </View>
      )}
      {attempts > 0 && attempts < 5 && !error && (
        <Text style={{ color: colors.inkMuted, fontSize: 11, textAlign: "center" }}>
          {attempts} failed attempt{attempts === 1 ? "" : "s"}
        </Text>
      )}

      <Pressable
            accessibilityRole="button"
        accessibilityLabel="Unlock Ledger-X"
        accessibilityState={{ disabled: cooldownRemaining > 0 || pin.length < 4 }}
        onPress={submitPin}
        disabled={cooldownRemaining > 0 || pin.length < 4}
        style={{
          backgroundColor: cooldownRemaining > 0 || pin.length < 4 ? colors.surfaceRaised : colors.brandFill,
          borderRadius: 12,
          paddingVertical: 14,
          alignItems: "center",
          marginTop: 12,
        }}
      >
        <Text
          style={{
            color: cooldownRemaining > 0 || pin.length < 4 ? colors.inkMuted : colors.white,
            fontWeight: "700",
            fontSize: 14,
          }}
        >
          Unlock
        </Text>
      </Pressable>

      {bioAvailable && (
        <Pressable
            accessibilityRole="button"
          accessibilityLabel="Unlock with biometrics"
          onPress={tryBiometrics}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            marginTop: 18,
          }}
        >
          <Ionicons name="finger-print" size={20} color={colors.brand} />
          <Text style={{ color: colors.brand, fontSize: 13, fontWeight: "600" }}>
            Use biometrics instead
          </Text>
        </Pressable>
      )}
    </View>
  );
}
