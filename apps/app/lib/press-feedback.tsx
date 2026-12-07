import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Pressable,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { cssInterop } from "nativewind";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

/**
 * The one press-feedback implementation.
 *
 * The visual system asks for 0.8 opacity plus a darker fill over 120ms, and
 * for that transition to disappear when the device requests reduced motion.
 * NativeWind's `active:` variant applies instantly, so the timing lives here.
 */
export const PRESS_DURATION_MS = 120;

/** Reanimated-backed Pressable registered with NativeWind so `className` applies. */
export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
cssInterop(AnimatedPressable, { className: "style" });

/**
 * Per-item press feedback style callback for plain `<Pressable>` rows inside
 * lists, avoiding shared animated state across sibling list items.
 */
export function pressFeedbackStyle(
  extra?: StyleProp<ViewStyle>,
): (state: PressableStateCallbackType) => StyleProp<ViewStyle> {
  return ({ pressed }) => [extra, pressed ? { opacity: 0.8 } : undefined];
}

/**
 * Returns the animated press style and the press handlers for a single
 * `<AnimatedPressable>` instance (never share one hook result across list rows).
 */
export function usePressable() {
  const progress = useSharedValue(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (!cancelled) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => setReduceMotion(enabled),
    );
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value * 0.2,
  }));

  const onPressIn = () => {
    progress.value = reduceMotion
      ? 1
      : withTiming(1, { duration: PRESS_DURATION_MS });
  };

  const onPressOut = () => {
    progress.value = reduceMotion
      ? 0
      : withTiming(0, { duration: PRESS_DURATION_MS });
  };

  return {
    animatedStyle,
    onPressIn,
    onPressOut,
    reduceMotion,
  };
}
