import { View, Pressable, TextInput } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppearance } from "@/lib/appearance-provider";

export function CustomerSearch({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { colors } = useAppearance();
  return (
    <View className="flex-row items-center gap-2 rounded-xl border border-line bg-surface-raised pl-3">
      <Ionicons name="search" size={18} color={colors.inkMuted} />
      <TextInput
        className="min-h-[48px] flex-1 py-2 font-mukta text-base text-ink"
        placeholder="Search by name or phone"
        placeholderTextColor={colors.inkMuted}
        value={value}
        onChangeText={onChange}
        accessibilityLabel="Search customers by name or phone"
        autoCorrect={false}
        returnKeyType="search"
      />
      {!!value && (
        <Pressable
          onPress={() => onChange("")}
          className="min-h-[48px] min-w-[48px] items-center justify-center active:opacity-70"
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <Ionicons name="close" size={18} color={colors.inkMuted} />
        </Pressable>
      )}
    </View>
  );
}
