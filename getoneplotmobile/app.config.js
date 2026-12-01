export default ({ config }) => {
  const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || "";

  return {
    ...config,
    ios: {
      ...config.ios,
      config: {
        ...config.ios?.config,
        googleMapsApiKey,
      },
    },
    android: {
      ...config.android,
      config: {
        ...config.android?.config,
        googleMaps: {
          apiKey: googleMapsApiKey,
        },
      },
    },
    plugins: [
      ...(config.plugins || []).filter(
        (plugin) => !(Array.isArray(plugin) && plugin[0] === "react-native-maps"),
      ),
      [
        "expo-router",
        {
          origin: process.env.EXPO_PUBLIC_APP_URL,
        },
      ],
      "expo-secure-store",
      [
        "react-native-maps",
        {
          iosGoogleMapsApiKey: googleMapsApiKey,
          androidGoogleMapsApiKey: googleMapsApiKey,
        },
      ],
      "expo-image",
      [
        "expo-splash-screen",
        {
          image: "./assets/splash-logo.png",
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: "#ffffff",
        },
      ],
      "expo-web-browser",
    ],
  };
};
