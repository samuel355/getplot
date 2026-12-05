import { useAuth, useUser } from "@clerk/clerk-expo";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { useCallback, useLayoutEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextStyle,
  type ViewStyle,
  Dimensions,
  Alert,
} from "react-native";
import * as WebBrowser from "expo-web-browser";
import { ProfileGuestAuth } from "../../src/components/auth/ProfileGuestAuth";
import { useTheme } from "../../src/constants/theme";
import { useApprovalStatus } from "../../src/hooks/useApprovalStatus";
import { formatGhs } from "../../src/lib/plotService";
import { usePropertyStore } from "../../src/stores/propertyStore";
import { useAppStore } from "../../src/stores/appStore";
import type { Property } from "../../src/types/property";
import { Button } from "../../src/components/ui/Button";
import { Loading } from "../../src/components/ui/Loading";

const { width } = Dimensions.get("window");

const PRIVACY_POLICY_URL = "https://getoneplot.com/privacy";
const TERMS_URL = "https://getoneplot.com/terms";

type ActionRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  detail?: string;
  tone?: "default" | "danger" | "accent";
  onPress: () => void;
  isLast?: boolean;
  rightElement?: React.ReactNode;
};

function formatRole(role: string) {
  return role.replace(/_/g, " ").toUpperCase();
}

export default function ProfileScreen() {
  const { colors, spacing, borderRadius, fontWeight, fontSize, isDark, themePreference } =
    useTheme();
  const { setTheme } = useAppStore();
  const { isSignedIn, signOut } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const navigation = useNavigation();
  const favorites = usePropertyStore((s) => s.favorites);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const { status, refresh, isRefreshing } = useApprovalStatus({ enabled: isSignedIn, poll: false });
  const role = status?.role || (user?.publicMetadata?.role as string) || "guest";
  const isApproved =
    status?.isApproved ??
    ["sysadmin", "admin", "agent", "property_agent", "chief", "chief_asst"].includes(role);
  const isPending = isSignedIn && !isApproved;

  const area = (user?.publicMetadata?.area as string) || "Not assigned";
  const email = user?.primaryEmailAddress?.emailAddress || user?.emailAddresses?.[0]?.emailAddress;
  const displayName = user?.fullName || user?.firstName || "Account Holder";
  const isAdmin = ["admin", "sysadmin", "chief", "chief_asst"].includes(role);
  const canManageListings = ["admin", "sysadmin", "agent", "property_agent"].includes(role);
  const visibleFavorites = favorites.slice(0, 3);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [isSignedIn, navigation]);

  useFocusEffect(
    useCallback(() => {
      if (isSignedIn) {
        refresh({ silent: true });
      }
    }, [isSignedIn, refresh]),
  );

  if (!isSignedIn) {
    return <ProfileGuestAuth />;
  }

  if (isSigningOut) {
    return <Loading label="Signing out" />;
  }

  const handleOpenLink = async (url: string) => {
    await WebBrowser.openBrowserAsync(url);
  };

  const getInitial = () => {
    return (
      user?.firstName?.[0] ||
      user?.lastName?.[0] ||
      user?.primaryEmailAddress?.emailAddress?.[0] ||
      "U"
    ).toUpperCase();
  };

  const getPropertyPrice = (property: Property) => {
    const amount =
      property.listing_type === "rent" || property.listing_type === "airbnb"
        ? property.rental_price
        : property.price;
    return formatGhs(amount || 0);
  };

  const ActionRow = ({
    icon,
    label,
    detail,
    tone = "default",
    onPress,
    isLast,
    rightElement,
  }: ActionRowProps) => {
    const iconColor =
      tone === "danger" ? colors.error : tone === "accent" ? colors.primaryAccent : colors.primary;

    return (
      <Pressable
        style={({ pressed }) => [
          styles.actionRow,
          { borderBottomColor: colors.border, borderBottomWidth: isLast ? 0 : 1 },
          pressed && { backgroundColor: colors.surfaceAlt },
        ]}
        onPress={onPress}
      >
        <View
          style={[
            styles.actionIconBox,
            { backgroundColor: tone === "danger" ? "rgba(239, 68, 68, 0.1)" : colors.surfaceAlt },
          ]}
        >
          <Ionicons name={icon} size={20} color={iconColor} />
        </View>
        <View style={styles.actionCopy}>
          <Text
            style={[
              styles.actionLabel,
              {
                color: tone === "danger" ? colors.error : colors.text,
                fontWeight: fontWeight.semibold as TextStyle["fontWeight"],
              },
            ]}
          >
            {label}
          </Text>
          {detail && (
            <Text style={[styles.actionDetail, { color: colors.textMuted }]}>{detail}</Text>
          )}
        </View>
        {rightElement || <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
      </Pressable>
    );
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 40 }}
    >
      {/* Premium Header */}
      <View style={[styles.header, { backgroundColor: isDark ? colors.background : colors.white }]}>
        <View style={[styles.headerTop, { paddingTop: 60 }]}>
          <View
            style={[
              styles.avatar,
              { backgroundColor: colors.primary, borderColor: colors.background },
            ]}
          >
            <Text
              style={[
                styles.avatarText,
                { fontWeight: fontWeight.bold as TextStyle["fontWeight"], color: colors.white },
              ]}
            >
              {getInitial()}
            </Text>
          </View>
          <View style={styles.identity}>
            <Text
              style={[
                styles.name,
                { color: colors.text, fontWeight: fontWeight.extrabold as TextStyle["fontWeight"] },
              ]}
            >
              {displayName}
            </Text>
            <Text style={[styles.email, { color: colors.textMuted }]}>{email}</Text>

            <View style={{ flexDirection: "row", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
              {isPending || (role !== "guest" && role !== "member" && role !== "") ? (
                <>
                  <View
                    style={[
                      styles.roleBadge,
                      { backgroundColor: isPending ? colors.warning : colors.primaryAccent },
                    ]}
                  >
                    <Text style={styles.roleText}>
                      {isPending ? "PENDING APPROVAL" : formatRole(role)}
                    </Text>
                  </View>
                  {isPending && (
                    <Pressable
                      onPress={() => router.push("/approval")}
                      style={[
                        styles.roleBadge,
                        {
                          backgroundColor: colors.surfaceAlt,
                          borderColor: colors.border,
                          borderWidth: 1,
                        },
                      ]}
                    >
                      <Text style={[styles.roleText, { color: colors.primary }]}>VIEW STATUS</Text>
                    </Pressable>
                  )}
                </>
              ) : (
                <View
                  style={[
                    styles.areaBadge,
                    { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                  ]}
                >
                  <Ionicons name="person-outline" size={12} color={colors.primary} />
                  <Text style={[styles.areaText, { color: colors.textSecondary }]}>
                    Standard Account
                  </Text>
                </View>
              )}

              {isAdmin && !isPending && (
                <View
                  style={[
                    styles.areaBadge,
                    { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                  ]}
                >
                  <Ionicons name="location-outline" size={12} color={colors.primary} />
                  <Text style={[styles.areaText, { color: colors.textSecondary }]}>{area}</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        <View
          style={[
            styles.statsRow,
            { marginTop: 24, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 16 },
          ]}
        >
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>{favorites.length}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Saved</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>{isAdmin ? "YES" : "NO"}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Admin</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>0</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Listings</Text>
          </View>
        </View>
      </View>

      {/* Content Sections */}
      <View style={[styles.content, { padding: spacing.lg }]}>
        {/* Saved Properties Section */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>My Favorites</Text>
          {favorites.length > 0 && (
            <Pressable onPress={() => router.push("/(tabs)/marketplace")}>
              <Text style={{ color: colors.primaryAccent, fontSize: 12 }}>View Marketplace</Text>
            </Pressable>
          )}
        </View>

        <View
          style={[
            styles.groupedCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: borderRadius.xl,
            },
          ]}
        >
          {visibleFavorites.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="heart-outline" size={32} color={colors.textMuted} />
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                No saved properties yet
              </Text>
              <Button
                title="Explore Marketplace"
                onPress={() => router.push("/(tabs)/marketplace")}
                variant="outline"
                size="sm"
                style={{ marginTop: 12 }}
              />
            </View>
          ) : (
            visibleFavorites.map((property, index) => (
              <Pressable
                key={property.id}
                style={({ pressed }) => [
                  styles.propertyItem,
                  {
                    borderBottomWidth: index === visibleFavorites.length - 1 ? 0 : 1,
                    borderBottomColor: colors.borderLight,
                  },
                  pressed && { opacity: 0.7 },
                ]}
                onPress={() => router.push(`/property/${property.id}`)}
              >
                <View style={[styles.propertyIcon, { backgroundColor: colors.background }]}>
                  <Ionicons name="business" size={18} color={colors.primary} />
                </View>
                <View style={styles.propertyInfo}>
                  <Text style={[styles.propertyTitle, { color: colors.text }]} numberOfLines={1}>
                    {property.title}
                  </Text>
                  <Text style={[styles.propertyMeta, { color: colors.textMuted }]}>
                    {property.location} • {getPropertyPrice(property)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </Pressable>
            ))
          )}
        </View>

        {/* Theme Preference Section */}
        <Text
          style={[styles.sectionTitle, { color: colors.text, marginTop: 24, marginBottom: 12 }]}
        >
          Appearance
        </Text>
        <View
          style={[
            styles.groupedCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: borderRadius.xl,
            },
          ]}
        >
          <View style={styles.themeToggleRow}>
            {[
              { id: "light", icon: "sunny-outline", label: "Light" },
              { id: "dark", icon: "moon-outline", label: "Dark" },
              { id: "system", icon: "phone-portrait-outline", label: "System" },
            ].map((item, index) => (
              <Pressable
                key={item.id}
                onPress={() => setTheme(item.id as any)}
                style={[
                  styles.themeTab,
                  themePreference === item.id && {
                    backgroundColor: colors.primary,
                    borderColor: colors.primary,
                  },
                  { borderRightWidth: index === 2 ? 0 : 1, borderRightColor: colors.border },
                ]}
              >
                <Ionicons
                  name={item.icon as any}
                  size={18}
                  color={themePreference === item.id ? colors.white : colors.textMuted}
                />
                <Text
                  style={[
                    styles.themeTabText,
                    { color: themePreference === item.id ? colors.white : colors.textSecondary },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Account Actions Section */}
        <Text
          style={[styles.sectionTitle, { color: colors.text, marginTop: 24, marginBottom: 12 }]}
        >
          Account & Management
        </Text>

        <View
          style={[
            styles.groupedCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: borderRadius.xl,
            },
          ]}
        >
          <ActionRow
            icon="heart-circle-outline"
            label="My Plot Interests"
            detail="View plots you have asked about"
            onPress={() => router.push("/plot/interests")}
            tone="accent"
          />
          {canManageListings ? (
            <>
              <ActionRow
                icon="list-outline"
                label="My Listings"
                detail="Properties you've listed"
                onPress={() => router.push("/property/my-listings")}
              />
              <ActionRow
                icon="add-circle-outline"
                label="Add New Property"
                detail="List a property for sale or rent"
                onPress={() => router.push("/property/manage")}
              />
            </>
          ) : (
            <ActionRow
              icon="time-outline"
              label="Awaiting authorization"
              detail="An administrator must assign a listing role before you can add properties"
              onPress={() => router.push("/approval")}
              tone="accent"
              rightElement={
                isRefreshing ? (
                  <ActivityIndicator size="small" color={colors.primaryAccent} />
                ) : (
                  <Ionicons name="refresh-outline" size={18} color={colors.primaryAccent} />
                )
              }
            />
          )}
          {isAdmin && (role === "admin" || role === "sysadmin") ? (
            <>
              <ActionRow
                icon="business-outline"
                label="Properties Dashboard"
                detail="Manage property listings"
                onPress={() => router.push("/admin/properties")}
              />
              <ActionRow
                icon="map-outline"
                label="Land Sites Dashboard"
                detail="Manage land sites and plots"
                onPress={() => router.push("/admin/plots")}
              />
              <ActionRow
                icon="people-outline"
                label="User Management"
                detail="View and manage users"
                onPress={() => router.push("/admin/users")}
              />
            </>
          ) : isAdmin ? (
            <ActionRow
              icon="shield-outline"
              label="Admin Dashboard"
              detail="Manage listings and approvals"
              tone="accent"
              onPress={() => router.push("/admin")}
            />
          ) : null}
          <ActionRow
            icon="chatbubble-outline"
            label="Help & Support"
            detail="Contact our support team"
            onPress={() => router.push("/contact")}
          />
          <ActionRow
            icon="log-out-outline"
            label="Sign Out"
            detail="Safely log out of your account"
            tone="danger"
            onPress={() => {
              Alert.alert("Sign Out", "Do you want to sign out of your account?", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Sign Out",
                  style: "destructive",
                  onPress: async () => {
                    setIsSigningOut(true);
                    try {
                      await signOut();
                      router.replace("/(tabs)");
                    } catch (error) {
                      setIsSigningOut(false);
                      Alert.alert(
                        "Sign Out Failed",
                        error instanceof Error ? error.message : "Could not sign out. Please try again.",
                      );
                    }
                  },
                },
              ]);
            }}
          />
        </View>

        {/* Legal & Privacy Section */}
        <Text
          style={[styles.sectionTitle, { color: colors.text, marginTop: 24, marginBottom: 12 }]}
        >
          Legal & Safety
        </Text>
        <View
          style={[
            styles.groupedCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: borderRadius.xl,
            },
          ]}
        >
          <ActionRow
            icon="document-text-outline"
            label="Privacy Policy"
            detail="How we handle your data"
            onPress={() => handleOpenLink(PRIVACY_POLICY_URL)}
          />
          <ActionRow
            icon="shield-checkmark-outline"
            label="Terms of Service"
            detail="Our agreement with you"
            onPress={() => handleOpenLink(TERMS_URL)}
          />
        </View>

        <Text style={[styles.sectionTitle, styles.dangerSectionTitle, { color: colors.error }]}>
          Danger Zone
        </Text>
        <View
          style={[
            styles.dangerCard,
            {
              backgroundColor: `${colors.error}08`,
              borderColor: `${colors.error}35`,
              borderRadius: borderRadius.xl,
            },
          ]}
        >
          <Text style={[styles.dangerDescription, { color: colors.textSecondary }]}>
            Account deletion is permanent and separate from signing out. Your account and
            personal data cannot be recovered after confirmation.
          </Text>
          <ActionRow
            icon="trash-outline"
            label="Delete Account"
            detail="Open permanent deletion options"
            tone="danger"
            onPress={() => router.push("/account/delete")}
            isLast
          />
        </View>

        <View style={styles.footerInfo}>
          <Text style={[styles.versionText, { color: colors.textMuted }]}>
            GetOnePlot Mobile v1.0.0
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 24,
    paddingBottom: 24,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
  },
  avatarText: {
    fontSize: 28,
  },
  identity: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontSize: 22,
  },
  email: {
    fontSize: 14,
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  roleText: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  areaBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    gap: 4,
  },
  areaText: {
    fontSize: 10,
    fontWeight: "600",
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  statItem: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "800",
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "500",
  },
  statDivider: {
    width: 1,
    height: 24,
  },
  content: {
    marginTop: 8,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  dangerSectionTitle: {
    marginTop: 24,
    marginBottom: 12,
  },
  groupedCard: {
    borderWidth: 1,
    overflow: "hidden",
  },
  dangerCard: {
    borderWidth: 1,
    overflow: "hidden",
  },
  dangerDescription: {
    fontSize: 13,
    lineHeight: 19,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
  },
  emptyState: {
    padding: 32,
    alignItems: "center",
    gap: 8,
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
  },
  propertyItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
  },
  propertyIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  propertyInfo: {
    flex: 1,
    gap: 2,
  },
  propertyTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  propertyMeta: {
    fontSize: 12,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 16,
  },
  actionIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  actionCopy: {
    flex: 1,
    gap: 2,
  },
  actionLabel: {
    fontSize: 15,
  },
  actionDetail: {
    fontSize: 11,
  },
  themeToggleRow: {
    flexDirection: "row",
    height: 50,
  },
  themeTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  themeTabText: {
    fontSize: 12,
    fontWeight: "600",
  },
  footerInfo: {
    marginTop: 32,
    alignItems: "center",
  },
  versionText: {
    fontSize: 12,
    fontWeight: "500",
  },
});
