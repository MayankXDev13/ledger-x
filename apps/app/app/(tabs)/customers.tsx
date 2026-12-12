import { useCallback, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { View, Text, FlatList, Pressable, ActivityIndicator, Keyboard } from "react-native";
import { Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/hooks/useAuth";
import type { Customer } from "@/lib/api";
import { useCustomerDirectory } from "@/hooks/useCustomerDirectory";
import { CustomerSearch } from "@/components/CustomerSearch";
import { Button } from "@/components/Button";
import { useRefreshOnFocus } from "@/hooks/useRefreshOnFocus";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { OfflinePendingBar } from "@/components/OfflinePendingBar";
import { CustomerAvatar } from "@/components/CustomerAvatar";
import { MoneyText } from "@/components/MoneyText";
import { AgingStrip } from "@/components/AgingStrip";
import { useAppearance } from "@/lib/appearance-provider";
import { pressFeedbackStyle } from "@/lib/press-feedback";
import { ErrorState } from "@/components/ErrorState";

import {
  balanceFilters,
  balanceStatus,
  customerMatcher,
  type BalanceFilter,
} from "@ledger-x/ledger-cache/customers";

export default function CustomersScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { outstanding, items, syncing, isOnline, retry, discard } = useOfflineQueue();

  const [searchQuery, setSearchQuery] = useState("");

  const { colors } = useAppearance();
  const [filter, setFilter] = useState<BalanceFilter>("All");
  const { customers, balances, customersQuery, balancesQuery } = useCustomerDirectory(
    Boolean(session),
  );
  const missing = balancesQuery.isLoading ? "Loading balance…" : "Balance needs sync";
  const loading =
    (customersQuery.isLoading && !customers.length) ||
    (filter !== "All" && balancesQuery.isLoading);
  const error = customersQuery.error
    ? customersQuery.error instanceof Error
      ? customersQuery.error.message
      : "Could not load your customers"
    : null;

  const { refetch: refetchBalances } = balancesQuery;
  const { refetch: refetchCustomers } = customersQuery;
  const fetchCustomers = useCallback(async () => {
    await Promise.all([refetchCustomers(), refetchBalances()]);
  }, [refetchCustomers, refetchBalances]);

  useRefreshOnFocus(
    useCallback(() => {
      if (!session) return;
      return fetchCustomers();
    }, [session, fetchCustomers]),
  );

  const matches = customerMatcher(searchQuery);
  const filteredCustomers = customers.filter(
    (customer) =>
      matches(customer) &&
      (filter === "All" || balanceStatus(balances[customer.id]?.outstanding) === filter),
  );

  if (!session) {
    return null;
  }

  const renderCustomer = ({ item }: { item: Customer }) => {
    const b = balances[item.id];
    const outstanding = b?.outstanding ?? 0;
    const isReceivable = outstanding > 0;
    const isPayable = outstanding < 0;
    return (
      <Link href={`/customers/details?id=${item.id}`} asChild>
        <Pressable
          style={pressFeedbackStyle()}
          className="flex-row items-center gap-3 border-b border-line py-3.5 active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, ${item.phone}${
            !b
              ? `, ${missing}`
              : isReceivable
                ? `, ${outstanding} rupees due`
                : isPayable
                  ? `, advance payable ${Math.abs(outstanding)}`
                  : ", settled"
          }`}
        >
          <CustomerAvatar name={item.name} size={40} />
          <View className="flex-1">
            <Text className="font-mukta-semibold text-[15px] text-ink" numberOfLines={1}>
              {item.name}
            </Text>
            <Text className="mt-0.5 font-mukta text-[12px] text-ink-muted" numberOfLines={1}>
              {item.phone}
              {item.isSample && " · Sample"}
            </Text>
          </View>
          {isReceivable && b ? (
            <View className="max-w-[45%] items-end">
              <MoneyText
                value={b.outstanding}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                numberOfLines={1}
              />
              <Text
                className={`mt-0.5 font-mukta text-[12px] ${
                  b.ageDays !== null && b.ageDays > 60 ? "text-danger-text" : "text-ink-muted"
                }`}
              >
                {b.ageDays === null ? "Unpaid" : `Due · ${b.ageDays}d`}
              </Text>
              <AgingStrip mode="bucket" ageDays={b.ageDays} className="mt-2 w-[64px]" />
            </View>
          ) : isPayable && b ? (
            <View className="max-w-[45%] items-end">
              <MoneyText
                value={b.outstanding}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                tone="positive"
                numberOfLines={1}
              />
              <Text className="mt-0.5 font-mukta text-[12px] text-ink-muted">Advance</Text>
            </View>
          ) : (
            <Text className="font-mukta text-[12px] text-ink-muted">{b ? "Settled" : missing}</Text>
          )}
          <Ionicons name="chevron-forward" size={17} color={colors.inkMuted} />
        </Pressable>
      </Link>
    );
  };

  return (
    <View className="flex-1 bg-bg">
      <View className="px-5 pb-3" style={{ paddingTop: insets.top + 12 }}>
        <View className="flex-row items-baseline justify-between">
          <Text className="font-mukta-bold text-[24px] leading-[30px] text-ink">Customers</Text>
          {!loading && customers.length > 0 && (
            <Text accessibilityLiveRegion="polite" className="font-mukta text-sm text-ink-muted">
              {filteredCustomers.length === customers.length
                ? `${customers.length} total`
                : `${filteredCustomers.length} of ${customers.length}`}
            </Text>
          )}
        </View>
        {customers.length > 0 && (
          <View className="mt-3">
            <CustomerSearch value={searchQuery} onChange={setSearchQuery} />
            <View className="mt-1 flex-row justify-between border-b border-line">
              {balanceFilters.map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filter === option }}
                  onPress={() => {
                    Keyboard.dismiss();
                    setFilter(option);
                  }}
                  className={`min-h-[48px] min-w-[48px] shrink items-center justify-center border-b-2 px-1 active:opacity-70 ${filter === option ? "border-brand-primary" : "border-transparent"}`}
                >
                  <Text
                    className={`text-sm ${filter === option ? "font-mukta-bold text-brand-primary-text" : "font-mukta-medium text-ink-muted"}`}
                  >
                    {option}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </View>

      <View className="px-5">
        {error && customers.length > 0 && (
          <Button
            title="Customers may be outdated · Retry"
            variant="ghost"
            onPress={fetchCustomers}
          />
        )}
        {(balancesQuery.isError ||
          (!balancesQuery.isLoading && customers.some((c) => !balances[c.id]))) && (
          <Pressable
            accessibilityRole="button"
            onPress={fetchCustomers}
            className="min-h-[44px] justify-center"
          >
            <Text className="text-ink">
              {balancesQuery.data ? "Balances may be outdated" : "Balances unavailable"} · Retry
            </Text>
          </Pressable>
        )}
        <OfflinePendingBar
          outstanding={outstanding}
          syncing={syncing}
          isOnline={isOnline}
          items={items}
          onRetry={retry}
          onDiscard={discard}
        />
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.brand} />
        </View>
      ) : error && !customers.length ? (
        <View className="flex-1 justify-center px-5">
          <ErrorState
            title="Could not load your customers"
            message={error}
            onRetry={fetchCustomers}
          />
        </View>
      ) : filteredCustomers.length === 0 ? (
        <View className="flex-1 items-center justify-center px-10">
          <Ionicons name="people-outline" size={40} color={colors.inkFaint} />
          <Text className="mt-4 font-mukta-semibold text-[17px] text-ink">
            {customers.length ? "No matching customers" : "No customers yet"}
          </Text>
          {customers.length ? (
            <Button
              title="Show all customers"
              variant="ghost"
              onPress={() => {
                Keyboard.dismiss();
                setFilter("All");
                setSearchQuery("");
              }}
            />
          ) : (
            <>
              <Text className="mt-2 text-center font-mukta text-[13px] text-ink-muted">
                Add a customer to start recording credits and payments.
              </Text>
              <Link href="/customers/add" asChild>
                <Pressable
                  className="mt-5 min-h-[48px] items-center justify-center rounded-xl bg-brand-primary-fill px-5 active:opacity-80"
                  accessibilityRole="button"
                >
                  <Text className="font-mukta-semibold text-[15px] text-white">
                    Add your first customer
                  </Text>
                </Pressable>
              </Link>
            </>
          )}
        </View>
      ) : (
        <FlatList
          keyboardShouldPersistTaps="handled"
          data={filteredCustomers}
          renderItem={renderCustomer}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: insets.bottom + 96,
          }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {customers.length > 0 && (
        <Link href="/customers/add" asChild>
          <Pressable
            style={{
              position: "absolute",
              bottom: insets.bottom + 16,
              right: 20,
              width: 56,
              height: 56,
              borderRadius: 28,
            }}
            className="items-center justify-center bg-brand-primary-fill active:opacity-80"
            accessibilityRole="button"
            accessibilityLabel="Add customer"
          >
            <Ionicons name="add" size={28} color={colors.ink} />
          </Pressable>
        </Link>
      )}
    </View>
  );
}
