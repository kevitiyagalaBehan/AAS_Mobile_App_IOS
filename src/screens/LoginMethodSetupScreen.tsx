import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  Alert,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { SafeAreaView } from "react-native-safe-area-context";
import { RFPercentage } from "react-native-responsive-fontsize";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useSession } from "../../hooks/useSession";
import { BiometricSupport, getBiometricSupport } from "../utils/biometricStorage";
import { turnOnBiometric } from "../utils/loginMethods";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme/colors";

type Method = "biometric" | "pin";

// Shown after every password login, in place of the PIN setup offer
export default function LoginMethodSetupScreen() {
  const { userData } = useAuth();
  const { enterApp } = useSession();
  const navigation =
    useNavigation<StackNavigationProp<RootStackParamList, "LoginMethodSetup">>();
  const { width, height } = useWindowDimensions();
  const styles = getStyles(width, height);

  const [support, setSupport] = useState<BiometricSupport | null>(null);
  const [method, setMethod] = useState<Method>("biometric");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getBiometricSupport().then((result) => {
      setSupport(result);
      // Only PIN when the phone has no biometrics enrolled
      if (!result.available) setMethod("pin");
    });
  }, []);

  const goIntoApp = () => {
    if (userData) enterApp(userData);
  };

  const turnOn = async () => {
    if (method === "pin") {
      navigation.replace("PinSetup", { mode: "afterLogin" });
      return;
    }
    if (!userData?.authToken || !support) return;

    setBusy(true);
    try {
      const result = await turnOnBiometric(userData.authToken, support.label);
      if (result.success) {
        goIntoApp();
      } else {
        Alert.alert(`${support.label} login`, result.message);
      }
    } finally {
      setBusy(false);
    }
  };

  if (!support) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.center]}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  const options: { key: Method; title: string; subtitle: string; icon: any }[] = [
    ...(support.available
      ? [
          {
            key: "biometric" as Method,
            title: support.label,
            subtitle: `Log in with ${support.label}`,
            icon: support.label === "Face ID" ? "scan" : "finger-print",
          },
        ]
      : []),
    {
      key: "pin",
      title: "PIN",
      subtitle: "Log in with a 4-digit PIN",
      icon: "keypad",
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} bounces={false}>
        <Image
          source={require("../../assets/aas_logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        <Text style={styles.title}>You’re signed in</Text>
        <Text style={styles.subtitle}>
          Choose a faster way to log in next time on this phone.
          {support.available ? " Your biometric data never leaves this phone." : ""}
        </Text>

        <View style={styles.options} accessibilityRole="radiogroup">
          {options.map((option) => {
            const selected = method === option.key;
            return (
              <TouchableOpacity
                key={option.key}
                style={[styles.option, selected && styles.optionSelected]}
                onPress={() => setMethod(option.key)}
                activeOpacity={0.7}
                disabled={busy}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
              >
                <Ionicons name={option.icon} size={24} color={colors.primary} />
                <View style={styles.optionText}>
                  <Text style={styles.optionTitle}>{option.title}</Text>
                  <Text style={styles.optionSubtitle}>{option.subtitle}</Text>
                </View>
                <Ionicons
                  name={selected ? "radio-button-on" : "radio-button-off"}
                  size={22}
                  color={selected ? colors.primary : "#9CA3AF"}
                />
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          style={[styles.primaryButton, busy && styles.disabled]}
          onPress={turnOn}
          disabled={busy}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryText}>Turn on</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={goIntoApp}
          disabled={busy}
          style={styles.secondaryButton}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryText}>Not now</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const getStyles = (width: number, height: number) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: "#fff",
    },
    center: {
      justifyContent: "center",
      alignItems: "center",
    },
    container: {
      flexGrow: 1,
      justifyContent: "center",
      paddingHorizontal: 20,
      paddingVertical: 16,
    },
    logo: {
      alignSelf: "center",
      width: width * 0.4,
      height: height * 0.1,
      marginBottom: height * 0.02,
    },
    title: {
      fontSize: RFPercentage(3),
      fontWeight: "bold",
      color: colors.primary,
      textAlign: "center",
    },
    subtitle: {
      fontSize: RFPercentage(2),
      color: "#5A6478",
      textAlign: "center",
      marginTop: 8,
    },
    options: {
      marginTop: height * 0.03,
      gap: 10,
    },
    option: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: "#E5E7EB",
      borderRadius: 12,
      padding: 14,
    },
    optionSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    optionText: {
      flex: 1,
      marginHorizontal: 12,
    },
    optionTitle: {
      fontSize: RFPercentage(2.1),
      fontWeight: "bold",
      color: colors.primary,
    },
    optionSubtitle: {
      fontSize: RFPercentage(1.8),
      color: "#6B7280",
      marginTop: 2,
    },
    primaryButton: {
      backgroundColor: colors.primary,
      padding: 15,
      borderRadius: 10,
      alignItems: "center",
      marginTop: height * 0.03,
    },
    disabled: {
      opacity: 0.6,
    },
    primaryText: {
      color: "#fff",
      fontSize: RFPercentage(2),
      fontWeight: "bold",
    },
    secondaryButton: {
      alignItems: "center",
      padding: 12,
      marginTop: 8,
    },
    secondaryText: {
      color: colors.primary,
      fontSize: RFPercentage(2),
      textDecorationLine: "underline",
    },
  });
