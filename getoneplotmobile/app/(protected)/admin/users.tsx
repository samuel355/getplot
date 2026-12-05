import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useAuth } from "@clerk/clerk-expo";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { deleteAdminUser, fetchAdminUsers, updateAdminUser } from "../../../src/lib/adminUsers";
import { Badge } from "../../../src/components/ui/Badge";
import { fontSize, fontWeight, useTheme } from "../../../src/constants/theme";
import { Loading } from "../../../src/components/ui/Loading";

type ClerkUser = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  imageUrl: string;
  emailAddresses?: Array<{ emailAddress: string }>;
  publicMetadata?: { role?: string; area?: string; banned?: boolean };
};

const ROLES = [
  "member",
  "property_agent",
  "chief",
  "chief_asst",
  "admin",
  "sysadmin",
] as const;

const ROLE_FILTERS: { id: string; label: string }[] = [
  { id: "all", label: "All" },
  { id: "admin", label: "Admin" },
  { id: "sysadmin", label: "Sysadmin" },
  { id: "chief", label: "Chief" },
  { id: "property_agent", label: "Agent" },
  { id: "member", label: "Member" },
  { id: "banned", label: "Banned" },
];

const weights = fontWeight as Record<keyof typeof fontWeight, TextStyle["fontWeight"]>;

function roleBadgeVariant(role: string): "primary" | "secondary" | "success" | "warning" | "error" | "outline" {
  if (role === "sysadmin" || role === "admin") return "primary";
  if (role === "chief" || role === "chief_asst") return "secondary";
  if (role === "property_agent") return "warning";
  return "outline";
}

function formatRole(role: string) {
  return role.replace(/_/g, " ");
}

function userEmail(u: ClerkUser) {
  return u.emailAddresses?.[0]?.emailAddress ?? "";
}

function userMatchesSearch(u: ClerkUser, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    u.firstName,
    u.lastName,
    u.username,
    userEmail(u),
    u.publicMetadata?.role,
    u.publicMetadata?.area,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

export default function AdminUsersScreen() {
  const { colors, spacing, borderRadius, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, spacing, borderRadius, isDark), [colors, spacing, borderRadius, isDark]);

  const [users, setUsers] = useState<ClerkUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [actionMenuUser, setActionMenuUser] = useState<ClerkUser | null>(null);
  const [viewUser, setViewUser] = useState<ClerkUser | null>(null);
  const [selectedUser, setSelectedUser] = useState<ClerkUser | null>(null);
  const [newRole, setNewRole] = useState("");
  const [area, setArea] = useState("");
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [showEditPassword, setShowEditPassword] = useState(false);

  const { getToken, isLoaded, isSignedIn } = useAuth();
  const listRef = useRef<FlatList<ClerkUser>>(null);
  const refreshInFlight = useRef(false);
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const getAdminToken = useCallback(async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const token =
        (await getTokenRef.current({ skipCache: true })) || (await getTokenRef.current());
      if (token) return token;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 300));
    }
    return null;
  }, []);

  const applyUsersFromApi = useCallback(async (token: string) => {
    const payload = await fetchAdminUsers(token);
    const usersData = Array.isArray(payload) ? payload : payload?.data;
    if (Array.isArray(usersData)) {
      setUsers(usersData);
      await AsyncStorage.setItem("admin_users_cache", JSON.stringify(usersData));
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const cached = await AsyncStorage.getItem("admin_users_cache");
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) setUsers(parsed);
        } catch {
          /* ignore */
        }
      }

      const token = await getAdminToken();
      if (!token) throw new Error("Not authenticated. Sign in again.");
      await applyUsersFromApi(token);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (__DEV__) {
        console.error("[AdminUsers] load failed:", msg);
      }
      if (msg.includes("401")) setError("Unauthorized. Admin access required.");
      else if (msg.includes("403") || msg.toLowerCase().includes("forbidden")) {
        setError("Forbidden. Admin access required.");
      } else {
        setError(msg || "Failed to load users");
      }
    } finally {
      setLoading(false);
    }
  }, [applyUsersFromApi, getAdminToken]);

  /** Full reload from API — used by refresh button and pull-to-refresh */
  const handleRefresh = useCallback(async () => {
    if (refreshInFlight.current) return;
    refreshInFlight.current = true;
    setRefreshing(true);
    setError(null);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });

    try {
      const token = await getAdminToken();
      if (!token) throw new Error("Not authenticated. Sign in again.");
      await applyUsersFromApi(token);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (__DEV__) {
        console.error("[AdminUsers] refresh failed:", msg);
      }
      if (msg.includes("401")) setError("Unauthorized. Admin access required.");
      else if (msg.includes("403") || msg.toLowerCase().includes("forbidden")) {
        setError("Forbidden. Admin access required.");
      } else {
        setError(msg || "Failed to load users");
      }
    } finally {
      refreshInFlight.current = false;
      setRefreshing(false);
    }
  }, [applyUsersFromApi, getAdminToken]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setError("Please sign in to manage users.");
      setLoading(false);
      return;
    }
    loadUsers();
  }, [isLoaded, isSignedIn, loadUsers]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (!userMatchesSearch(u, search)) return false;
      const role = u.publicMetadata?.role || "member";
      const banned = !!u.publicMetadata?.banned;
      if (roleFilter === "all") return true;
      if (roleFilter === "banned") return banned;
      return role === roleFilter;
    });
  }, [users, search, roleFilter]);

  const stats = useMemo(() => {
    const admins = users.filter((u) => {
      const r = u.publicMetadata?.role;
      return r === "admin" || r === "sysadmin";
    }).length;
    const banned = users.filter((u) => u.publicMetadata?.banned).length;
    return { total: users.length, admins, banned };
  }, [users]);

  const openEditModal = (user: ClerkUser) => {
    setActionMenuUser(null);
    setSelectedUser(user);
    setEditFirstName(user.firstName || "");
    setEditLastName(user.lastName || "");
    setEditUsername(user.username || "");
    setEditPassword("");
    setShowEditPassword(false);
    setNewRole(user.publicMetadata?.role || "member");
    setArea((user.publicMetadata?.area as string) || "");
    setModalOpen(true);
  };

  const updateUserRole = async () => {
    if (!selectedUser || !newRole) return;
    setSaving(true);
    try {
      const token = await getTokenRef.current();
      const body: {
        userId: string;
        firstName?: string;
        lastName?: string;
        username?: string;
        password?: string;
        newRole: string;
        area?: string;
      } = {
        userId: selectedUser.id,
        firstName: editFirstName,
        lastName: editLastName,
        username: editUsername,
        newRole,
      };
      if (editPassword.trim()) body.password = editPassword;
      if ((newRole === "chief" || newRole === "chief_asst") && area) body.area = area;
      await updateAdminUser(token, body);
      Alert.alert("Success", "User details updated");
      setModalOpen(false);
      handleRefresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update role";
      Alert.alert("Error", msg);
    } finally {
      setSaving(false);
    }
  };

  const confirmToggleBan = (u: ClerkUser) => {
    setActionMenuUser(null);
    const banned = !!u.publicMetadata?.banned;
    Alert.alert(
      banned ? "Unban user" : "Ban user",
      banned
        ? `Restore access for ${u.firstName ?? "this user"}?`
        : `Ban ${u.firstName ?? "this user"}? They will lose access.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: banned ? "Unban" : "Ban",
          style: banned ? "default" : "destructive",
          onPress: () => toggleBan(u),
        },
      ],
    );
  };

  const toggleBan = async (u: ClerkUser) => {
    try {
      const token = await getTokenRef.current();
      const banned = !!u.publicMetadata?.banned;
      await updateAdminUser(token, { userId: u.id, banned: !banned });
      handleRefresh();
    } catch {
      Alert.alert("Error", "Failed to update user status");
    }
  };

  const confirmDelete = (u: ClerkUser) => {
    setActionMenuUser(null);
    Alert.alert(
      "Delete user permanently?",
      `This will permanently delete ${u.firstName || u.username || "this user"} and cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeletingUserId(u.id);
            try {
              const token = await getTokenRef.current();
              await deleteAdminUser(token, u.id);
              setUsers((current) => {
                const next = current.filter((item) => item.id !== u.id);
                void AsyncStorage.setItem("admin_users_cache", JSON.stringify(next));
                return next;
              });
              Alert.alert("Deleted", "The user account was deleted.");
            } catch (err: unknown) {
              Alert.alert("Delete failed", err instanceof Error ? err.message : "Could not delete user.");
            } finally {
              setDeletingUserId(null);
            }
          },
        },
      ],
    );
  };

  const renderUserCard = ({ item }: { item: ClerkUser }) => {
    const role = item.publicMetadata?.role || "member";
    const banned = !!item.publicMetadata?.banned;
    const initials = `${item.firstName?.[0] || ""}${item.lastName?.[0] || ""}`.toUpperCase() || "?";
    const email = userEmail(item);

    return (
      <View style={styles.card}>
        <View style={styles.cardMain}>
          <View style={styles.cardHeader}>
            <View style={styles.identityRow}>
              <View style={styles.avatarWrap}>
                {item.imageUrl ? (
                  <Image source={{ uri: item.imageUrl }} style={styles.avatarImage} />
                ) : (
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials}</Text>
                  </View>
                )}
                <View style={[styles.statusDot, banned && styles.statusDotBanned]} />
              </View>

              <View style={styles.cardBody}>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.firstName || item.lastName
                      ? `${item.firstName || ""} ${item.lastName || ""}`.trim()
                      : "Unnamed user"}
                  </Text>
                  {banned && <Badge content="Banned" variant="error" />}
                </View>
                <Text style={styles.email} numberOfLines={1}>
                  {email || "No email address"}
                </Text>
              </View>

              <Pressable
                style={({ pressed }) => [styles.moreButton, pressed && styles.pressed]}
                onPress={() => setActionMenuUser(item)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Actions for ${item.firstName || item.username || "user"}`}
              >
                <Ionicons name="ellipsis-horizontal" size={21} color={colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          <View style={styles.badgeRow}>
            <Badge content={formatRole(role)} variant={roleBadgeVariant(role)} />
            {item.username ? (
              <View style={styles.metaChip}>
                <Text style={styles.metaChipText}>@{item.username}</Text>
              </View>
            ) : null}
            {item.publicMetadata?.area ? (
              <View style={styles.metaChip}>
                <Ionicons name="location-outline" size={12} color={colors.textSecondary} />
                <Text style={styles.metaChipText}>{String(item.publicMetadata.area)}</Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    );
  };

  if (loading && users.length === 0) {
    return <Loading label="Loading users" />;
  }

  return (
    <View style={styles.screen}>
      {error ? (
        <Pressable style={styles.errorBanner} onPress={handleRefresh}>
          <Ionicons name="warning-outline" size={18} color={colors.white} />
          <Text style={styles.errorText}>{error}</Text>
          <Text style={styles.errorRetry}>Tap to retry</Text>
        </Pressable>
      ) : null}

      <FlatList
        ref={listRef}
        data={filteredUsers}
        keyExtractor={(u) => u.id}
        renderItem={renderUserCard}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.toolbar}>
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{stats.total}</Text>
                <Text style={styles.statLabel}>Total</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{stats.admins}</Text>
                <Text style={styles.statLabel}>Admins</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statValue, stats.banned > 0 && { color: colors.error }]}>
                  {stats.banned}
                </Text>
                <Text style={styles.statLabel}>Banned</Text>
              </View>
              <Pressable
                style={({ pressed }) => [styles.refreshBtn, pressed && styles.pressed]}
                onPress={handleRefresh}
                disabled={refreshing}
                accessibilityLabel="Refresh users"
              >
                <Ionicons name="refresh" size={22} color={colors.primary} />
              </Pressable>
            </View>

            <View style={styles.searchWrap}>
              <Ionicons name="search" size={20} color={colors.textMuted} style={styles.searchIcon} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search name, email, role…"
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                autoCapitalize="none"
                autoCorrect={false}
                clearButtonMode="while-editing"
                showSoftInputOnFocus
                blurOnSubmit={false}
              />
              {search.length > 0 ? (
                <Pressable onPress={() => setSearch("")} hitSlop={8} style={styles.clearBtn}>
                  <Ionicons name="close-circle" size={20} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {ROLE_FILTERS.map((f) => {
                const active = roleFilter === f.id;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => setRoleFilter(f.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.resultCount}>
              {filteredUsers.length} of {users.length} users
            </Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="people-outline" size={48} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>
              {search || roleFilter !== "all" ? "No matches" : "No users yet"}
            </Text>
            <Text style={styles.emptyHint}>
              {search || roleFilter !== "all"
                ? "Try a different search or filter"
                : "Pull down or tap refresh to reload"}
            </Text>
          </View>
        }
      />

      <Modal
        visible={!!actionMenuUser}
        transparent
        animationType="fade"
        onRequestClose={() => setActionMenuUser(null)}
      >
        <Pressable
          style={styles.actionMenuBackdrop}
          onPress={() => setActionMenuUser(null)}
        >
          <Pressable style={styles.actionMenu} onPress={(event) => event.stopPropagation()}>
            <View style={styles.actionMenuHeader}>
              <View style={styles.actionMenuAvatar}>
                <Text style={styles.actionMenuAvatarText}>
                  {`${actionMenuUser?.firstName?.[0] || ""}${actionMenuUser?.lastName?.[0] || ""}`
                    .toUpperCase() || "?"}
                </Text>
              </View>
              <View style={styles.actionMenuCopy}>
                <Text style={styles.actionMenuTitle}>
                  {actionMenuUser?.firstName || actionMenuUser?.username || "User actions"}
                </Text>
                <Text style={styles.actionMenuSubtitle}>Manage this account</Text>
              </View>
              <Pressable onPress={() => setActionMenuUser(null)} hitSlop={10}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>

            <Pressable
              style={styles.menuItem}
              onPress={() => {
                setViewUser(actionMenuUser);
                setActionMenuUser(null);
              }}
            >
              <View style={[styles.menuIcon, styles.menuIconView]}>
                <Ionicons name="eye-outline" size={19} color={colors.accentBlue} />
              </View>
              <View style={styles.menuItemCopy}>
                <Text style={styles.menuItemTitle}>View user</Text>
                <Text style={styles.menuItemSubtitle}>See account details</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>

            <Pressable
              style={styles.menuItem}
              onPress={() => actionMenuUser && openEditModal(actionMenuUser)}
            >
              <View style={[styles.menuIcon, styles.menuIconEdit]}>
                <Ionicons name="create-outline" size={19} color={colors.primary} />
              </View>
              <View style={styles.menuItemCopy}>
                <Text style={styles.menuItemTitle}>Edit user</Text>
                <Text style={styles.menuItemSubtitle}>Update name, username, role, or password</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>

            {actionMenuUser ? (
              <Pressable
                style={styles.menuItem}
                onPress={() => confirmToggleBan(actionMenuUser)}
              >
                <View style={[styles.menuIcon, actionMenuUser.publicMetadata?.banned ? styles.menuIconUnban : styles.menuIconBan]}>
                  <Ionicons
                    name={actionMenuUser.publicMetadata?.banned ? "checkmark-circle-outline" : "ban-outline"}
                    size={19}
                    color={actionMenuUser.publicMetadata?.banned ? colors.success : colors.error}
                  />
                </View>
                <View style={styles.menuItemCopy}>
                  <Text style={styles.menuItemTitle}>
                    {actionMenuUser.publicMetadata?.banned ? "Unban user" : "Ban user"}
                  </Text>
                  <Text style={styles.menuItemSubtitle}>
                    {actionMenuUser.publicMetadata?.banned
                      ? "Restore account access"
                      : "Block account access"}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Pressable>
            ) : null}

            <Pressable
              style={styles.menuItem}
              onPress={() => actionMenuUser && confirmDelete(actionMenuUser)}
            >
              <View style={[styles.menuIcon, styles.menuIconDelete]}>
                {deletingUserId === actionMenuUser?.id ? (
                  <ActivityIndicator size="small" color={colors.error} />
                ) : (
                  <Ionicons name="trash-outline" size={19} color={colors.error} />
                )}
              </View>
              <View style={styles.menuItemCopy}>
                <Text style={[styles.menuItemTitle, { color: colors.error }]}>Delete user</Text>
                <Text style={styles.menuItemSubtitle}>Permanently remove this account</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {refreshing ? (
        <View style={styles.refreshOverlay} pointerEvents="box-none">
          <View style={styles.refreshOverlayCard}>
            <Loading fullScreen={false} label="Refreshing users" />
          </View>
        </View>
      ) : null}

      <Modal
        visible={!!viewUser}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setViewUser(null)}
      >
        <SafeAreaView style={styles.modalSafe} edges={["top", "bottom"]}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>User details</Text>
              <Text style={styles.modalSubtitle}>Account overview</Text>
            </View>
            <Pressable onPress={() => setViewUser(null)} hitSlop={12}>
              <Ionicons name="close" size={28} color={colors.text} />
            </Pressable>
          </View>
          {viewUser ? (
            <ScrollView contentContainerStyle={styles.viewUserContent}>
              <View style={styles.viewUserHero}>
                <View style={styles.actionMenuAvatar}>
                  <Text style={styles.actionMenuAvatarText}>
                    {`${viewUser.firstName?.[0] || ""}${viewUser.lastName?.[0] || ""}`
                      .toUpperCase() || "?"}
                  </Text>
                </View>
                <Text style={styles.viewUserName}>
                  {`${viewUser.firstName || ""} ${viewUser.lastName || ""}`.trim() || "Unnamed user"}
                </Text>
                <Text style={styles.viewUserEmail}>{userEmail(viewUser) || "No email address"}</Text>
              </View>
              <View style={styles.detailGroup}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Username</Text>
                  <Text style={styles.detailValue}>{viewUser.username ? `@${viewUser.username}` : "Not set"}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Role</Text>
                  <Text style={styles.detailValue}>{formatRole(viewUser.publicMetadata?.role || "member")}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Area</Text>
                  <Text style={styles.detailValue}>{viewUser.publicMetadata?.area || "Not assigned"}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Status</Text>
                  <Text style={[styles.detailValue, { color: viewUser.publicMetadata?.banned ? colors.error : colors.success }]}>
                    {viewUser.publicMetadata?.banned ? "Banned" : "Active"}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>User ID</Text>
                  <Text style={styles.detailValue} numberOfLines={1}>{viewUser.id}</Text>
                </View>
              </View>
            </ScrollView>
          ) : null}
        </SafeAreaView>
      </Modal>

      <Modal visible={modalOpen} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalSafe} edges={["top", "bottom"]}>
          <KeyboardAvoidingView
            style={styles.modalFlex}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderIdentity}>
                <View style={styles.modalHeaderIcon}>
                  <Ionicons name="person-outline" size={20} color={colors.primary} />
                </View>
                <View>
                  <Text style={styles.modalTitle}>Edit user</Text>
                  <Text style={styles.modalSubtitle}>
                    Update profile and access settings
                  </Text>
                </View>
              </View>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={12}>
                <Ionicons name="close" size={28} color={colors.text} />
              </Pressable>
            </View>

            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.modalScrollContent}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.editIntro}>
                <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
                <Text style={styles.editIntroText}>
                  Changes apply immediately to this account. Leave the password blank to keep it unchanged.
                </Text>
              </View>

              <Text style={styles.sectionLabel}>Personal details</Text>
              <Text style={styles.inputLabel}>First name</Text>
              <TextInput
                value={editFirstName}
                onChangeText={setEditFirstName}
                placeholder="First name"
                placeholderTextColor={colors.textMuted}
                style={styles.areaInput}
                autoCapitalize="words"
              />
              <Text style={styles.inputLabel}>Last name</Text>
              <TextInput
                value={editLastName}
                onChangeText={setEditLastName}
                placeholder="Last name"
                placeholderTextColor={colors.textMuted}
                style={styles.areaInput}
                autoCapitalize="words"
              />
              <Text style={styles.inputLabel}>Username</Text>
              <TextInput
                value={editUsername}
                onChangeText={setEditUsername}
                placeholder="Username"
                placeholderTextColor={colors.textMuted}
                style={styles.areaInput}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="username"
              />

              <Text style={styles.sectionLabel}>Access</Text>
              <Text style={styles.inputLabel}>Role</Text>
              <View style={styles.roleGrid}>
                {ROLES.map((r) => {
                  const selected = newRole === r;
                  return (
                    <Pressable
                      key={r}
                      onPress={() => setNewRole(r)}
                      style={[styles.roleOption, selected && styles.roleOptionSelected]}
                    >
                      <Text style={[styles.roleOptionText, selected && styles.roleOptionTextSelected]}>
                        {formatRole(r)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {(newRole === "chief" || newRole === "chief_asst") && (
                <>
                  <Text style={styles.inputLabel}>Assigned area</Text>
                  <TextInput
                    value={area}
                    onChangeText={setArea}
                    placeholder="e.g. asokore_mampong"
                    placeholderTextColor={colors.textMuted}
                    style={styles.areaInput}
                    showSoftInputOnFocus
                    blurOnSubmit={false}
                  />
                </>
              )}

              <Text style={styles.sectionLabel}>Security</Text>
              <Text style={styles.inputLabel}>New password</Text>
              <View style={styles.passwordInputWrap}>
                <TextInput
                  value={editPassword}
                  onChangeText={setEditPassword}
                  placeholder="Leave blank to keep current password"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.areaInput, styles.passwordInput]}
                  secureTextEntry={!showEditPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Pressable
                  style={styles.passwordToggle}
                  onPress={() => setShowEditPassword((visible) => !visible)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={showEditPassword ? "Hide password" : "Show password"}
                >
                  <Ionicons
                    name={showEditPassword ? "eye-off-outline" : "eye-outline"}
                    size={21}
                    color={colors.textMuted}
                  />
                </Pressable>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <Pressable
                style={[styles.modalBtn, styles.modalBtnSecondary]}
                onPress={() => setModalOpen(false)}
                disabled={saving}
              >
                <Text style={styles.modalBtnSecondaryText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, styles.modalBtnPrimary, saving && styles.btnDisabled]}
                onPress={updateUserRole}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.modalBtnPrimaryText}>Save changes</Text>
                )}
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

function createStyles(
  colors: ReturnType<typeof useTheme>["colors"],
  spacing: ReturnType<typeof useTheme>["spacing"],
  borderRadius: ReturnType<typeof useTheme>["borderRadius"],
  isDark: boolean,
) {
  const cardShadow: ViewStyle =
    Platform.OS === "ios"
      ? {
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDark ? 0.25 : 0.08,
          shadowRadius: 8,
        }
      : { elevation: 3 };

  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surfaceAlt,
    },
    centered: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
      gap: spacing.md,
    },
    loadingText: {
      color: colors.textMuted,
      fontSize: fontSize.md,
    },
    errorBanner: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: spacing.sm,
      backgroundColor: colors.error,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    errorText: {
      flex: 1,
      color: colors.white,
      fontSize: fontSize.sm,
      fontWeight: weights.medium,
    },
    errorRetry: {
      color: "rgba(255,255,255,0.85)",
      fontSize: fontSize.xs,
      fontWeight: weights.semibold,
    },
    refreshOverlay: {
      ...StyleSheet.absoluteFill,
      backgroundColor: isDark ? "rgba(15, 23, 42, 0.55)" : "rgba(255, 255, 255, 0.65)",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 10,
    },
    refreshOverlayCard: {
      backgroundColor: colors.background,
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.lg,
      borderRadius: borderRadius.xl,
      alignItems: "center",
      gap: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    refreshOverlayText: {
      fontSize: fontSize.sm,
      fontWeight: weights.medium,
      color: colors.textSecondary,
    },
    toolbar: {
      backgroundColor: colors.background,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.sm,
      marginBottom: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    statsRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    statCard: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: borderRadius.lg,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    statValue: {
      fontSize: fontSize.xl,
      fontWeight: weights.bold,
      color: colors.primary,
    },
    statLabel: {
      fontSize: fontSize.xs,
      color: colors.textMuted,
      marginTop: 2,
      fontWeight: weights.medium,
    },
    refreshBtn: {
      width: 48,
      height: 48,
      borderRadius: borderRadius.lg,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    searchWrap: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      marginBottom: spacing.md,
    },
    searchIcon: {
      marginRight: spacing.sm,
    },
    searchInput: {
      flex: 1,
      paddingVertical: Platform.OS === "ios" ? spacing.md : spacing.sm,
      fontSize: fontSize.base,
      color: colors.text,
    },
    clearBtn: {
      padding: spacing.xs,
    },
    chipsRow: {
      gap: spacing.sm,
      paddingBottom: spacing.sm,
    },
    chip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    chipText: {
      fontSize: fontSize.sm,
      fontWeight: weights.semibold,
      color: colors.textSecondary,
    },
    chipTextActive: {
      color: colors.white,
    },
    resultCount: {
      fontSize: fontSize.xs,
      color: colors.textMuted,
      marginTop: spacing.xs,
    },
    listContent: {
      flexGrow: 1,
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.xxxl,
      gap: spacing.md,
    },
    card: {
      backgroundColor: colors.background,
      borderRadius: borderRadius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
      ...cardShadow,
    },
    cardMain: {
      padding: spacing.lg,
      paddingBottom: spacing.md,
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
    },
    identityRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      flex: 1,
    },
    moreButton: {
      width: 36,
      height: 36,
      borderRadius: borderRadius.full,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceAlt,
    },
    avatarWrap: {
      position: "relative",
    },
    avatar: {
      width: 52,
      height: 52,
      borderRadius: borderRadius.full,
      backgroundColor: colors.primaryAccent,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarImage: {
      width: 52,
      height: 52,
      borderRadius: borderRadius.full,
    },
    avatarText: {
      color: colors.white,
      fontWeight: weights.bold,
      fontSize: fontSize.md,
    },
    statusDot: {
      position: "absolute",
      right: -1,
      bottom: 1,
      width: 13,
      height: 13,
      borderRadius: 7,
      backgroundColor: colors.success,
      borderWidth: 2,
      borderColor: colors.background,
    },
    statusDotBanned: {
      backgroundColor: colors.error,
    },
    cardBody: {
      flex: 1,
      minWidth: 0,
    },
    nameRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      flexWrap: "wrap",
    },
    name: {
      fontSize: fontSize.md,
      fontWeight: weights.bold,
      color: colors.text,
      flexShrink: 1,
    },
    email: {
      fontSize: fontSize.sm,
      color: colors.textMuted,
      marginTop: 2,
    },
    username: {
      fontSize: fontSize.xs,
      color: colors.textSecondary,
      marginTop: 2,
    },
    badgeRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.xs,
      marginTop: spacing.sm,
    },
    metaChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      borderRadius: borderRadius.full,
      paddingHorizontal: spacing.sm,
      paddingVertical: 5,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
    },
    metaChipText: {
      color: colors.textSecondary,
      fontSize: fontSize.xs,
      fontWeight: weights.medium,
    },
    cardActions: {
      flexDirection: "row",
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.lg,
    },
    actionBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.xs,
      minHeight: 40,
      paddingHorizontal: spacing.sm,
      borderRadius: borderRadius.md,
      borderWidth: 1,
    },
    actionEdit: {
      backgroundColor: colors.primary + "10",
      borderColor: colors.primary + "35",
    },
    actionBan: {
      backgroundColor: colors.error + "0D",
      borderColor: colors.error + "30",
    },
    actionUnban: {
      backgroundColor: colors.success + "12",
      borderColor: colors.success + "35",
    },
    actionDelete: {
      backgroundColor: colors.error + "0D",
      borderColor: colors.error + "30",
    },
    disabledAction: {
      opacity: 0.55,
    },
    actionLabelEdit: {
      color: colors.primary,
      fontSize: fontSize.sm,
      fontWeight: weights.semibold,
    },
    actionLabelBan: {
      color: colors.error,
      fontSize: fontSize.sm,
      fontWeight: weights.semibold,
    },
    actionLabelUnban: {
      color: colors.success,
      fontSize: fontSize.sm,
      fontWeight: weights.semibold,
    },
    actionLabelDelete: {
      color: colors.error,
      fontSize: fontSize.sm,
      fontWeight: weights.semibold,
    },
    actionMenuBackdrop: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(2, 6, 23, 0.48)",
      padding: spacing.lg,
    },
    actionMenu: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.xl,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    actionMenuHeader: {
      flexDirection: "row",
      alignItems: "center",
      padding: spacing.sm,
      paddingBottom: spacing.md,
      marginBottom: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    actionMenuAvatar: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary,
    },
    actionMenuAvatarText: {
      color: colors.white,
      fontSize: fontSize.sm,
      fontWeight: weights.bold,
    },
    actionMenuCopy: {
      flex: 1,
      marginLeft: spacing.sm,
    },
    actionMenuTitle: {
      color: colors.text,
      fontSize: fontSize.md,
      fontWeight: weights.bold,
    },
    actionMenuSubtitle: {
      color: colors.textMuted,
      fontSize: fontSize.xs,
      marginTop: 2,
    },
    menuItem: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 66,
      paddingHorizontal: spacing.sm,
      borderRadius: borderRadius.lg,
    },
    menuIcon: {
      width: 38,
      height: 38,
      borderRadius: borderRadius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    menuIconEdit: {
      backgroundColor: colors.primary + "12",
    },
    menuIconView: {
      backgroundColor: colors.accentBlue + "12",
    },
    menuIconBan: {
      backgroundColor: colors.error + "10",
    },
    menuIconUnban: {
      backgroundColor: colors.success + "12",
    },
    menuIconDelete: {
      backgroundColor: colors.error + "10",
    },
    menuItemCopy: {
      flex: 1,
      marginLeft: spacing.md,
    },
    menuItemTitle: {
      color: colors.text,
      fontSize: fontSize.sm,
      fontWeight: weights.semibold,
    },
    menuItemSubtitle: {
      color: colors.textMuted,
      fontSize: fontSize.xs,
      marginTop: 3,
    },
    viewUserContent: {
      padding: spacing.lg,
      gap: spacing.lg,
    },
    viewUserHero: {
      alignItems: "center",
      paddingVertical: spacing.lg,
    },
    viewUserName: {
      color: colors.text,
      fontSize: fontSize.xl,
      fontWeight: weights.bold,
      marginTop: spacing.md,
    },
    viewUserEmail: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
      marginTop: spacing.xs,
    },
    detailGroup: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.lg,
    },
    detailRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: spacing.md,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    detailLabel: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
    },
    detailValue: {
      flex: 1,
      color: colors.text,
      fontSize: fontSize.sm,
      fontWeight: weights.semibold,
      textAlign: "right",
    },
    pressed: {
      opacity: 0.85,
    },
    empty: {
      alignItems: "center",
      paddingVertical: spacing.xxxl,
      gap: spacing.sm,
    },
    emptyTitle: {
      fontSize: fontSize.lg,
      fontWeight: weights.bold,
      color: colors.text,
    },
    emptyHint: {
      fontSize: fontSize.sm,
      color: colors.textMuted,
      textAlign: "center",
    },
    modalSafe: {
      flex: 1,
      backgroundColor: colors.background,
    },
    modalFlex: {
      flex: 1,
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.lg,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    modalHeaderIdentity: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    modalHeaderIcon: {
      width: 40,
      height: 40,
      borderRadius: borderRadius.md,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary + "12",
    },
    modalTitle: {
      fontSize: fontSize.xl,
      fontWeight: weights.bold,
      color: colors.text,
    },
    modalSubtitle: {
      fontSize: fontSize.sm,
      color: colors.textMuted,
      marginTop: 4,
    },
    modalScroll: {
      flex: 1,
    },
    modalScrollContent: {
      padding: spacing.lg,
      paddingBottom: spacing.xxl,
      backgroundColor: colors.surfaceAlt,
    },
    editIntro: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: borderRadius.lg,
      backgroundColor: colors.primary + "0D",
      borderWidth: 1,
      borderColor: colors.primary + "25",
      marginBottom: spacing.md,
    },
    editIntroText: {
      flex: 1,
      color: colors.textSecondary,
      fontSize: fontSize.xs,
      lineHeight: 18,
    },
    sectionLabel: {
      fontSize: fontSize.sm,
      fontWeight: weights.bold,
      color: colors.text,
      marginTop: spacing.lg,
      marginBottom: spacing.md,
      textTransform: "uppercase",
      letterSpacing: 0.7,
    },
    inputLabel: {
      fontSize: fontSize.sm,
      fontWeight: weights.semibold,
      color: colors.textSecondary,
      marginBottom: spacing.sm,
      marginTop: spacing.sm,
    },
    roleGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
    roleOption: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    roleOptionSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    roleOptionText: {
      fontSize: fontSize.sm,
      fontWeight: weights.semibold,
      color: colors.text,
    },
    roleOptionTextSelected: {
      color: colors.white,
    },
    areaInput: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      fontSize: fontSize.base,
      color: colors.text,
      backgroundColor: colors.surface,
      minHeight: 50,
    },
    passwordInputWrap: {
      position: "relative",
      justifyContent: "center",
    },
    passwordInput: {
      paddingRight: 52,
    },
    passwordToggle: {
      position: "absolute",
      right: spacing.md,
      padding: spacing.xs,
    },
    modalFooter: {
      flexDirection: "row",
      gap: spacing.md,
      padding: spacing.lg,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
    },
    modalBtn: {
      flex: 1,
      paddingVertical: spacing.md,
      borderRadius: borderRadius.lg,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 48,
    },
    modalBtnPrimary: {
      backgroundColor: colors.primary,
    },
    modalBtnSecondary: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalBtnPrimaryText: {
      color: colors.white,
      fontWeight: weights.bold,
      fontSize: fontSize.md,
    },
    modalBtnSecondaryText: {
      color: colors.text,
      fontWeight: weights.bold,
      fontSize: fontSize.md,
    },
    btnDisabled: {
      opacity: 0.6,
    },
  });
}
