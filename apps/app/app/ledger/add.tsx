import { ActivityIndicator, KeyboardAvoidingView, Platform, Text, View } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { EntryForm } from "@/components/EntryForm";
import { ErrorState } from "@/components/ErrorState";
import { useCustomer, useCustomers } from "@/hooks/useCustomers";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";

export default function AddEntryScreen() {
  const insets = useSafeAreaInsets();
  const { contactId, type } = useLocalSearchParams<{ contactId: string; type: string }>();
  const { pendingCustomers } = useOfflineQueue();
  const pending = pendingCustomers.find((row) => row.id === contactId);
  const query = useCustomer(pending ? undefined : contactId);
  const directory = useCustomers(false);
  const customer = query.data ?? pending ?? directory.data?.find((row) => row.id === contactId);
  const entryType = type === "debit" ? "debit" : "credit";

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg"
      style={{ paddingTop: insets.top + 12 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View className="border-b border-line px-5 pb-3">
        <Text accessibilityRole="header" className="font-mukta-bold text-2xl text-ink">
          {entryType === "credit" ? "Give credit (Udhar)" : "Record payment"}
        </Text>
      </View>
      {customer ? (
        <EntryForm
          customer={customer}
          type={entryType}
          onSaved={() => router.back()}
          onCancel={() => router.back()}
        />
      ) : (
        <View className="flex-1 justify-center gap-3 px-5">
          {query.isLoading ? (
            <ActivityIndicator />
          ) : (
            <ErrorState title="Could not load customer" onRetry={() => query.refetch()} />
          )}
          <Button variant="ghost" title="Cancel" onPress={() => router.back()} />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
