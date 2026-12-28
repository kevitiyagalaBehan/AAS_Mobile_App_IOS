import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Alert,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Modal,
  useWindowDimensions,
  Platform,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { FontAwesome, Ionicons } from "@expo/vector-icons";
import {
  loginUser,
  loginWithBiometric,
  requestPasswordReset,
} from "../utils/pimsApi";
import {
  BiometricLabel,
  clearBiometric,
  getBiometricSupport,
  isBiometricEnabled,
  readBiometricToken,
} from "../utils/biometricStorage";
import { LoginScreenNavigationProp } from "../navigation/types";
import { buildDeviceInfo } from "../utils/deviceInfo";
import PracticeLogo from "../../components/PracticeLogo";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { RFPercentage } from "react-native-responsive-fontsize";
import { useSession } from "../../hooks/useSession";
import { colors } from "../theme/colors";

// The biometric prompt opens by itself once per app launch, never after a logout
let launchPromptDone = false;

export default function LoginScreen() {
  const { startSession, enterApp } = useSession();
  const { width, height } = useWindowDimensions();
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [secureTextEntry, setSecureTextEntry] = useState<boolean>(true);
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [email, setEmail] = useState<string>("");
  const [emailError, setEmailError] = useState<string>("");
  const navigation = useNavigation<LoginScreenNavigationProp>();
  // Set while biometric login is on for this device
  const [biometricLabel, setBiometricLabel] = useState<BiometricLabel | null>(null);
  const [biometricBusy, setBiometricBusy] = useState(false);

  const handleBiometricLogin = async (label: BiometricLabel) => {
    if (biometricBusy) return;
    setBiometricBusy(true);
    try {
      const read = await readBiometricToken("Log in to AAS");
      switch (read.status) {
        case "cancelled":
          return;
        case "lockout":
          Alert.alert(
            "Too many attempts",
            `${label} is locked. Please log in with your password.`
          );
          return;
        case "gone":
          await clearBiometric();
          setBiometricLabel(null);
          Alert.alert(
            `${label} login turned off`,
            `Your ${label} settings changed on this phone. Please log in with your password, then turn ${label} login on again.`
          );
          return;
        case "error":
          Alert.alert(
            "Biometric login failed",
            "Please try again, or log in with your password."
          );
          return;
      }

      const deviceInfo = await buildDeviceInfo();
      const result = await loginWithBiometric(read.token, deviceInfo);

      if (result.status === "success") {
        await startSession(result.login, result.practice);
        // Straight into the app, without the login method chooser
        enterApp(result.login);
        return;
      }

      if (result.status === "disabled") {
        await clearBiometric();
        setBiometricLabel(null);
        Alert.alert(`${label} login turned off`, result.message);
        return;
      }

      // Keep the token so the next try can work (e.g. no connection)
      Alert.alert("Login Error", result.message);
    } catch (error) {
      console.error("Biometric login failed:", error);
      Alert.alert("Biometric login failed", "Please try again, or log in with your password.");
    } finally {
      setBiometricBusy(false);
    }
  };

  useEffect(() => {
    const promptAtLaunch = !launchPromptDone;
    launchPromptDone = true;

    (async () => {
      if (!(await isBiometricEnabled())) return;
      const { label } = await getBiometricSupport();
      setBiometricLabel(label);
      if (promptAtLaunch) handleBiometricLogin(label);
    })();
  }, []);

  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const handleLogin = async () => {
    try {
      const deviceInfo = await buildDeviceInfo();
      const result = await loginUser(username, password, deviceInfo);

      if (!result.success) throw new Error(result.message);

      await startSession(result.login, result.practice);

      // Offered after every password login: whoever reaches this screen may have
      // forgotten their PIN or be a different person on a shared device
      navigation.replace("LoginMethodSetup");
    } catch (error: any) {
      Alert.alert("Login Error", error.message);
    }
  };

  const handleEmailChange = (text: string) => {
    setEmail(text);
    if (emailError) setEmailError("");
  };

  const handleForgotPasswordSubmit = async () => {
    if (!email) {
      setEmailError("Email is required");
      return;
    }

    if (!validateEmail(email)) {
      setEmailError("Please enter a valid email address");
      return;
    }

    try {
      const result = await requestPasswordReset(email);

      if (result) {
        Alert.alert(result.success ? "Success" : "Error", result.message, [
          {
            text: "OK",
            onPress: () => {
              if (result.success) {
                setModalVisible(false);
                setEmail("");
                setEmailError("");
              }
            },
          },
        ]);
      } else {
        throw new Error("Unexpected Error");
      }
    } catch (error: any) {
      Alert.alert(
        "Error",
        error.message || "Something went wrong. Please try again."
      );
    }
  };

  const styles = getStyles(width, height);

  return (
    <SafeAreaProvider>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <SafeAreaView style={styles.container}>
          <PracticeLogo
            style={styles.logo}
            practiceLogoStyle={styles.practiceLogo}
          />

          <TextInput
            style={styles.input}
            placeholder="Enter username"
            onChangeText={setUsername}
            value={username}
            autoCapitalize="none"
            placeholderTextColor="#999"
          />

          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Enter password"
              secureTextEntry={secureTextEntry}
              onChangeText={setPassword}
              value={password}
              autoCapitalize="none"
              placeholderTextColor="#999"
            />
            <TouchableOpacity
              onPress={() => setSecureTextEntry(!secureTextEntry)}
              style={styles.eyeIconContainer}
            >
              <FontAwesome
                name={secureTextEntry ? "eye" : "eye-slash"}
                size={20}
                color="#666"
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.loginButton}
            onPress={handleLogin}
            activeOpacity={0.8}
          >
            <Text style={styles.loginButtonText}>Login</Text>
          </TouchableOpacity>

          {biometricLabel && (
            <TouchableOpacity
              style={styles.biometricButton}
              onPress={() => handleBiometricLogin(biometricLabel)}
              disabled={biometricBusy}
              activeOpacity={0.8}
              accessibilityRole="button"
            >
              <Ionicons
                name={biometricLabel === "Face ID" ? "scan" : "finger-print"}
                size={20}
                color={colors.primary}
              />
              <Text style={styles.biometricButtonText}>
                Log in with {biometricLabel}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() => setModalVisible(true)}
            activeOpacity={0.2}
          >
            <Text style={styles.forgotPassword}>Forgot Password?</Text>
          </TouchableOpacity>

          <View style={styles.signUpContainer}>
            <Text style={styles.signUpText}>Don't have an account?</Text>
            <TouchableOpacity onPress={() => navigation.replace("SignUp")}>
              <Text style={styles.forgotPassword}>Sign Up</Text>
            </TouchableOpacity>
          </View>


          <Modal
            animationType="fade"
            transparent={true}
            visible={modalVisible}
            onRequestClose={() => {
              setModalVisible(false);
              setEmail("");
              setEmailError("");
            }}
          >
            <View style={styles.modalContainer}>
              <View style={styles.modalContent}>
                <Text style={styles.modalTitle}>Forgot Password</Text>

                <Text style={styles.modalText}>
                  Enter your email address and we'll send you a link to reset your password.
                </Text>

                <TextInput
                  style={[
                    styles.modalInput,
                    emailError ? styles.inputError : null,
                  ]}
                  placeholder="Enter your email"
                  placeholderTextColor="#999"
                  onChangeText={handleEmailChange}
                  value={email}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoFocus={true}
                />

                {emailError ? (
                  <Text style={styles.errorText}>{emailError}</Text>
                ) : null}

                <View style={styles.buttonContainer}>
                  <TouchableOpacity
                    style={[styles.button, styles.closeButton]}
                    onPress={() => {
                      setModalVisible(false);
                      setEmail("");
                      setEmailError("");
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.buttonText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.button, styles.submitButton]}
                    onPress={handleForgotPasswordSubmit}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.buttonText}>Send</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </SafeAreaProvider>
  );
}

const getStyles = (width: number, height: number) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "#fff",
      paddingHorizontal: 20,
    },
    logo: {
      width: width * 0.5,
      height: height * 0.2,
      //marginBottom: height * 0.05,
    },
    practiceLogo: {
      marginBottom: height * 0.03,
    },
    input: {
      width: "100%",
      padding: 15,
      borderWidth: 1,
      borderColor: "#ddd",
      borderRadius: 10,
      marginBottom: height * 0.01,
      fontSize: RFPercentage(2),
      color: "#333",
    },
    passwordContainer: {
      flexDirection: "row",
      alignItems: "center",
      width: "100%",
      borderWidth: 1,
      borderColor: "#ddd",
      borderRadius: 10,
      marginBottom: height * 0.02,
    },
    passwordInput: {
      flex: 1,
      padding: 15,
      fontSize: RFPercentage(2),
      color: "#333",
    },
    eyeIconContainer: {
      padding: 10,
      marginRight: width * 0.01,
    },
    loginButton: {
      backgroundColor: colors.primary,
      padding: 15,
      borderRadius: 10,
      width: "100%",
      alignItems: "center",
      marginBottom: height * 0.02,
    },
    loginButtonText: {
      color: "#fff",
      fontSize: RFPercentage(2),
      fontWeight: "bold",
    },
    biometricButton: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
      borderWidth: 1,
      borderColor: colors.primary,
      padding: 14,
      borderRadius: 10,
      width: "100%",
      marginBottom: height * 0.02,
    },
    biometricButtonText: {
      color: colors.primary,
      fontSize: RFPercentage(2),
      fontWeight: "bold",
    },
    forgotPassword: {
      color: colors.primary,
      fontSize: RFPercentage(2),
      textDecorationLine: "underline",
    },
    signUpText: {
      fontSize: RFPercentage(2),
      marginRight: 5,
    },
    signUpContainer: {
      flexDirection: 'row',
      justifyContent: 'center',
      marginTop: 10,
    },
    modalContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    modalContent: {
      width: width * 0.85,
      backgroundColor: "white",
      borderRadius: 10,
      padding: 20,
    },
    modalTitle: {
      fontSize: RFPercentage(2.5),
      fontWeight: "bold",
      color: colors.primary,
      marginBottom: height * 0.02,
      textAlign: "center",
    },
    modalText: {
      fontSize: RFPercentage(2),
      color: "#666",
      marginBottom: height * 0.02,
      textAlign: "center",
    },
    modalInput: {
      width: "100%",
      padding: 12,
      borderWidth: 1,
      borderColor: "#ddd",
      borderRadius: 10,
      marginBottom: height * 0.01,
      fontSize: RFPercentage(2),
    },
    inputError: {
      borderColor: "#ff4444",
    },
    errorText: {
      color: "#ff4444",
      fontSize: RFPercentage(2),
      marginBottom: height * 0.015,
      paddingHorizontal: width * 0.005,
    },
    buttonContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: height * 0.01,
    },
    button: {
      padding: 12,
      borderRadius: 10,
      width: "48%",
      alignItems: "center",
    },
    submitButton: {
      backgroundColor: colors.primary,
    },
    closeButton: {
      backgroundColor: "#ccc",
    },
    buttonText: {
      color: "white",
      fontSize: RFPercentage(2),
      fontWeight: "bold",
    },
  });
