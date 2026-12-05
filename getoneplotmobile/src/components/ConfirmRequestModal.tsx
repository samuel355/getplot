import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTheme } from "../constants/theme";
import { Button } from "./ui/Button";

export type RequestConfirmationDetail = {
  label: string;
  value: string;
};

type Props = {
  visible: boolean;
  title: string;
  subtitle: string;
  details: RequestConfirmationDetail[];
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmRequestModal({
  visible,
  title,
  subtitle,
  details,
  confirmLabel,
  onCancel,
  onConfirm,
}: Props) {
  const { colors, spacing, borderRadius, fontWeight, fontSize } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: borderRadius.xl,
            },
          ]}
        >
          <View style={styles.header}>
            <View style={[styles.icon, { backgroundColor: colors.primaryAccent + "20" }]}>
              <Ionicons name="receipt-outline" size={24} color={colors.primary} />
            </View>
            <View style={styles.headerText}>
              <Text
                style={[
                  styles.title,
                  {
                    color: colors.text,
                    fontSize: fontSize.xl,
                    fontWeight: fontWeight.bold as "700",
                  },
                ]}
              >
                {title}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
            </View>
            <Pressable
              onPress={onCancel}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close confirmation"
            >
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.detailsScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.sm }}
          >
            {details.map((detail) => (
              <View
                key={detail.label}
                style={[
                  styles.detailRow,
                  { backgroundColor: colors.background, borderColor: colors.borderLight },
                ]}
              >
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                  {detail.label}
                </Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{detail.value}</Text>
              </View>
            ))}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.borderLight, gap: spacing.sm }]}>
            <Button title="Review details" variant="outline" onPress={onCancel} style={styles.button} />
            <Button title={confirmLabel} onPress={onConfirm} style={styles.button} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor: "rgba(15, 23, 42, 0.58)",
  },
  card: {
    maxHeight: "86%",
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 20,
    gap: 12,
  },
  icon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: { flex: 1 },
  title: { marginBottom: 4 },
  subtitle: { fontSize: 13, lineHeight: 19 },
  detailsScroll: { paddingHorizontal: 20 },
  detailRow: {
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
  },
  detailLabel: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  footer: {
    flexDirection: "row",
    padding: 20,
    marginTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  button: { flex: 1 },
});
