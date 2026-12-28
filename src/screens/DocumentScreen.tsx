import React from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { Document, ScreenTitle } from "../../components";
import { useRefreshTrigger } from "../../hooks/useRefreshTrigger";

export default function DocumentScreen() {
  const { width, height } = useWindowDimensions();
  const { refreshTrigger, refreshing, onRefresh } = useRefreshTrigger();
  const styles = getStyles(width);
  // Opened from the side menu when Members takes Documents' place on the tab bar
  const fromMenu = useRoute().name === "MenuDocuments";

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <ScrollView
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          contentContainerStyle={{ paddingBottom: height * 0.03 }}
          showsVerticalScrollIndicator={false}
          // One tap opens a search result even while the keyboard is up
          keyboardShouldPersistTaps="handled"
        >
          <ScreenTitle title="Documents" showBack={fromMenu} />
          <View style={styles.bodySection}>
            <Document refreshTrigger={refreshTrigger} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const getStyles = (width: number) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "#eee",
    },
    bodySection: {
      paddingHorizontal: width * 0.03,
    },
  });
