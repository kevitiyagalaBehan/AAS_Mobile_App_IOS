import React from "react";
import {
  createStackNavigator,
  StackNavigationOptions,
} from "@react-navigation/stack";
import { Platform, StyleSheet, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { RFPercentage } from "react-native-responsive-fontsize";
import JobsScreen from "../screens/JobsScreen";
import JobDetailScreen from "../screens/JobDetailScreen";
import { useClientView } from "../../hooks/useClientView";
import { useAuth } from "../context/AuthContext";
import { JobsScope, JobsStackParamList } from "./types";
import { colors } from "../theme/colors";

const Stack = createStackNavigator<JobsStackParamList>();

type Props = {
  scope: JobsScope;
};

// The adviser's Jobs tab uses scope "practice"; the Jobs tab inside an account uses "account"
export default function JobsStackNavigator({ scope }: Props) {
  const { userData } = useAuth();
  const { openClient } = useClientView();
  // Only an adviser on their own Jobs tab can jump to the job's account
  const canViewPortfolio =
    scope === "practice" && userData?.userType === "practice";

  // "< Jobs" on the left, no title. The library's default back-arrow image doesn't
  // render on this setup, so draw it with an icon.
  const detailOptions = ({
    navigation,
    route,
  }: {
    navigation: any;
    route: { params: JobsStackParamList["JobDetail"] };
  }): StackNavigationOptions => ({
    headerShown: true,
    title: "",
    headerStyle: {
      backgroundColor: "#eee",
      elevation: 0,
      shadowOpacity: 0,
      borderBottomWidth: 0,
    },
    headerLeft: () => (
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        hitSlop={10}
        style={styles.headerButton}
        accessibilityRole="button"
        accessibilityLabel="Back to jobs"
      >
        <Ionicons name="chevron-back" size={22} color={colors.link} />
        <Text style={styles.headerText}>Jobs</Text>
      </TouchableOpacity>
    ),
    headerRight: canViewPortfolio
      ? () => (
          <TouchableOpacity
            onPress={() => {
              const { job } = route.params;
              openClient({
                accountId: job.accountId,
                accountName: job.accountName,
                accountType: job.accountType ?? "",
                clientNames: null,
              });
            }}
            hitSlop={10}
            style={[styles.headerButton, styles.headerRight]}
            accessibilityRole="button"
          >
            <Text style={styles.headerText}>View portfolio</Text>
          </TouchableOpacity>
        )
      : undefined,
  });

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="JobList"
        component={JobsScreen}
        initialParams={{ scope }}
      />
      <Stack.Screen
        name="JobDetail"
        component={JobDetailScreen}
        options={detailOptions}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  headerButton: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: Platform.OS === "ios" ? 8 : 0,
  },
  headerRight: {
    marginLeft: 0,
    marginRight: Platform.OS === "ios" ? 12 : 8,
  },
  headerText: {
    fontSize: RFPercentage(2.1),
    color: colors.link,
  },
});
