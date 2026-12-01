import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useTheme } from "../../src/constants/theme";
import { useCartStore } from "../../src/stores/cartStore";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StyleSheet, View, type ColorValue } from "react-native";

type TabIconProps = {
  color: ColorValue;
  activeColor: string;
  focused: boolean;
  filled: keyof typeof Ionicons.glyphMap;
  outline: keyof typeof Ionicons.glyphMap;
};

function TabIcon({ color, activeColor, focused, filled, outline }: TabIconProps) {
  return (
    <View
      style={[
        styles.iconContainer,
        focused && { backgroundColor: `${activeColor}20` },
      ]}
    >
      <Ionicons name={focused ? filled : outline} size={22} color={color} />
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useTheme();
  const cartCount = useCartStore((state) => state.plots.length);
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primaryAccent,
        tabBarInactiveTintColor: colors.textMuted,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "700" },
        headerShadowVisible: false,
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700", marginTop: 2 },
        tabBarItemStyle: { paddingTop: 5 },
        tabBarStyle: {
          height: 62 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 8),
          backgroundColor: colors.surface,
          borderTopWidth: 0,
          shadowColor: colors.shadow,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.18,
          shadowRadius: 18,
          elevation: 12,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} activeColor={colors.primaryAccent} focused={focused} filled="home" outline="home-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="sites"
        options={{
          title: "Our Sites",
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} activeColor={colors.primaryAccent} focused={focused} filled="map" outline="map-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="marketplace"
        options={{
          title: "Marketplace",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              color={color}
              activeColor={colors.primaryAccent}
              focused={focused}
              filled="storefront"
              outline="storefront-outline"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          title: "Cart",
          tabBarBadge: cartCount > 0 ? cartCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.primaryAccent,
            color: colors.white,
            fontSize: 10,
          },
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} activeColor={colors.primaryAccent} focused={focused} filled="cart" outline="cart-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              color={color}
              activeColor={colors.primaryAccent}
              focused={focused}
              filled="person-circle"
              outline="person-circle-outline"
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconContainer: {
    minWidth: 42,
    minHeight: 31,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
  },
});
