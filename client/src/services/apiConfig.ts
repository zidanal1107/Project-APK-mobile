import { Platform } from "react-native";

// Expo Web
const WEB_URL = "http://localhost:3000";

// Android Emulator
const ANDROID_EMULATOR_URL = "http://10.0.2.2:3000";

// iOS Simulator
const IOS_SIMULATOR_URL = "http://192.168.1.75:3000";

// EXPO_PUBLIC_API_URL bisa ditulis dengan atau tanpa suffix "/api".
const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");

const platformApiUrl =
  Platform.OS === "web"
    ? WEB_URL
    : Platform.OS === "ios"
      ? IOS_SIMULATOR_URL
      : ANDROID_EMULATOR_URL;

export const API_URL = configuredApiUrl || platformApiUrl;

export const API_BASE_URL = `${API_URL}${API_URL.endsWith("/api") ? "" : "/api"}`;
