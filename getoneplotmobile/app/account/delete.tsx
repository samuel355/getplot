import { useAuth, useUser } from "@clerk/clerk-expo";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View, type TextStyle } from "react-native";
import { Button } from "../../src/components/ui/Button";
import { Loading } from "../../src/components/ui/Loading";
import { useTheme } from "../../src/constants/theme";
import { deleteCurrentAccount } from "../../src/lib/api";

export default function DeleteAccountScreen() {
  const { colors, spacing, borderRadius, fontWeight, fontSize } = useTheme();
  const { signOut, getToken } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);

  const deleteAccount = async () => {
    setIsDeleting(true);
    try {
      if (!user) {
        throw new Error("Your account is not loaded. Please try again.");
      }
      await deleteCurrentAccount(getToken);
      await signOut();
      router.replace("/(tabs)");
    } catch (error) {
      Alert.alert(
        "Delete Account Failed",
        error instanceof Error
          ? error.message
          : "We could not delete your account. Please try again.",
      );
      setIsDeleting(false);
    }
  };

  const confirmDeletion = () => {
    Alert.alert(
      "Permanently Delete Account",
      "This cannot be undone. Your properties will be transferred to the superadmin, and your account will be permanently removed.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete My Account", style: "destructive", onPress: deleteAccount },
      ],
    );
  };

  if (isDeleting) {
    return <Loading label="Deleting account" />;
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { padding: spacing.xl }]}
    >
      <View
        style={[
          styles.icon,
          {
            backgroundColor: `${colors.error}18`,
            borderRadius: borderRadius.full,
            marginBottom: spacing.lg,
          },
        ]}
      >
        <Ionicons name="trash-outline" size={40} color={colors.error} />
      </View>
      <Text
        style={[
          styles.title,
          {
            color: colors.text,
            fontSize: fontSize.xxl,
            fontWeight: fontWeight.bold as TextStyle["fontWeight"],
            marginBottom: spacing.md,
          },
        ]}
      >
        Manage account
      </Text>
      <Text style={[styles.description, { color: colors.textSecondary, fontSize: fontSize.md }]}>
        Review account options below. Signing out only ends your current session and does not
        delete your account.
      </Text>
      <View
        style={[
          styles.notice,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: borderRadius.lg,
            marginTop: spacing.xl,
            marginBottom: spacing.xl,
            padding: spacing.lg,
          },
        ]}
      >
        <Text style={[styles.noticeTitle, { color: colors.text, fontSize: fontSize.md }]}>
          Danger Zone
        </Text>
        <Text style={[styles.noticeText, { color: colors.textSecondary, fontSize: fontSize.sm }]}>
          Permanently deleting your account cannot be undone. Any properties you listed will be
          transferred to the superadmin so they are not lost.
        </Text>
      </View>
      <Button title="Keep My Account" variant="outline" fullWidth onPress={() => router.back()} />
      <Button
        title="Delete My Account"
        variant="danger"
        fullWidth
        onPress={confirmDeletion}
        style={{ marginTop: spacing.md }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center" },
  icon: { width: 80, height: 80, alignItems: "center", justifyContent: "center" },
  title: { textAlign: "center" },
  description: { textAlign: "center", lineHeight: 24 },
  notice: { borderWidth: 1 },
  noticeTitle: { fontWeight: "700", marginBottom: 6 },
  noticeText: { lineHeight: 21 },
});
