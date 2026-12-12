import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import { StatusBar } from "expo-status-bar";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useEffect } from "react";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  useCustomer,
  useDeleteCustomer,
  useUpdateCustomer,
} from "@/hooks/useCustomers";
import { DeleteConfirmationDialog } from "@/components/DeleteConfirmationDialog";
import { useCustomerTransactions } from "@/hooks/useTransactions";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { exportsApi } from "@/lib/api";
import { formatCurrency } from "@/types/database";
import { colors } from "@/lib/theme";
import { announce } from "@/lib/announce";

export default function EditCustomerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [exporting, setExporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const customerQuery = useCustomer(id);
  const updateCustomerMutation = useUpdateCustomer();
  const deleteCustomerMutation = useDeleteCustomer();

  const loading = customerQuery.isLoading;
  const customer = customerQuery.data;
  const ledger = useCustomerTransactions(id, { pageSize: 1 });
  const totals = ledger.data;
  const balance = totals ? totals.totalCredit - totals.totalDebit : null;
  const { queuedEntries } = useOfflineQueue();
  const pending = queuedEntries.some((entry) => entry.customerId === id);
  const canDelete = customer && !pending && !saving && !exporting && !ledger.isLoading &&
    !deleteCustomerMutation.isPending;

  const shareEntries = async () => {
    if (!customer || exporting || pending) return;
    setExporting(true);
    setError(null);
    try {
      if (!FileSystem.cacheDirectory || !(await Sharing.isAvailableAsync())) {
        setError("File sharing is unavailable on this device.");
        return;
      }
      const csv = await exportsApi.transactionsCsv(customer.id);
      const uri = `${FileSystem.cacheDirectory}customer-transactions-${Date.now()}.csv`;
      await FileSystem.writeAsStringAsync(uri, csv);
      await Sharing.shareAsync(uri, { mimeType: "text/csv", dialogTitle: "Export entries" });
    } catch {
      setError("Could not export entries. Check your connection and retry.");
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    if (customerQuery.data) {
      setName(customerQuery.data.name);
      setPhone(customerQuery.data.phone);
    }
  }, [customerQuery.data]);

  useEffect(() => {
    if (customerQuery.error) {
      setError("Failed to load customer");
    }
  }, [customerQuery.error]);

  const validateForm = () => {
    let valid = true;
    setNameError(null);
    setPhoneError(null);

    if (!name.trim()) {
      setNameError("Name is required");
      valid = false;
    }

    if (!phone.trim()) {
      setPhoneError("Phone number is required");
      valid = false;
    } else if (phone.replace(/\D/g, "").length < 10) {
      setPhoneError("Valid phone number required");
      valid = false;
    }

    return valid;
  };

  const onSave = async () => {
    if (!validateForm()) return;

    setSaving(true);
    setError(null);

    try {
      await updateCustomerMutation.mutateAsync({
        id,
        data: {
          name: name.trim(),
          phone: phone.trim(),
        },
      });
      announce("Customer updated");
      router.back();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unexpected error occurred",
      );
      setSaving(false);
    }
  };

  const handleDeleteCustomer = async () => {
    if (!id || !canDelete) return;
    setShowDeleteConfirm(false);
    try {
      await deleteCustomerMutation.mutateAsync(id);
      router.replace("/(tabs)/customers");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete customer",
      );
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={colors.ink} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        style={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={12}
            style={{ minWidth: 44, minHeight: 44, justifyContent: "center", alignItems: "center" }}
            onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={colors.ink} />
          </Pressable>
          <Text style={styles.headerTitle}>Edit Customer</Text>
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Customer Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Full Name"
              accessibilityLabel="Customer name"
              autoCapitalize="words"
              placeholderTextColor={colors.inkFaint}
              value={name}
              onChangeText={(text) => {
                setName(text);
                setNameError(null);
              }}
            />
            {nameError && <Text style={styles.errorText}>{nameError}</Text>}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              style={styles.input}
              placeholder="+91 98765 43210"
              placeholderTextColor={colors.inkFaint}
              value={phone}
              onChangeText={(text) => {
                setPhone(text);
                setPhoneError(null);
              }}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              accessibilityLabel="Phone number"
            />
            {phoneError && <Text style={styles.errorText}>{phoneError}</Text>}
          </View>

          {error && <Text style={styles.errorText}>{error}</Text>}

          <View style={styles.buttonContainer}>
            <Pressable
            accessibilityRole="button"
              accessibilityLabel="Save changes"
              accessibilityState={{ disabled: saving, busy: saving }}
              style={[
                styles.button,
                styles.saveButton,
                saving && styles.buttonDisabled,
              ]}
              onPress={onSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color={colors.ink} />
              ) : (
                <Text style={styles.buttonText}>Save Changes</Text>
              )}
            </Pressable>
          </View>

          <View style={styles.deleteSection}>
            {customer && !customer.isSample && !pending && (
              <Pressable
                accessibilityRole="button"
                style={styles.button}
                onPress={shareEntries}
                disabled={exporting || deleteCustomerMutation.isPending}
              >
                <Text style={{ color: colors.ink }}>
                  {exporting ? "Exporting…" : "Export entries before deleting"}
                </Text>
              </Pressable>
            )}
            <Pressable
            accessibilityRole="button"
              disabled={!canDelete}
              style={[styles.deleteButton, !canDelete && styles.buttonDisabled]}
              onPress={() => setShowDeleteConfirm(true)}
            >
              <Ionicons name="trash-outline" size={20} color={colors.dangerText} />
              <Text style={styles.deleteButtonText}>Delete Customer</Text>
            </Pressable>
            <Text style={styles.deleteWarning}>
              {pending ? "Sync pending entries before deleting." : "Removes this customer and their entries from your active ledger and CSV exports."}
            </Text>
          </View>
        </View>
      </ScrollView>

      <DeleteConfirmationDialog
        visible={showDeleteConfirm}
        title="Remove customer?"
        message={`${customer?.name} · ${customer?.phone}\n${balance == null || !Number.isFinite(balance) || ledger.isError ? "Balance unavailable" : `${totals?.total} ${totals?.total === 1 ? "entry" : "entries"} · ${formatCurrency(Math.abs(balance))} ${balance < 0 ? "advance" : "due"}`}\nRemove this customer and all their entries from your active ledger? This changes your totals. You can’t undo this in the app.`}
        confirmText="Delete"
        onConfirm={handleDeleteCustomer}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      <StatusBar style="light" />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.ink,
  },
  form: {
    paddingHorizontal: 20,
    gap: 20,
  },
  inputGroup: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.inkMuted,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.surfaceRaised,
  },
  errorText: {
    color: colors.dangerText,
    fontSize: 14,
  },
  buttonContainer: {
    marginTop: 8,
  },
  button: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  saveButton: {
    backgroundColor: colors.brandFill,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "600",
  },
  deleteSection: {
    marginTop: 32,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    alignItems: "center",
  },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
  },
  deleteButtonText: {
    color: colors.dangerText,
    fontSize: 15,
    fontWeight: "500",
  },
  deleteWarning: {
    color: colors.inkMuted,
    fontSize: 12,
    marginTop: 8,
    textAlign: "center",
  },
});
