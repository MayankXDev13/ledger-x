import { useState } from "react";
import { Modal, Platform, Pressable, Text, View } from "react-native";
import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { format, parseISO } from "date-fns";
import { useAppearance } from "@/lib/appearance-provider";
import { formatStatementDate } from "@/lib/statements";

export function StatementDateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { colors, themeVars } = useAppearance();
  const [draft, setDraft] = useState<Date | null>(null);
  const displayDate = value ? formatStatementDate(value) : "";

  function select(date: Date | null) {
    onChange(date ? format(date, "yyyy-MM-dd") : "");
    setDraft(null);
  }

  function openPicker() {
    const date = value ? parseISO(value) : new Date();
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        mode: "date",
        value: date,
        onValueChange: (_, selected) => select(selected),
        neutralButton: value ? { label: "Clear" } : undefined,
        onNeutralButtonPress: () => select(null),
      });
    } else {
      setDraft(date);
    }
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: displayDate || "Any date" }}
        className="min-h-[44px] min-w-[114px] flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-2 active:opacity-70"
        onPress={openPicker}
      >
        <Ionicons name="calendar-outline" size={16} color={colors.inkMuted} />
        <Text className="shrink text-[13px] text-ink">
          {displayDate || label}
        </Text>
      </Pressable>
      {draft && (
        <Modal
          transparent
          animationType="fade"
          onRequestClose={() => setDraft(null)}
        >
          <View
            style={themeVars}
            className="flex-1 justify-center bg-black/50 px-3"
          >
            <View className="rounded-xl bg-surface p-3">
              <Text className="text-center font-semibold text-ink">
                {label}
              </Text>
              <DateTimePicker
                mode="date"
                display="spinner"
                themeVariant="dark"
                value={draft}
                onValueChange={(_, selected) => setDraft(selected)}
              />
              <View className="flex-row items-center justify-between">
                <Pressable
                  accessibilityRole="button"
                  className="p-3"
                  onPress={() => setDraft(null)}
                >
                  <Text className="text-ink">Cancel</Text>
                </Pressable>
                {!!value && (
                  <Pressable
                    accessibilityRole="button"
                    className="p-3"
                    onPress={() => select(null)}
                  >
                    <Text className="text-ink">Clear</Text>
                  </Pressable>
                )}
                <Pressable
                  accessibilityRole="button"
                  className="p-3"
                  onPress={() => select(draft)}
                >
                  <Text className="font-semibold text-brand-primary-text">
                    Done
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}
