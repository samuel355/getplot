import { useUser } from "@clerk/clerk-expo";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  type TextStyle,
} from "react-native";
import { Loading } from "../../src/components/ui/Loading";
import { DEVELOPMENTS } from "../../src/constants/developments";
import { useTheme } from "../../src/constants/theme";
import { formatGhs } from "../../src/lib/plotService";
import { supabase } from "../../src/lib/supabase";

type PlotInterest = {
  id: string;
  plotId?: string;
  plot_number?: string | number | null;
  plot_name?: string | null;
  plot_amount?: number | null;
  message?: string | null;
  created_at?: string | null;
  siteSlug?: string;
};

function getSiteSlug(siteName?: string | null) {
  if (!siteName) return undefined;
  return DEVELOPMENTS.find(
    (development) =>
      development.title.toLowerCase() === siteName.toLowerCase() ||
      development.slug.toLowerCase() === siteName.toLowerCase(),
  )?.slug;
}

export default function PlotInterestsScreen() {
  const { colors, spacing, borderRadius, fontSize, fontWeight } = useTheme();
  const { user } = useUser();
  const router = useRouter();
  const [interests, setInterests] = useState<PlotInterest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadInterests = useCallback(async () => {
    const email = user?.primaryEmailAddress?.emailAddress || user?.emailAddresses?.[0]?.emailAddress;
    if (!email) {
      setInterests([]);
      setLoading(false);
      return;
    }

    setError(null);
    const results = await Promise.all(
      DEVELOPMENTS.map(async (development) => {
        const { data, error: queryError } = await supabase
          .from(development.interestTable)
          .select("id, plotId, plot_number, plot_name, plot_amount, message, created_at")
          .eq("email", email)
          .order("created_at", { ascending: false });

        if (queryError) throw queryError;
        return (data ?? []).map((interest) => ({
          ...(interest as PlotInterest),
          siteSlug: development.slug,
        }));
      }),
    );

    const merged = results
      .flat()
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
    setInterests(merged);
  }, [user]);

  useEffect(() => {
    loadInterests()
      .catch((cause) => {
        console.error("Failed to load plot interests:", cause);
        setError("We couldn't load your plot interests. Please try again.");
      })
      .finally(() => setLoading(false));
  }, [loadInterests]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await loadInterests();
    } catch (cause) {
      console.error("Failed to refresh plot interests:", cause);
      setError("We couldn't refresh your plot interests.");
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) return <Loading label="Loading plot interests" />;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={interests}
        keyExtractor={(item) => `${item.siteSlug || "site"}-${item.id}`}
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: spacing.xl,
          flexGrow: interests.length === 0 ? 1 : undefined,
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text
              style={[
                styles.title,
                { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.bold as TextStyle["fontWeight"] },
              ]}
            >
              My Plot Interests
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Plots you have asked our team to follow up on.
            </Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="heart-outline" size={44} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No plot interests yet</Text>
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              Express interest in an available plot and it will appear here.
            </Text>
            {error ? <Text style={[styles.error, { color: colors.error }]}>{error}</Text> : null}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: borderRadius.xl },
              pressed && { opacity: 0.75 },
            ]}
            onPress={() => {
              const slug = item.siteSlug || getSiteSlug(item.plot_name);
              if (slug && item.plotId) {
                router.push({
                  pathname: "/(tabs)/sites/[slug]",
                  params: { slug, plotId: item.plotId },
                });
              }
            }}
          >
            <View style={[styles.icon, { backgroundColor: colors.primaryAccent + "20" }]}>
              <Ionicons name="map-outline" size={21} color={colors.primaryAccent} />
            </View>
            <View style={styles.copy}>
              <Text style={[styles.site, { color: colors.text }]} numberOfLines={1}>
                {item.plot_name || "Land site"}
              </Text>
              <Text style={[styles.plot, { color: colors.textSecondary }]}>
                Plot {item.plot_number || item.plotId || "N/A"}
              </Text>
              {item.plot_amount ? (
                <Text style={[styles.amount, { color: colors.primary }]}>
                  {formatGhs(item.plot_amount)}
                </Text>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { marginBottom: 18 },
  title: { marginBottom: 6 },
  subtitle: { fontSize: 14, lineHeight: 20 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  copy: { flex: 1 },
  site: { fontSize: 16, fontWeight: "700" },
  plot: { marginTop: 4, fontSize: 14 },
  amount: { marginTop: 4, fontSize: 13, fontWeight: "700" },
  empty: { alignItems: "center", justifyContent: "center", flex: 1, padding: 24 },
  emptyTitle: { fontSize: 17, fontWeight: "700", marginTop: 14 },
  emptyText: { textAlign: "center", marginTop: 8, lineHeight: 20 },
  error: { textAlign: "center", marginTop: 12 },
});
