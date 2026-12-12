import { useMemo, useRef, useState } from "react";
import { View, Text, ScrollView, TextInput, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { balanceAfterEntry, balanceStatus } from "@ledger-x/ledger-cache/customers";
import { Button } from "@/components/Button";
import { PaymentMethodSelector } from "@/components/PaymentMethodSelector";
import { useCustomerBalances } from "@/hooks/useCustomers";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { useAppearance } from "@/lib/appearance-provider";
import { projectBalances } from "@/lib/balance-projection";
import { parseWholeRupeAmount } from "@/lib/amount";
import { announce } from "@/lib/announce";
import type { Customer, PaymentMethod } from "@/lib/api";
import { formatCurrency } from "@/types/database";

interface EntryFormProps {
  customer: Pick<Customer, "id" | "name" | "phone" | "isSample">;
  type: "credit" | "debit";
  initialPaymentMethod?: PaymentMethod | null;
  onChangeCustomer?: () => void;
  onSavingChange?: (saving: boolean) => void;
  onSaved: () => void;
  onCancel: () => void;
}

function describeBalance(value: number) {
  return value === 0 ? "Settled" : `${balanceStatus(value)} ${formatCurrency(Math.abs(value))}`;
}

export function EntryForm({
  customer,
  type,
  initialPaymentMethod = null,
  onChangeCustomer,
  onSaved,
  onCancel,
  onSavingChange,
}: EntryFormProps) {
  const { colors } = useAppearance();
  const { bottom } = useSafeAreaInsets();
  const { queueTransaction, pendingCustomers, queuedEntries, isOnline } = useOfflineQueue();
  const balances = useCustomerBalances();
  const projection = useMemo(
    () => projectBalances(balances.data, pendingCustomers, queuedEntries),
    [balances.data, pendingCustomers, queuedEntries],
  );
  const current =
    balances.isError && isOnline ? undefined : projection.balances[customer.id]?.outstanding;
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<PaymentMethod | null>(initialPaymentMethod);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [validate, setValidate] = useState(false);
  const parsed = parseWholeRupeAmount(amount);
  const next = parsed.ok ? balanceAfterEntry(current, type, parsed.amount) : undefined;
  const payment = type === "debit";

  const submit = async () => {
    if (inFlight.current) return;
    if (!parsed.ok) {
      setValidate(true);
      announce(parsed.error);
      return;
    }
    inFlight.current = true;
    onSavingChange?.(true);
    setSaving(true);
    setError(null);
    try {
      await queueTransaction({
        customerId: customer.id,
        amount: parsed.amount,
        type,
        paymentMethod: method,
        note: note || undefined,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save entry";
      setError(message);
      announce(message);
      inFlight.current = false;
      setSaving(false);
      return;
    } finally {
      onSavingChange?.(false);
    }
    announce(payment ? "Payment recorded" : "Credit added to the ledger");
    onSaved();
  };

  return (
    <ScrollView
      className="flex-1"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom + 24, gap: 16 }}
    >
      <View className="flex-row items-center gap-3 border-b border-line py-3">
        <View className="flex-1">
          <Text className="font-mukta-semibold text-lg text-ink">{customer.name}</Text>
          <Text className="font-mukta text-sm text-ink-muted">
            {customer.phone}
            {customer.isSample && " · Sample"}
          </Text>
        </View>
        {onChangeCustomer && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change customer"
            className="min-h-[48px] justify-center active:opacity-70"
            onPress={onChangeCustomer}
            disabled={saving}
          >
            <Text className="font-mukta-semibold text-base text-brand-primary-text">Change</Text>
          </Pressable>
        )}
      </View>
      <View>
        <View className="mb-2 flex-row flex-wrap justify-between gap-x-2">
          <Text className="font-mukta-medium text-sm text-ink-muted">Amount</Text>
          {current !== undefined && (
            <Text className="font-mukta-semibold text-sm text-ink">
              {!isOnline && "Offline · "}
              {describeBalance(current)}
            </Text>
          )}
        </View>
        <View className="flex-row items-center gap-2 rounded-xl border border-line bg-surface px-4">
          <Text className="font-mukta-semibold text-2xl text-ink-muted">₹</Text>
          <TextInput
            className={`min-h-[60px] flex-1 font-mukta-bold text-[26px] ${payment && parsed.ok ? "text-positive" : "text-ink"}`}
            placeholder="0"
            placeholderTextColor={colors.inkMuted}
            accessibilityLabel="Amount in whole rupees"
            keyboardType="number-pad"
            value={amount}
            editable={!saving}
            onChangeText={setAmount}
            onBlur={() => setValidate(!!amount)}
          />
        </View>
        {validate && !parsed.ok && (
          <Text accessibilityLiveRegion="polite" className="mt-2 text-sm text-danger-text">
            {parsed.error}
          </Text>
        )}
        <View className="flex-row flex-wrap items-center justify-between gap-x-2">
          {next !== undefined && (
            <Text accessibilityLiveRegion="polite" className="py-2 font-mukta text-sm text-ink">
              After saving · <Text className="font-mukta-bold">{describeBalance(next)}</Text>
            </Text>
          )}
          {payment && current !== undefined && current > 0 && (
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => setAmount(String(current))}
              className="ml-auto min-h-[48px] justify-center active:opacity-70"
            >
              <Text className="font-mukta-semibold text-base text-brand-primary-text">
                Use full amount
              </Text>
            </Pressable>
          )}
        </View>
      </View>
      <PaymentMethodSelector value={method} onChange={setMethod} disabled={saving} />
      <TextInput
        className="min-h-[52px] rounded-xl border border-line bg-surface px-4 py-3 font-mukta text-base text-ink"
        placeholder="Add a note (optional)"
        accessibilityLabel="Note (optional)"
        placeholderTextColor={colors.inkMuted}
        editable={!saving}
        value={note}
        onChangeText={setNote}
        multiline
      />
      {!isOnline && (
        <Text className="text-sm text-ink-muted">
          Offline · This entry will sync when you reconnect.
        </Text>
      )}
      {error && (
        <Text accessibilityLiveRegion="polite" className="text-sm text-danger-text">
          {error}
        </Text>
      )}
      <Button title={payment ? "Record payment" : "Add credit"} loading={saving} onPress={submit} />
      <Button title="Cancel" variant="ghost" onPress={onCancel} disabled={saving} />
    </ScrollView>
  );
}
