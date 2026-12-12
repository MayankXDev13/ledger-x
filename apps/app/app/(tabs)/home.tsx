import React, { useState, useCallback } from "react";
import { View, Text, ScrollView, Pressable, RefreshControl, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { format } from "date-fns";
import { useAuth } from "@/hooks/useAuth";
import { useDashboardAnalytics, useDashboardMetrics } from "@/hooks/useDashboard";
import { useCustomerBalances, useCustomers } from "@/hooks/useCustomers";
import { projectBalances } from "@/lib/balance-projection";
import { useRefreshOnFocus } from "@/hooks/useRefreshOnFocus";
import { QuickEntryModal } from "@/components/QuickEntryModal";
import { OnboardingDialog } from "@/components/OnboardingDialog";
import { OfflinePendingBar } from "@/components/OfflinePendingBar";
import { CustomerAvatar } from "@/components/CustomerAvatar";
import { Button } from "@/components/Button";
import { MoneyText } from "@/components/MoneyText";
import { AgingLegend, AgingStrip } from "@/components/AgingStrip";
import { SectionHeader } from "@/components/SectionHeader";
import { BrandLogo } from "@/components/BrandLogo";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { useAppearance } from "@/lib/appearance-provider";
import { pressFeedbackStyle } from "@/lib/press-feedback";

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function monthLabel(month: string): string {
  const [, m] = month.split("-");
  return MONTH_LABELS[Number(m) - 1] ?? month;
}

function greetingName(name: string | null | undefined, email: string | undefined): string {
  if (name && name.trim()) {
    const first = name.trim().split(/\s+/)[0];
    return first.charAt(0).toUpperCase() + first.slice(1);
  }
  const local = email?.split("@")[0] ?? "shopkeeper";
  const cleaned = local.replace(/[0-9]+$/, "");
  const pretty = (cleaned || local).replace(/[._-]+/g, " ").trim();
  return pretty.charAt(0).toUpperCase() + pretty.slice(1);
}

function StatColumn({
  label,
  children,
  first,
}: {
  label: string;
  children: React.ReactNode;
  first?: boolean;
}) {
  return (
    <View className={`flex-1 px-3 ${first ? "" : "border-l border-line"}`}>
      <Text className="font-plex text-[11px] uppercase tracking-[1.2px] text-ink-muted">
        {label}
      </Text>
      <View className="mt-1">{children}</View>
    </View>
  );
}

function HomeSkeleton() {
  return (
    <View className="gap-4">
      <View className="h-6 w-40 rounded bg-surface-raised" />
      <View className="h-10 w-56 rounded bg-surface-raised" />
      <View className="h-12 rounded-xl bg-surface-raised" />
      <View className="h-10 rounded-xl bg-surface-raised" />
      <View className="h-28 rounded-2xl bg-surface-raised" />
      <View className="h-20 rounded-xl bg-surface-raised" />
    </View>
  );
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useAppearance();
  const { session, loading: authLoading } = useAuth();
  const { outstanding, items, syncing, isOnline, retry, discard, queuedEntries, pendingCustomers } =
    useOfflineQueue();

  const [refreshing, setRefreshing] = useState(false);
  const [quickEntryType, setQuickEntryType] = useState<"credit" | "debit" | null>(null);

  const canQuery = !authLoading && Boolean(session);
  const metricsQuery = useDashboardMetrics(canQuery);
  const analyticsQuery = useDashboardAnalytics(canQuery);

  const balancesQuery = useCustomerBalances(canQuery);
  const directory = useCustomers(canQuery);
  const projection = React.useMemo(
    () => projectBalances(balancesQuery.data, pendingCustomers, queuedEntries),
    [balancesQuery.data, pendingCustomers, queuedEntries],
  );

  const metrics = metricsQuery.data ?? null;
  const analytics = analyticsQuery.data ?? null;
  const loading = metricsQuery.isLoading || analyticsQuery.isLoading;
  const rawError = metricsQuery.error ?? analyticsQuery.error;
  const error = rawError
    ? rawError instanceof Error
      ? rawError.message
      : "Could not load your totals"
    : null;

  const { refetch: refetchDirectory } = directory;
  const { refetch: refetchBalances } = balancesQuery;
  const { refetch: refetchAnalytics } = analyticsQuery;
  const { refetch: refetchMetrics } = metricsQuery;
  const fetchDashboardData = useCallback(async () => {
    try {
      await Promise.all([
        refetchMetrics(),
        refetchAnalytics(),
        refetchBalances(),
        refetchDirectory(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [refetchMetrics, refetchAnalytics, refetchBalances, refetchDirectory]);

  useRefreshOnFocus(
    useCallback(() => {
      if (!canQuery) return;
      return fetchDashboardData();
    }, [canQuery, fetchDashboardData]),
  );

  if (authLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator size="large" color={colors.brand} />
      </View>
    );
  }

  if (!session) {
    return null;
  }

  const pending = projection.pending.size > 0;
  const totals = balancesQuery.isError ? null : projection.totals;
  const totalReceivables = totals?.collect ?? (pending ? undefined : analytics?.totalReceivables);
  const netBalance = totals?.net ?? (pending ? undefined : metrics?.totalBalance);
  const advances = totals?.advances;
  const aging = analytics?.aging ?? { "0-30": 0, "31-60": 0, "60+": 0 };
  const maxTrend = Math.max(1, ...(analytics?.trend ?? []).map((t) => Math.max(t.credit, t.debit)));
  const oldestAge = (analytics?.topDebtors ?? []).reduce<number | null>(
    (oldest, debtor) =>
      debtor.ageDays === null
        ? oldest
        : oldest === null
          ? debtor.ageDays
          : Math.max(oldest, debtor.ageDays),
    null,
  );
  const hasTrend = (analytics?.trend ?? []).some((t) => t.credit || t.debit);
  const firstName = greetingName(session.user.name, session.user.email);
  const hasCustomers = (metrics?.totalCustomers ?? 0) > 0;

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 28,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchDashboardData();
            }}
            tintColor={colors.inkMuted}
            colors={[colors.brand]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        <View className="flex-row items-start justify-between">
          <View className="flex-row items-center gap-3">
            <BrandLogo size={36} />
            <View>
              <Text className="font-mukta-black text-[24px] leading-[30px] text-ink">
                Ledger-<Text className="text-brand-primary-text">X</Text>
              </Text>
              <Text className="mt-0.5 font-mukta text-[15px] text-ink-muted">
                Namaste, {firstName}
              </Text>
            </View>
          </View>
          <Text className="mt-1 font-plex text-[11px] uppercase tracking-[1.5px] text-ink-muted">
            {format(new Date(), "d MMM").toUpperCase()}
          </Text>
        </View>

        <OfflinePendingBar
          outstanding={outstanding}
          syncing={syncing}
          isOnline={isOnline}
          items={items}
          onRetry={retry}
          onDiscard={discard}
        />

        {loading ? (
          <View className="mt-6">
            <HomeSkeleton />
          </View>
        ) : error ? (
          <View className="mt-8 rounded-2xl border border-line bg-surface p-5">
            <Text className="font-mukta-semibold text-[15px] text-ink">
              Couldn&apos;t load your totals
            </Text>
            <Text className="mt-1 font-mukta text-[13px] text-ink-muted">{error}</Text>
            <Button
              title="Try again"
              className="mt-4"
              onPress={() => {
                void fetchDashboardData();
              }}
            />
          </View>
        ) : (
          <>
            {/* ─── Hero: total outstanding ─── */}
            <View className="mt-7">
              <SectionHeader label="To collect" />
              {directory.data?.some((c) => c.isSample) && (
                <Text className="text-ink-muted">Includes sample balances · Remove in Profile</Text>
              )}
              {totalReceivables == null ? (
                <Button title="Balance needs sync · Retry" onPress={fetchDashboardData} />
              ) : (
                <>
                  <MoneyText
                    value={totalReceivables}
                    size="hero"
                    className="mt-3"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.6}
                  />
                  {advances != null && (
                    <View className="flex-row items-center gap-2">
                      <Text className="text-ink-muted">Customer advances</Text>
                      <MoneyText value={advances} />
                    </View>
                  )}
                </>
              )}
              {!pending && analytics && (
                <>
                  <AgingStrip mode="proportional" buckets={aging} className="mt-4" />
                  <View className="mt-3 flex-row items-center justify-between gap-3">
                    <AgingLegend />
                    <Text className="font-mukta-medium text-[11px] text-ink-muted">
                      {oldestAge === null ? "Nothing outstanding" : `Oldest unpaid ${oldestAge}d`}
                    </Text>
                  </View>
                </>
              )}
            </View>

            {/* ─── Supporting stats ─── */}
            <View className="mt-6 flex-row border-y border-line py-3">
              <StatColumn label="Customers" first>
                <Text className="font-mukta-bold text-[15px] text-ink">
                  {metrics?.totalCustomers ?? "—"}
                </Text>
              </StatColumn>
              <StatColumn label="This month">
                {metrics ? (
                  <MoneyText
                    value={metrics.monthlyNet}
                    sign={metrics.monthlyNet >= 0 ? "+" : "-"}
                    numberOfLines={1}
                  />
                ) : (
                  <Text className="text-ink-muted">—</Text>
                )}
              </StatColumn>
              <StatColumn label="Net balance">
                {netBalance == null ? (
                  <Text className="text-ink-muted">—</Text>
                ) : (
                  <MoneyText
                    value={netBalance}
                    tone={netBalance < 0 ? "positive" : "default"}
                    numberOfLines={1}
                  />
                )}
              </StatColumn>
            </View>

            {/* ─── Actions ─── */}
            <View className="mt-5 flex-row gap-3">
              <Pressable
                onPress={() => setQuickEntryType("credit")}
                style={pressFeedbackStyle()}
                className="min-h-[52px] flex-1 flex-row items-center justify-center gap-1 rounded-xl bg-brand-primary-fill px-4 active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel="You Gave (Udhar)"
              >
                <Ionicons name="add" size={18} color={colors.white} />
                <Text className="font-mukta-semibold text-[15px] text-white">You Gave (Udhar)</Text>
              </Pressable>
              <Pressable
                onPress={() => setQuickEntryType("debit")}
                style={pressFeedbackStyle()}
                className="min-h-[52px] flex-1 items-center justify-center rounded-xl border border-line bg-surface px-4 active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel="You Got (Payment)"
              >
                <Text className="font-mukta-semibold text-[15px] text-ink">You Got (Payment)</Text>
              </Pressable>
            </View>

            {/* ─── 12-month trend ─── */}
            <View className="mt-8">
              <SectionHeader
                label="12-month trend"
                action={
                  <View className="flex-row items-center gap-3">
                    <View className="flex-row items-center gap-1">
                      <View className="h-1.5 w-1.5 rounded-full bg-ink-muted" />
                      <Text className="font-mukta-medium text-[11px] text-ink-muted">
                        Credit given
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1">
                      <View className="h-1.5 w-1.5 rounded-full bg-positive" />
                      <Text className="font-mukta-medium text-[11px] text-ink-muted">Paid</Text>
                    </View>
                  </View>
                }
              />
              <View className="mt-3 rounded-2xl border border-line bg-surface p-4">
                {hasTrend ? (
                  <>
                    <View className="h-28 flex-row items-end gap-1">
                      {analytics!.trend.map((point) => (
                        <View
                          key={point.month}
                          className="flex-1 flex-row items-end justify-center gap-[2px]"
                        >
                          {point.credit > 0 && (
                            <View
                              style={{
                                height: Math.max(3, (point.credit / maxTrend) * 100),
                                width: 3,
                                borderRadius: 2,
                                backgroundColor: colors.inkMuted,
                              }}
                            />
                          )}
                          {point.debit > 0 && (
                            <View
                              style={{
                                height: Math.max(3, (point.debit / maxTrend) * 100),
                                width: 3,
                                borderRadius: 2,
                                backgroundColor: colors.positive,
                              }}
                            />
                          )}
                        </View>
                      ))}
                    </View>
                    <View className="mt-3 h-px bg-line" />
                    <View className="mt-2 flex-row">
                      {analytics!.trend.map((point, index) => (
                        <Text
                          key={point.month}
                          className="flex-1 text-center font-plex text-[11px] text-ink-muted"
                        >
                          {index % 2 === 0 ? monthLabel(point.month) : ""}
                        </Text>
                      ))}
                    </View>
                  </>
                ) : (
                  <View className="items-center py-6">
                    <Ionicons name="bar-chart-outline" size={32} color={colors.inkMuted} />
                    <Text className="mt-2 font-mukta text-[13px] text-ink-muted">
                      No activity in the last 12 months
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* ─── Top debtors ─── */}
            <View className="mt-8">
              <SectionHeader
                label={pending ? "Top debtors · Last synced" : "Top debtors"}
                action={
                  <Link href="/(tabs)/customers" asChild>
                    <Pressable
                      className="min-h-[44px] justify-center px-1 active:opacity-70"
                      accessibilityRole="button"
                      accessibilityLabel="View all customers"
                    >
                      <Text className="font-mukta-semibold text-[13px] text-ink">View all →</Text>
                    </Pressable>
                  </Link>
                }
              />
              {analytics && analytics.topDebtors.length > 0 ? (
                <View className="mt-3 gap-2">
                  {analytics.topDebtors.slice(0, 5).map((debtor) => {
                    const ageLabel =
                      debtor.ageDays === null ? "No unpaid credit" : `Unpaid ${debtor.ageDays}d`;
                    const ageColor =
                      debtor.ageDays !== null && debtor.ageDays > 60
                        ? "text-danger-text"
                        : "text-ink-muted";
                    return (
                      <Link
                        key={debtor.customerId}
                        href={`/customers/details?id=${debtor.customerId}`}
                        asChild
                      >
                        <Pressable
                          accessibilityRole="button"
                          className="flex-row items-center gap-3 rounded-xl border border-line bg-surface px-3 py-3 active:opacity-80"
                        >
                          <CustomerAvatar name={debtor.name} size={36} />
                          <View className="flex-1">
                            <Text
                              className="font-mukta-semibold text-[15px] text-ink"
                              numberOfLines={1}
                            >
                              {debtor.name}
                            </Text>
                            <Text className={`mt-0.5 font-mukta text-[13px] ${ageColor}`}>
                              {ageLabel}
                            </Text>
                          </View>
                          <View className="w-[84px] items-end">
                            <MoneyText value={debtor.outstanding} numberOfLines={1} />
                            <AgingStrip
                              mode="bucket"
                              ageDays={debtor.ageDays}
                              className="mt-2 w-[64px]"
                            />
                          </View>
                        </Pressable>
                      </Link>
                    );
                  })}
                </View>
              ) : hasCustomers ? (
                <View className="mt-3 items-center rounded-xl border border-line bg-surface py-6">
                  <Text className="font-mukta text-[13px] text-ink-muted">
                    No outstanding balances
                  </Text>
                </View>
              ) : (
                <View className="mt-3 items-center rounded-xl border border-line bg-surface py-6 px-4">
                  <Text className="font-mukta-semibold text-[15px] text-ink">
                    Add your first customer
                  </Text>
                  <Text className="mt-1 text-center font-mukta text-[13px] text-ink-muted">
                    Record a credit and it will show up here with the amount the customer owes you.
                  </Text>
                  <Link href="/customers/add" asChild>
                    <Pressable
                      className="mt-4 min-h-[44px] justify-center rounded-xl bg-brand-primary-fill px-5 active:opacity-80"
                      accessibilityRole="button"
                      accessibilityLabel="Add your first customer"
                    >
                      <Text className="font-mukta-semibold text-[15px] text-white">
                        Add customer
                      </Text>
                    </Pressable>
                  </Link>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      <QuickEntryModal
        visible={quickEntryType !== null}
        onClose={() => setQuickEntryType(null)}
        type={quickEntryType || "credit"}
        onEntryAdded={fetchDashboardData}
      />

      <OnboardingDialog />
    </View>
  );
}
