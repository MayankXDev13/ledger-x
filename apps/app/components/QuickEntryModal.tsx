import { useRef, useState } from "react";
import {
  View,
  Text,
  Modal,
  Pressable,
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { balanceStatus, customerMatcher } from "@ledger-x/ledger-cache/customers";
import type { Customer, PaymentMethod } from "@/lib/api";
import { useAppearance } from "@/lib/appearance-provider";
import { useCustomerDirectory } from "@/hooks/useCustomerDirectory";
import { Button } from "./Button";
import { EntryForm } from "./EntryForm";
import { ErrorState } from "./ErrorState";
import { MoneyText } from "./MoneyText";
import { CustomerSearch } from "./CustomerSearch";

interface QuickEntryModalProps {
  visible: boolean;
  onClose: () => void;
  type: "credit" | "debit";
  initialPaymentMethod?: PaymentMethod | null;
  onEntryAdded?: () => void;
}

export function QuickEntryModal({
  visible,
  onClose,
  type,
  initialPaymentMethod,
  onEntryAdded,
}: QuickEntryModalProps) {
  const insets = useSafeAreaInsets();
  const { colors, themeVars } = useAppearance();
  const saving = useRef(false);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [query, setQuery] = useState("");
  const { customersQuery, customers, balances, balancesQuery, isOnline } =
    useCustomerDirectory(visible);

  const close = () => {
    setSelected(null);
    setQuery("");
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => {
        if (saving.current) return;
        if (selected) setSelected(null);
        else close();
      }}
    >
      <KeyboardAvoidingView
        className="flex-1 bg-bg"
        style={themeVars}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View
          className="px-5 pb-3 border-b border-line"
          style={{ paddingTop: 16 }}
        >
          <View className="flex-row items-center gap-2">
            <Text accessibilityRole="header" className="flex-1 font-mukta-bold text-2xl text-ink">
              {type === "credit" ? "Give credit (Udhar)" : "Record payment"}
            </Text>
            {!selected && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel"
                onPress={close}
                className="min-h-[48px] min-w-[48px] items-center justify-center active:opacity-70"
              >
                <Ionicons name="close" size={24} color={colors.ink} />
              </Pressable>
            )}
          </View>
          {!selected && customers.length > 0 && (
            <CustomerSearch value={query} onChange={setQuery} />
          )}
        </View>
        {selected ? (
          <EntryForm
            customer={selected}
            type={type}
            initialPaymentMethod={initialPaymentMethod}
            onSavingChange={(active) => {
              saving.current = active;
            }}
            onSaved={() => {
              close();
              onEntryAdded?.();
            }}
            onCancel={close}
            onChangeCustomer={() => {
              setSelected(null);
              setQuery("");
            }}
          />
        ) : customers.length === 0 ? (
          <View className="flex-1 justify-center items-center gap-4 px-5">
            {customersQuery.isLoading ? (
              <ActivityIndicator color={colors.brand} />
            ) : customersQuery.isError ? (
              <ErrorState
                title="Could not load customers"
                onRetry={() => customersQuery.refetch()}
              />
            ) : (
              <>
                <Text className="font-mukta text-base text-ink-muted">
                  Add a customer before recording an entry.
                </Text>
                <Button
                  title="Add customer"
                  onPress={() => {
                    close();
                    router.push("/customers/add");
                  }}
                />
              </>
            )}
          </View>
        ) : (
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={customers.filter(customerMatcher(query))}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 16 }}
            ListHeaderComponent={
              customersQuery.isError ? (
                <Button
                  title="Customers may be outdated · Retry"
                  variant="ghost"
                  onPress={() => customersQuery.refetch()}
                />
              ) : undefined
            }
            ListEmptyComponent={
              <View className="items-center pt-8">
                <Text className="font-mukta text-base text-ink-muted">No matching customers</Text>
                <Button title="Clear search" variant="ghost" onPress={() => setQuery("")} />
              </View>
            }
            renderItem={({ item }) => {
              const current =
                balancesQuery.isError && isOnline ? undefined : balances[item.id]?.outstanding;
              return (
                <Pressable
                  accessibilityRole="button"
                  className="flex-row items-center gap-3 border-b border-line py-3 active:opacity-70"
                  onPress={() => {
                    Keyboard.dismiss();
                    setSelected(item);
                  }}
                >
                  <View className="flex-1">
                    <Text numberOfLines={2} className="font-mukta-semibold text-base text-ink">
                      {item.name}
                    </Text>
                    <Text className="font-mukta text-sm text-ink-muted">
                      {item.phone}
                      {item.isSample && " · Sample"}
                    </Text>
                  </View>
                  {current !== undefined && (
                    <View className="max-w-[45%] items-end">
                      {current !== 0 && (
                        <MoneyText value={current} numberOfLines={1} adjustsFontSizeToFit />
                      )}
                      <Text className="font-mukta text-sm text-ink-muted">
                        {balanceStatus(current)}
                      </Text>
                    </View>
                  )}
                  <Ionicons name="chevron-forward" size={16} color={colors.inkMuted} />
                </Pressable>
              );
            }}
          />
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}
