import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { type ReactNode } from "react";
import { useTheme } from "../../constants/theme";

type Props = TextInputProps & {
  label?: string;
  error?: string;
  hint?: string;
  icon?: ReactNode;
  rightIcon?: ReactNode;
  onRightIconPress?: () => void;
  rightIconAccessibilityLabel?: string;
  containerStyle?: ViewStyle;
};

export function Input({
  label,
  error,
  hint,
  icon,
  rightIcon,
  onRightIconPress,
  rightIconAccessibilityLabel,
  containerStyle,
  style,
  onFocus,
  onBlur,
  ...rest
}: Props) {
  const { colors, spacing, borderRadius, fontSize, fontWeight } = useTheme();
  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <Text
          style={[
            styles.label,
            {
              color: colors.textSecondary,
              marginBottom: spacing.xs,
              fontSize: fontSize.sm,
              fontWeight: fontWeight.medium as TextStyle["fontWeight"],
            },
          ]}
        >
          {label}
        </Text>
      )}
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.error : colors.border,
            borderRadius: borderRadius.lg,
          },
        ]}
      >
        {icon ? <View style={styles.icon}>{icon}</View> : null}
        <TextInput
          {...rest}
          showSoftInputOnFocus={rest.showSoftInputOnFocus ?? true}
          style={[
            styles.input,
            {
              color: colors.text,
              paddingVertical: 10,
              fontSize: fontSize.base,
            },
            style,
          ]}
          placeholderTextColor={colors.textMuted}
          onFocus={(event) => {
            onFocus?.(event);
          }}
          onBlur={(event) => {
            onBlur?.(event);
          }}
        />
        {rightIcon ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={rightIconAccessibilityLabel}
            disabled={!onRightIconPress}
            onPress={onRightIconPress}
            hitSlop={8}
            style={styles.rightIcon}
          >
            {rightIcon}
          </Pressable>
        ) : null}
      </View>
      {(error || hint) && (
        <Text
          style={[
            styles.error,
            {
              color: error ? colors.error : colors.textMuted,
              marginTop: spacing.xs,
              fontSize: fontSize.xs,
            },
          ]}
        >
          {error || hint}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  label: {},
  inputWrap: {
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 4,
    minHeight: 52,
  },
  icon: {
    marginRight: 10,
  },
  rightIcon: {
    paddingHorizontal: 12,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    flex: 1,
  },
  error: {},
});
