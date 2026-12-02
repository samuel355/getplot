import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, type TextStyle, type ViewStyle, Alert } from "react-native";
import { RequireAuth } from "../../src/components/auth/RequireAuth";
import { useTheme } from "../../src/constants/theme";
import { useUser } from "@clerk/clerk-expo";
import { useRef } from "react";

/**
 * Admin routes require sign-in. Checkout, plot purchase, and reservation
 * requests are guest flows because payment is completed outside the app.
 */
export default function ProtectedLayout() {
  const { colors, borderRadius, spacing, fontSize, fontWeight } = useTheme();
  const router = useRouter();
  const { user } = useUser();
  const role = (user?.publicMetadata?.role as string) || "guest";
  const isAdmin = ["admin", "sysadmin", "chief", "chief_asst"].includes(role);
  const refreshRef = useRef<() => void>(() => {});

  const backButton = (fallback: "/admin" | "/(tabs)/profile" | "/admin/plots") => (
    <Pressable
      onPress={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace(fallback);
        }
      }}
      style={{
        marginLeft: -spacing.sm,
        padding: spacing.sm,
        flexDirection: "row",
        alignItems: "center",
      }}
    >
      <Ionicons name="chevron-back" size={24} color={colors.primary} />
    </Pressable>
  );

  const profileButton = (
    <Pressable
      style={[
        styles.profileButton,
        {
          backgroundColor: colors.surfaceAlt,
          borderRadius: borderRadius.full,
          paddingHorizontal: spacing.sm,
        },
      ]}
      onPress={() => router.replace("/(tabs)/profile")}
    >
      <Ionicons name="person-outline" size={16} color={colors.primary} />
      <Text
        style={[
          styles.profileButtonText,
          {
            color: colors.primary,
            fontSize: fontSize.sm,
            fontWeight: fontWeight.semibold as TextStyle["fontWeight"],
          },
        ]}
      >
        Profile
      </Text>
    </Pressable>
  );

  const refreshButton = (
    <Pressable
      onPress={() => refreshRef.current?.()}
      style={{ padding: spacing.sm }}
    >
      <Ionicons name="refresh" size={20} color={colors.primary} />
    </Pressable>
  );

  return (
    <RequireAuth>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: "700" },
          headerShadowVisible: false,
          contentStyle: { flex: 1, backgroundColor: colors.background },
        }}
      >
        <Stack.Screen
          name="checkout"
          options={{
            title: "Checkout",
            headerLeft: () => backButton("/(tabs)/profile"),
          }}
        />
        <Stack.Screen
          name="plot/buy"
          options={{
            title: "Buy Plot",
            presentation: "modal",
            headerLeft: () => backButton("/(tabs)/profile"),
          }}
        />
        <Stack.Screen
          name="plot/reserve"
          options={{
            title: "Reserve Plot",
            presentation: "modal",
            headerLeft: () => backButton("/(tabs)/profile"),
          }}
        />
        <Stack.Screen
          name="admin/index"
          options={{
            title: "Admin",
            headerRight: () => profileButton,
            headerShown: isAdmin,
          }}
        />
        <Stack.Screen
          name="admin/properties"
          options={{
            title: "Properties Dashboard",
            headerLeft: () => backButton("/admin"),
            headerRight: () => profileButton,
            headerShown: isAdmin,
          }}
        />
        <Stack.Screen
          name="admin/plots"
          options={{
            title: "Land Sites Dashboard",
            headerLeft: () => backButton("/admin"),
            headerRight: () => profileButton,
            headerShown: isAdmin,
          }}
        />
        <Stack.Screen
          name="admin/site/[slug]"
          options={{
            title: "Site Plots",
            headerLeft: () => backButton("/admin/plots"),
            headerRight: () => profileButton,
            headerShown: isAdmin,
          }}
        />
        <Stack.Screen
          name="admin/users"
          options={{
            title: "User Management",
            headerLeft: () => backButton("/admin"),
            headerRight: () => refreshButton,
            headerShown: isAdmin,
          }}
        />
      </Stack>
    </RequireAuth>
  );
}

const styles = StyleSheet.create({
  profileButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  profileButtonText: {},
});
