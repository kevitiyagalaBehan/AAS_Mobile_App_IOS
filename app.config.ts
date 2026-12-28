import "dotenv/config";

// Both plugins write NSFaceIDUsageDescription, so they're given the same text
const FACE_ID_PERMISSION = "Use Face ID to log in to AAS quickly and securely.";

export default {
  expo: {
    name: "AAS",
    slug: "AAS",
    owner: "aas_mobile",
    version: "1.1.6",
    orientation: "default",
    icon: "./assets/ios-light.png",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.aasmobile.AAS",
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
      },
      entitlements: {
        "aps-environment": "development"
      }
    },
    web: {
      favicon: "./assets/adaptive-icon.png",
    },
    plugins: [
      "expo-asset",
      [
        "expo-splash-screen",
        {
          backgroundColor: "#ffffff",
          image: "./assets/aas_splash_icon.png",
          imageWidth: 200,
          resizeMode: "contain",
        },
      ],
      [
        "expo-notifications",
        {
          icon: "./assets/notification.png",
          color: "#ffffff"
        }
      ],
      ["expo-secure-store", { faceIDPermission: FACE_ID_PERMISSION }],
      ["expo-local-authentication", { faceIDPermission: FACE_ID_PERMISSION }],
      "@config-plugins/react-native-blob-util",
      "@config-plugins/react-native-pdf",
      "expo-font"
    ],
    extra: {
      apiBaseUrl: process.env.API_BASE_URL,
      docBaseUrl: process.env.DOC_BASE_URL,
      appEnv: process.env.APP_ENV,
      eas: {
        projectId: "38b9d62a-8670-4859-bc98-c801d5b2194a",
      },
    },
  },
};
