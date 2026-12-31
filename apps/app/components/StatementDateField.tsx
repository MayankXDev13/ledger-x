import { useState } from "react";
import { Modal, Platform, Text, View } from "react-native";
import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { format, parseISO } from "date-fns";
import { useAppearance } from "@/lib/appearance-provider";
import { AnimatedPressable, usePressable } from "@/lib/press-feedback";
import { formatStatementDate } from "@/lib/statements";

export function StatementFilterButton({
  label,
  accessibilityLabel = label,
  disabled = false,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { animatedStyle, onPressIn, onPressOut } = usePressable();
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-surface px-3 active:bg-bg"
      style={animatedStyle}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      onPress={onPress}
    >
      <Text
        className={`font-mukta-semibold text-[15px] leading-[22px] ${disabled ? "text-ink-muted" : "text-ink"}`}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}

export function StatementDateField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error: string | null;
}) {
  const { colors, themeVars } = useAppearance();
  const { animatedStyle, onPressIn, onPressOut, reduceMotion } = usePressable();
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
    <View className="min-w-[114px] flex-1 gap-1">
      <Text className="font-mukta-medium text-[13px] leading-[18px] text-ink-muted">
        {label}
      </Text>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: displayDate || "Any date" }}
        accessibilityHint={error ?? undefined}
        className="min-h-[44px] flex-row items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-raised px-2 active:bg-surface"
        style={animatedStyle}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={openPicker}
      >
        <Ionicons name="calendar-outline" size={16} color={colors.inkMuted} />
        <Text className="shrink font-mukta-medium text-[13px] leading-[18px] text-ink">
          {displayDate || "—"}
        </Text>
      </AnimatedPressable>
      {draft && (
        <Modal
          transparent
          animationType={reduceMotion ? "none" : "fade"}
          onRequestClose={() => setDraft(null)}
        >
          <View
            style={themeVars}
            className="flex-1 justify-center bg-black/50 px-3"
          >
            <View className="rounded-2xl border border-line bg-surface p-4">
              <Text className="text-center font-mukta-semibold text-[16px] leading-[22px] text-ink">
                {label}
              </Text>
              <DateTimePicker
                mode="date"
                display="spinner"
                themeVariant="dark"
                value={draft}
                onValueChange={(_, selected) => setDraft(selected)}
              />
              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <StatementFilterButton
                  label="Cancel"
                  onPress={() => setDraft(null)}
                />
                {!!value && (
                  <StatementFilterButton
                    label="Clear"
                    onPress={() => select(null)}
                  />
                )}
                <StatementFilterButton
                  label="Done"
                  onPress={() => select(draft)}
                />
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}
