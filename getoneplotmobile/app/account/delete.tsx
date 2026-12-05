import { useAuth, useUser } from "@clerk/clerk-expo";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRouter } from "expo-router";
import { useState } from "react";
import { useLayoutEffect } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button } from "../../src/components/ui/Button";
import { Loading } from "../../src/components/ui/Loading";
import { useTheme } from "../../src/constants/theme";
import { deleteCurrentAccount } from "../../src/lib/api";

export default function DeleteAccountScreen() {
  const { colors, spacing, borderRadius, fontSize } = useTheme();
  const { signOut, getToken } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const navigation = useNavigation();
  const [isDeleting, setIsDeleting] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: "Manage Account",
      headerBackTitle: "Back",
    });
  }, [navigation]);

  const deleteAccount = async () => {
    setIsDeleting(true);
    try {
      if (!user) {
        throw new Error("Your account is not loaded. Please try again.");
      }
      await deleteCurrentAccount(getToken);
      try {
        await signOut();
      } catch (signOutError) {
        // Deleting the Clerk user can invalidate the session before the client signs out.
        console.warn(
          "[AccountDeletion] Account deleted, but local session cleanup failed:",
          signOutError,
        );
      }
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

  const confirmSignOut = () => {
    Alert.alert("Sign out", "You can sign out without deleting your account.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/(tabs)");
        },
      },
    ]);
  };

  if (isDeleting) {
    return <Loading label="Deleting account" />;
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { padding: spacing.lg }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.hero, { backgroundColor: colors.primary, borderRadius: borderRadius.xl }]}>
        <View style={[styles.heroIcon, { backgroundColor: `${colors.primaryAccent}22` }]}>
          <Ionicons name="person-circle-outline" size={38} color={colors.primaryAccent} />
        </View>
        <View style={styles.heroCopy}>
          <Text style={[styles.eyebrow, { color: colors.primaryAccent }]}>ACCOUNT SETTINGS</Text>
          <Text style={[styles.title, { color: colors.white, fontSize: fontSize.xxl }]}>
            Manage your account
          </Text>
          <Text style={[styles.heroDescription, { color: "#e5e7eb" }]}>
            Review your account details and security options in one place.
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.accountCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: borderRadius.xl,
          },
        ]}
      >
        <View style={[styles.accountIcon, { backgroundColor: `${colors.primary}12` }]}>
          <Ionicons name="person-outline" size={22} color={colors.primary} />
        </View>
        <View style={styles.accountCopy}>
          <Text style={[styles.accountName, { color: colors.text }]}>
            {user?.fullName || user?.firstName || "Account holder"}
          </Text>
          <Text style={[styles.accountEmail, { color: colors.textSecondary }]} numberOfLines={1}>
            {user?.primaryEmailAddress?.emailAddress || "Email not available"}
          </Text>
        </View>
        <View style={[styles.activePill, { backgroundColor: `${colors.success}16` }]}>
          <View style={[styles.activeDot, { backgroundColor: colors.success }]} />
          <Text style={[styles.activeText, { color: colors.success }]}>Active</Text>
        </View>
      </View>

      <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>ACCOUNT OPTIONS</Text>
      <View
        style={[
          styles.notice,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: borderRadius.lg,
          },
        ]}
      >
        <View style={styles.optionRow}>
          <View style={[styles.optionIcon, { backgroundColor: `${colors.primaryAccent}18` }]}>
            <Ionicons name="log-out-outline" size={20} color={colors.primaryAccent} />
          </View>
          <View style={styles.optionCopy}>
            <Text style={[styles.optionTitle, { color: colors.text }]}>Sign out</Text>
            <Text style={[styles.optionText, { color: colors.textSecondary }]}>
              End this session without deleting your account
            </Text>
          </View>
          <Pressable onPress={confirmSignOut} hitSlop={10}>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </Pressable>
        </View>
      </View>

      <Text style={[styles.sectionLabel, { color: colors.error }]}>DANGER ZONE</Text>
      <View
        style={[
          styles.dangerCard,
          {
            backgroundColor: `${colors.error}0D`,
            borderColor: `${colors.error}35`,
            borderRadius: borderRadius.xl,
          },
        ]}
      >
        <View style={styles.dangerHeader}>
          <View style={[styles.dangerIcon, { backgroundColor: `${colors.error}18` }]}>
            <Ionicons name="warning-outline" size={22} color={colors.error} />
          </View>
          <View style={styles.dangerCopy}>
            <Text style={[styles.noticeTitle, { color: colors.text, fontSize: fontSize.md }]}>
              Permanently delete account
            </Text>
            <Text style={[styles.noticeText, { color: colors.textSecondary, fontSize: fontSize.sm }]}>
              This action cannot be undone. Your properties will be transferred to the superadmin
              so they are not lost.
            </Text>
          </View>
        </View>
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.keepAccountButton,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: borderRadius.lg,
          },
          pressed && styles.pressed,
        ]}
        onPress={() => router.back()}
      >
        <View style={[styles.keepAccountIcon, { backgroundColor: `${colors.success}16` }]}>
          <Ionicons name="checkmark-circle-outline" size={21} color={colors.success} />
        </View>
        <View style={styles.keepAccountCopy}>
          <Text style={[styles.keepAccountTitle, { color: colors.text }]}>Keep my account</Text>
          <Text style={[styles.keepAccountText, { color: colors.textSecondary }]}>
            Return to your profile safely
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
      </Pressable>
      <Button
        title="Delete Account Permanently"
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
  content: { paddingBottom: 36 },
  hero: { flexDirection: "row", alignItems: "center", padding: 20, gap: 14 },
  heroIcon: { width: 58, height: 58, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  heroCopy: { flex: 1 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.2, marginBottom: 5 },
  title: { fontWeight: "800" },
  heroDescription: { fontSize: 13, lineHeight: 19, marginTop: 6 },
  accountCard: { flexDirection: "row", alignItems: "center", borderWidth: 1, padding: 16, marginTop: 16 },
  accountIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  accountCopy: { flex: 1, marginLeft: 12 },
  accountName: { fontSize: 15, fontWeight: "700" },
  accountEmail: { fontSize: 12, marginTop: 3 },
  activePill: { flexDirection: "row", alignItems: "center", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 6, gap: 5 },
  activeDot: { width: 6, height: 6, borderRadius: 999 },
  activeText: { fontSize: 11, fontWeight: "700" },
  sectionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1, marginTop: 24, marginBottom: 9, marginLeft: 4 },
  notice: { borderWidth: 1, paddingHorizontal: 16 },
  optionRow: { flexDirection: "row", alignItems: "center", paddingVertical: 16 },
  optionIcon: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  optionCopy: { flex: 1, marginLeft: 12, marginRight: 10 },
  optionTitle: { fontSize: 14, fontWeight: "700" },
  optionText: { fontSize: 12, lineHeight: 17, marginTop: 3 },
  dangerCard: { borderWidth: 1, padding: 16 },
  dangerHeader: { flexDirection: "row", alignItems: "flex-start" },
  dangerIcon: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  dangerCopy: { flex: 1, marginLeft: 12 },
  keepAccountButton: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    padding: 14,
    marginTop: 24,
  },
  keepAccountIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  keepAccountCopy: { flex: 1, marginLeft: 12, marginRight: 10 },
  keepAccountTitle: { fontSize: 14, fontWeight: "700" },
  keepAccountText: { fontSize: 12, lineHeight: 17, marginTop: 3 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
  noticeTitle: { fontWeight: "700", marginBottom: 6 },
  noticeText: { lineHeight: 21 },
});
