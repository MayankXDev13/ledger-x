import React, { useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Linking,
  Alert,
  Platform,
} from "react-native";
import { useLocalSearchParams, useRouter, Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Transaction } from "@/lib/api";
import { useCustomer } from "@/hooks/useCustomers";
import {
  useDeleteTransaction,
  useInfiniteCustomerTransactions,
  useUpdateTransaction,
} from "@/hooks/useTransactions";
import { useRefreshOnFocus } from "@/hooks/useRefreshOnFocus";
import { EditTransactionModal } from "@/components/EditTransactionModal";
import { DeleteConfirmationDialog } from "@/components/DeleteConfirmationDialog";
import { colors } from "@/lib/theme";
import { formatCurrency } from "@/types/database";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { useFeatureFlags } from "@/lib/feature-flags-provider";
import { entriesNotIn } from "@/lib/queue-core";
import { ErrorState } from "@/components/ErrorState";

interface BalanceData {
  totalCredit: number;
  totalDebit: number;
  balance: number;
}

const PAGE_SIZE = 10;

export default function CustomerDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [typeFilter, setTypeFilter] = useState<"all" | "credit" | "debit">("all");
  const { queuedEntries, pendingCustomers } = useOfflineQueue();
  const { isEnabled } = useFeatureFlags();
  const collectionEnabled = isEnabled("collection");
  const [refreshing, setRefreshing] = useState(false);

  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteEntryId, setDeleteEntryId] = useState<string | null>(null);

  const pendingCustomer = useMemo(
    () => pendingCustomers.find((c) => c.id === id) ?? null,
    [pendingCustomers, id],
  );
  const customerQuery = useCustomer(pendingCustomer ? undefined : id);
  const transactionsQuery = useInfiniteCustomerTransactions(
    pendingCustomer ? undefined : id,
    {
      pageSize: PAGE_SIZE,
    },
  );
  const updateTransactionMutation = useUpdateTransaction();
  const deleteTransactionMutation = useDeleteTransaction();

  const customer =
    customerQuery.data ??
    (pendingCustomer
      ? {
          id: pendingCustomer.id,
          userId: "",
          name: pendingCustomer.name,
          phone: pendingCustomer.phone,
        }
      : null);
  const entries = useMemo<Transaction[]>(() => {
    const pages = transactionsQuery.data?.pages ?? [];
    const seen = new Set<string>();
    const list: Transaction[] = [];
    for (const page of pages) {
      for (const tx of page.data) {
        if (!seen.has(tx.id)) {
          seen.add(tx.id);
          list.push(tx);
        }
      }
    }
    return list;
  }, [transactionsQuery.data]);

  const unseenQueued = useMemo(
    () =>
      entriesNotIn(
        queuedEntries.filter((entry) => entry.customerId === id),
        entries.map((entry) => entry.id),
      ),
    [entries, queuedEntries, id],
  );

  const latestPage = transactionsQuery.data?.pages[0];
  const queuedCredit = unseenQueued
    .filter((entry) => entry.type === "credit")
    .reduce((sum, entry) => sum + entry.amount, 0);
  const queuedDebit = unseenQueued
    .filter((entry) => entry.type === "debit")
    .reduce((sum, entry) => sum + entry.amount, 0);
  const totalCredit = (latestPage?.totalCredit ?? 0) + queuedCredit;
  const totalDebit = (latestPage?.totalDebit ?? 0) + queuedDebit;
  const balance: BalanceData = {
    totalCredit,
    totalDebit,
    balance: totalCredit - totalDebit,
  };

  const loading = pendingCustomer
    ? false
    : customerQuery.isLoading || transactionsQuery.isLoading;
  const loadingMore = transactionsQuery.isFetchingNextPage;
  const hasMore = Boolean(transactionsQuery.hasNextPage);
  const rawError = pendingCustomer
    ? null
    : (customerQuery.error ?? transactionsQuery.error);
  const error = rawError
    ? rawError instanceof Error
      ? rawError.message
      : "Could not load this customer"
    : null;

  /* -------------------- DATA -------------------- */

  const { refetch: refetchTransactions } = transactionsQuery;
  const { refetch: refetchCustomer } = customerQuery;
  const fetchData = useCallback(async () => {
    if (!id) return;
    await Promise.all([refetchCustomer(), refetchTransactions()]);
  }, [id, refetchCustomer, refetchTransactions]);

  useRefreshOnFocus(fetchData);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchData();
    } finally {
      setRefreshing(false);
    }
  };

  const handleLoadMore = () => {
    if (!loading && !loadingMore && hasMore) {
      void transactionsQuery.fetchNextPage();
    }
  };

  /* -------------------- ACTIONS -------------------- */

  const formatAmount = (amount: number, type: string) => {
    const formatted = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
    return type === "credit" ? `+${formatted}` : `-${formatted}`;
  };

  const balanceText = () => {
    if (balance.balance > 0) return `They owe ₹${balance.balance.toFixed(2)}`;
    if (balance.balance < 0)
      return `You owe ₹${Math.abs(balance.balance).toFixed(2)}`;
    return "All settled up";
  };

  const sendSMS = () => {
    if (!customer) return;
    const message = `Ledger Update - Ledger-X\n\nCustomer: ${customer.name}\nBalance: ${balanceText()}`;
    const phone = customer.phone.replace(/\D/g, "");
    const sep = Platform.OS === "ios" ? "&" : "?";
    Linking.openURL(`sms:${phone}${sep}body=${encodeURIComponent(message)}`).catch(
      () => {
        Alert.alert("SMS unavailable", "Could not open the messaging app.");
      },
    );
  };

  const sendWhatsApp = async () => {
    if (!customer) return;
    const message = `Ledger Update - Ledger-X\n\nCustomer: ${customer.name}\nBalance: ${balanceText()}`;
    const phone = customer.phone.replace(/\D/g, "");
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

    Linking.openURL(url).catch(() => {
      Alert.alert("WhatsApp not available", "Try sending SMS instead");
    });
  };

  /* -------------------- RENDER -------------------- */

  const pendingEntryIds = useMemo(
    () => new Set(unseenQueued.map((entry) => entry.id)),
    [unseenQueued],
  );

  const visibleEntries = useMemo<Transaction[]>(() => {
    const queued: Transaction[] = unseenQueued.map((entry) => ({
      id: entry.id,
      userId: "",
      customerId: entry.customerId,
      amount: entry.amount,
      type: entry.type,
      note: entry.note,
      paymentMethod: (entry.paymentMethod as Transaction["paymentMethod"]) ?? null,
      createdAt: entry.createdAt,
    }));

    return [...queued, ...entries];
  }, [entries, unseenQueued]);

  const filteredEntries = useMemo(() => {
    if (typeFilter === "all") return visibleEntries;
    return visibleEntries.filter((e) => e.type === typeFilter);
  }, [visibleEntries, typeFilter]);

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={colors.brand} />
      </View>
    );
  }

  const hasTotals = pendingCustomer ||
    (Number.isFinite(latestPage?.totalCredit) && Number.isFinite(latestPage?.totalDebit));
  if (error || !customer || !hasTotals) {
    return (
      <View style={styles.container}>
        <ErrorState
          title="Could not load customer"
          message={error || (customer ? "Balance needs sync. Reconnect and try again." : "Customer not found.")}
          onRetry={() => {
            void fetchData();
          }}
        />
      </View>
    );
  }

  const renderEntry = ({ item }: { item: Transaction }) => {
    const isCredit = item.type === "credit";
    const isPendingSync = pendingEntryIds.has(item.id);
    const amountStyle = isCredit ? styles.credit : styles.payment;

    return (
      <Pressable
        style={styles.entryCard}
        onPress={() => {
          if (isPendingSync) {
            Alert.alert(
              "Pending sync",
              "This entry is queued offline. Wait for it to sync before editing or deleting.",
            );
            return;
          }
          setEditingTransaction(item);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${item.type === "debit" ? "Payment" : "Credit"} of ${item.amount} rupees on ${new Date(item.createdAt).toLocaleDateString("en-IN")}${isPendingSync ? ", pending sync" : ""}`}
      >
        <View style={{ flex: 1, marginRight: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={[styles.entryAmount, amountStyle]}>
              {formatAmount(item.amount, item.type)}
            </Text>
            {isPendingSync && (
              <View style={styles.sampleBadge}>
                <Text style={styles.sampleText}>PENDING</Text>
              </View>
            )}
            {item.paymentMethod && (
              <View style={styles.methodBadge}>
                <Text style={styles.methodText}>
                  {item.paymentMethod.toUpperCase()}
                </Text>
              </View>
            )}
          </View>
          <Text style={styles.entryDate}>
            {isCredit ? "Credit given" : "Payment received"} · {new Date(item.createdAt).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
          {item.runningBalance !== undefined && (
            <Text
              style={[
                styles.entryBalance,
                Number(item.runningBalance) > 0
                  ? styles.owe
                  : Number(item.runningBalance) < 0
                    ? styles.owed
                    : styles.settled,
              ]}
            >
              {Number(item.runningBalance) < 0 ? "-" : ""}
              {formatCurrency(Math.abs(Number(item.runningBalance || 0)))}
              {Number(item.runningBalance) < 0 ? " (Advance)" : ""}
            </Text>
          )}
          {item.note ? <Text style={styles.entryNote}>{item.note}</Text> : null}
        </View>
        <Ionicons
          name={isPendingSync ? "cloud-upload-outline" : "chevron-forward"}
          size={18}
          color={colors.inkFaint}
        />
      </Pressable>
    );
  };

  const bottomPadding = Math.max(insets.bottom, 12);

  const renderHeader = () => (
    <View>
      {/* Top Header Row with Back Button */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerRow}>
          <Pressable
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace("/(tabs)/customers")
            }
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color={colors.ink} />
          </Pressable>

          <View style={{ flex: 1, marginLeft: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={styles.name} numberOfLines={1}>
                {customer.name}
              </Text>
              {customer.isSample && (
                <View style={styles.sampleBadge}>
                  <Text style={styles.sampleText}>SAMPLE</Text>
                </View>
              )}
            </View>
            <Text style={styles.phone}>{customer.phone}</Text>
          </View>

          <Pressable
            style={styles.editBtn}
            onPress={() => router.push(`/customers/edit?id=${id}`)}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${customer.name}`}
          >
            <Ionicons name="pencil" size={16} color={colors.brand} />
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
        </View>

        {/* Balance Card */}
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>
            {balance.balance > 0
              ? "Receivable (They owe you)"
              : balance.balance < 0
                ? "Advance · Payable (You owe)"
                : "Balance (Settled)"}
          </Text>
          <Text
            style={[
              styles.balanceAmount,
              balance.balance > 0
                ? styles.owe
                : balance.balance < 0
                  ? styles.owed
                  : styles.settled,
            ]}
          >
            {balance.balance < 0 ? "-" : ""}₹{Math.abs(balance.balance).toFixed(2)}
          </Text>

          <View style={styles.balanceMeta}>
            <Text style={styles.meta}>Credit ₹{balance.totalCredit}</Text>
            <Text style={styles.meta}>Paid ₹{balance.totalDebit}</Text>
          </View>
        </View>
      </View>

      {/* Action Buttons: 2-Row Hierarchy */}
      <View style={styles.actionsSection}>
        {/* Row 1: Core Ledger Actions */}
        <View style={styles.primaryActionsRow}>
          <Pressable
            style={[styles.primaryActionBtn, styles.creditBtn]}
            onPress={() => router.push(`/ledger/add?contactId=${id}&type=credit`)}
            accessibilityRole="button"
            accessibilityLabel="Record money you gave (Udhar)"
          >
            <Ionicons name="add-circle" size={20} color={colors.brand} />
            <Text style={styles.creditText}>You Gave (Udhar)</Text>
          </Pressable>

          <Pressable
            style={[styles.primaryActionBtn, styles.paymentBtn]}
            onPress={() => router.push(`/ledger/add?contactId=${id}&type=debit`)}
            accessibilityRole="button"
            accessibilityLabel="Record payment received (Jama)"
          >
            <Ionicons name="remove-circle" size={20} color={colors.positive} />
            <Text style={styles.paymentText}>You Got (Payment)</Text>
          </Pressable>
        </View>

        {/* Row 2: Communication & Utility Actions */}
        <View style={styles.utilityActionsRow}>
          <Link
            href={`/customers/statement?id=${id}`}
            style={styles.utilityActionBtn}
            asChild
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`View ${customer.name}'s statement`}
            >
              <Ionicons name="document-text-outline" size={17} color={colors.ink} />
              <Text style={styles.utilityText}>Statement</Text>
            </Pressable>
          </Link>

          <Pressable
            style={[styles.utilityActionBtn, styles.whatsappUtilityBtn]}
            onPress={sendWhatsApp}
            accessibilityRole="button"
            accessibilityLabel={`Send ${customer.name} a WhatsApp balance update`}
          >
            <Ionicons name="logo-whatsapp" size={17} color="#25D366" />
            <Text style={styles.whatsappText}>WhatsApp</Text>
          </Pressable>

          <Pressable
            style={styles.utilityActionBtn}
            onPress={sendSMS}
            accessibilityRole="button"
            accessibilityLabel={`Send ${customer.name} an SMS balance update`}
          >
            <Ionicons name="chatbubble-outline" size={17} color={colors.ink} />
            <Text style={styles.utilityText}>SMS</Text>
          </Pressable>
        </View>
      </View>

      {/* Transactions Section Header & Filter Chips */}
      <View style={styles.txHeader}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={styles.txTitle}>Transactions</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{visibleEntries.length}</Text>
          </View>
        </View>

        <View style={styles.filterRow}>
          {(["all", "credit", "debit"] as const).map((mode) => {
            const active = typeFilter === mode;
            return (
              <Pressable
                key={mode}
                onPress={() => setTypeFilter(mode)}
                style={[styles.filterChip, active && styles.filterChipActive]}
                accessibilityRole="button"
                accessibilityLabel={`Filter by ${mode === "debit" ? "payment" : mode}`}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {mode === "all" ? "All" : mode === "credit" ? "Credit" : "Payment"}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredEntries}
        renderItem={renderEntry}
        keyExtractor={(i) => i.id}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: 60 + bottomPadding + 20 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.inkMuted}
            colors={[colors.brand]}
          />
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        ListFooterComponent={
          loadingMore ? (
            <View style={{ paddingVertical: 18, alignItems: "center" }}>
              <ActivityIndicator size="small" color={colors.brand} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={{ alignItems: "center", paddingVertical: 48 }}>
            <Ionicons name="receipt-outline" size={40} color={colors.inkFaint} />
            <Text style={styles.emptyText}>No transactions yet</Text>
            <Text style={styles.emptyHint}>
              Use Credit or Payment above to record the first entry.
            </Text>
          </View>
        }
      />

      {/* Persistent Bottom Tab Bar Navigation */}
      <View
        style={[
          styles.bottomTabBar,
          {
            paddingBottom: bottomPadding,
            height: 60 + bottomPadding,
          },
        ]}
      >
        <Pressable
          onPress={() => router.replace("/(tabs)/home")}
          style={styles.bottomTabItem}
          accessibilityRole="button"
          accessibilityLabel="Home tab"
        >
          <Ionicons name="home-outline" size={24} color={colors.inkMuted} />
          <Text style={[styles.bottomTabLabel, { color: colors.inkMuted }]}>
            Home
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.replace("/(tabs)/ledger")}
          style={styles.bottomTabItem}
          accessibilityRole="button"
          accessibilityLabel="Ledger tab"
        >
          <Ionicons name="journal-outline" size={24} color={colors.inkMuted} />
          <Text style={[styles.bottomTabLabel, { color: colors.inkMuted }]}>
            Ledger
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.replace("/(tabs)/customers")}
          style={styles.bottomTabItem}
          accessibilityRole="button"
          accessibilityLabel="Customers tab"
        >
          <Ionicons name="people" size={24} color={colors.brand} />
          <Text style={[styles.bottomTabLabel, { color: colors.brand }]}>
            Customers
          </Text>
        </Pressable>

        {collectionEnabled && (
          <Pressable
            onPress={() => router.replace("/(tabs)/collection")}
            style={styles.bottomTabItem}
            accessibilityRole="button"
            accessibilityLabel="Collection tab"
          >
            <Ionicons name="wallet-outline" size={24} color={colors.inkMuted} />
            <Text style={[styles.bottomTabLabel, { color: colors.inkMuted }]}>
              Collect
            </Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => router.replace("/(tabs)/profile")}
          style={styles.bottomTabItem}
          accessibilityRole="button"
          accessibilityLabel="Profile tab"
        >
          <Ionicons name="person-outline" size={24} color={colors.inkMuted} />
          <Text style={[styles.bottomTabLabel, { color: colors.inkMuted }]}>
            Profile
          </Text>
        </Pressable>
      </View>

      {/* Modals */}
      <EditTransactionModal
        visible={!!editingTransaction}
        transaction={editingTransaction}
        onClose={() => setEditingTransaction(null)}
        onSave={async (entryId, amount, type, note, paymentMethod) => {
          await updateTransactionMutation.mutateAsync({
            id: entryId,
            data: {
              amount,
              type,
              // Send empty string explicitly so clearing an existing note persists.
              note,
              paymentMethod: paymentMethod ?? null,
            },
          });
        }}
        onDelete={(txId) => {
          setDeleteEntryId(txId);
          setShowDeleteConfirm(true);
        }}
      />

      <DeleteConfirmationDialog
        visible={showDeleteConfirm}
        title="Delete Transaction?"
        message="This action cannot be undone."
        confirmText="Delete"
        onConfirm={async () => {
          setShowDeleteConfirm(false);
          if (!deleteEntryId) return;
          try {
            await deleteTransactionMutation.mutateAsync(deleteEntryId);
          } catch (err) {
            Alert.alert(
              "Delete failed",
              err instanceof Error ? err.message : "Could not delete transaction",
            );
          }
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.bg,
  },

  header: {
    paddingHorizontal: 20,
  },

  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
  },

  name: { fontSize: 24, fontWeight: "700", color: "#fff", flexShrink: 1 },
  phone: { color: colors.inkMuted, marginTop: 2, fontSize: 13 },

  sampleBadge: {
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  sampleText: { color: colors.inkMuted, fontSize: 11, fontWeight: "700" },

  editBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    minHeight: 40,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
  },

  editText: { color: colors.brand, fontWeight: "600", fontSize: 13 },

  balanceCard: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: 16,
    padding: 18,
    marginTop: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.line,
  },

  balanceLabel: { color: colors.inkMuted, fontSize: 12, textTransform: "uppercase", letterSpacing: 1 },
  balanceAmount: { fontSize: 32, fontWeight: "700", fontVariant: ["tabular-nums"], marginTop: 4 },

  owe: { color: colors.ink },
  owed: { color: colors.ink },
  settled: { color: colors.inkMuted },

  balanceMeta: {
    flexDirection: "row",
    gap: 16,
    marginTop: 8,
  },

  meta: { color: colors.inkMuted, fontSize: 13, fontVariant: ["tabular-nums"] },

  actionsSection: {
    paddingHorizontal: 20,
    marginVertical: 14,
  },

  primaryActionsRow: {
    flexDirection: "row",
    gap: 12,
  },

  primaryActionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },

  creditBtn: {
    borderColor: "rgba(234, 88, 12, 0.35)",
    backgroundColor: "rgba(234, 88, 12, 0.08)",
  },

  paymentBtn: {
    borderColor: "rgba(16, 185, 129, 0.35)",
    backgroundColor: "rgba(16, 185, 129, 0.08)",
  },

  creditText: {
    color: colors.brand,
    fontSize: 15,
    fontWeight: "700",
  },

  paymentText: {
    color: colors.positive,
    fontSize: 15,
    fontWeight: "700",
  },

  utilityActionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
  },

  utilityActionBtn: {
    flex: 1,
    height: 42,
    backgroundColor: colors.surfaceRaised,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
  },

  whatsappUtilityBtn: {
    borderColor: "rgba(37, 211, 102, 0.3)",
    backgroundColor: "rgba(37, 211, 102, 0.08)",
  },

  whatsappText: {
    color: "#25D366",
    fontSize: 13,
    fontWeight: "600",
  },

  utilityText: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "600",
  },

  credit: { color: colors.ink, fontWeight: "600" },
  payment: { color: colors.positive, fontWeight: "600" },

  methodBadge: {
    backgroundColor: "rgba(52, 211, 153, 0.12)",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  methodText: { color: colors.positive, fontSize: 11, fontWeight: "600" },

  txHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginTop: 8,
    marginBottom: 8,
  },

  txTitle: { color: "#fff", fontSize: 18, fontWeight: "600" },

  countBadge: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.line,
  },
  countBadgeText: {
    color: colors.inkMuted,
    fontSize: 11,
    fontWeight: "700",
  },

  filterRow: {
    flexDirection: "row",
    gap: 6,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  filterChipActive: {
    backgroundColor: "rgba(234, 88, 12, 0.15)",
    borderColor: colors.brand,
  },
  filterChipText: {
    color: colors.inkMuted,
    fontSize: 12,
    fontWeight: "600",
  },
  filterChipTextActive: {
    color: colors.brand,
    fontWeight: "700",
  },

  list: { paddingBottom: 24 },

  entryCard: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  entryAmount: { fontSize: 18, fontWeight: "600", fontVariant: ["tabular-nums"] },
  entryDate: { color: colors.inkMuted, marginTop: 2, fontSize: 12 },
  entryBalance: { color: colors.inkMuted, marginTop: 4, fontSize: 13, fontVariant: ["tabular-nums"] },
  entryNote: { color: colors.inkMuted, fontStyle: "italic", marginTop: 4, fontSize: 12 },

  emptyText: {
    color: colors.inkMuted,
    textAlign: "center",
    marginTop: 12,
    fontSize: 15,
  },
  emptyHint: { color: colors.inkMuted, textAlign: "center", marginTop: 4, fontSize: 13 },

  bottomTabBar: {
    backgroundColor: colors.bg,
    borderTopColor: colors.line,
    borderTopWidth: 1,
    paddingTop: 8,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  bottomTabItem: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 64,
  },
  bottomTabLabel: {
    fontFamily: "Mukta_600SemiBold",
    fontSize: 11,
    marginTop: 2,
    fontWeight: "600",
  },
});
