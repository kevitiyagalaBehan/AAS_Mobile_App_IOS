import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { RFPercentage } from "react-native-responsive-fontsize";
import {
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { useAuth } from "../context/AuthContext";
import { getJobList, JobListScope } from "../utils/adviserApi";
import {
  formatJobDate,
  getJobYearChips,
  isCompleted,
  isOutstanding,
  OUTSTANDING_COLOR,
  sortJobs,
  STATUS_COLORS,
} from "../utils/jobDisplay";
import { ScreenTitle } from "../../components";
import { Job, JobList, JobsStackParamList } from "../navigation/types";
import { colors } from "../theme/colors";

// One list for the adviser's own Jobs tab (the whole practice) and for the Jobs tab
// inside an account (that account only)
export default function JobsScreen() {
  const { scope } = useRoute<RouteProp<JobsStackParamList, "JobList">>().params;
  const navigation =
    useNavigation<StackNavigationProp<JobsStackParamList, "JobList">>();
  const { userData } = useAuth();
  const authToken = userData?.authToken;
  const accountId = userData?.accountId;
  const isPractice = scope === "practice";
  const { width, height } = useWindowDimensions();
  const styles = getStyles(width, height);

  // The All response builds the year chips
  const [allJobs, setAllJobs] = useState<Job[]>([]);
  const [list, setList] = useState<JobList | null>(null);
  const [selectedYearId, setSelectedYearId] = useState<number | null>(null);
  const [outstandingOnly, setOutstandingOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  // Ignores a slow reply for a year that's no longer selected
  const requestId = useRef(0);

  const load = useCallback(
    async (yearId: number | null) => {
      if (!authToken || (!isPractice && !accountId)) return;
      const listScope: JobListScope = isPractice
        ? { kind: "practice" }
        : { kind: "account", accountId: accountId! };
      const id = ++requestId.current;
      setLoading(true);

      try {
        const result = await getJobList(authToken, listScope, yearId ?? undefined);
        if (id !== requestId.current) return;
        setList(result);
        if (yearId == null) setAllJobs(result.items);
        setError(false);
      } catch (err) {
        console.error("Failed to load jobs:", err);
        if (id === requestId.current) setError(true);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [authToken, accountId, isPractice]
  );

  // Reload whichever year is showing each time the screen appears
  const selectedRef = useRef(selectedYearId);
  selectedRef.current = selectedYearId;
  useFocusEffect(
    useCallback(() => {
      load(selectedRef.current);
    }, [load])
  );

  const selectYear = (yearId: number | null) => {
    if (yearId === selectedYearId) return;
    setSelectedYearId(yearId);
    load(yearId);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await load(selectedYearId);
    setRefreshing(false);
  };

  const yearChips = useMemo(() => getJobYearChips(allJobs), [allJobs]);
  const jobs = useMemo(() => sortJobs(list?.items ?? []), [list]);
  const outstandingCount = jobs.filter(isOutstanding).length;
  const shown = outstandingOnly ? jobs.filter(isOutstanding) : jobs;
  const selectedYear =
    yearChips.find((fy) => fy.id === selectedYearId) ??
    (selectedYearId != null ? list?.financialYear : null);

  const summary = list
    ? [
        `${list.count} ${list.count === 1 ? "job" : "jobs"}`,
        selectedYear ? `in ${selectedYear.label}` : null,
        isPractice && list.practiceName ? `for ${list.practiceName}` : null,
      ]
        .filter(Boolean)
        .join(" ")
    : null;

  const renderChip = (
    key: string,
    label: string,
    selected: boolean,
    onPress: () => void
  ) => (
    <TouchableOpacity
      key={key}
      style={[styles.chip, selected && styles.chipSelected]}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  const renderColumn = (label: string, value: string, extra?: React.ReactNode) => (
    <View style={styles.column}>
      <Text style={styles.columnLabel}>{label}</Text>
      <Text style={styles.columnValue} numberOfLines={2}>
        {value}
        {extra}
      </Text>
    </View>
  );

  const renderJob = ({ item }: { item: Job }) => {
    const completed = isCompleted(item);
    const statusColors = completed ? STATUS_COLORS.completed : STATUS_COLORS.other;
    const smallLine = isPractice
      ? [item.jobNo, item.jobName].filter(Boolean).join(" · ")
      : item.jobNo;
    const boldLine = isPractice ? item.accountName : item.jobName || item.jobNo;

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate("JobDetail", { job: item, scope })}
        activeOpacity={0.7}
        accessibilityRole="button"
      >
        <View style={styles.cardTop}>
          <View style={styles.cardTitles}>
            <Text style={styles.smallLine} numberOfLines={1}>
              {smallLine}
            </Text>
            <Text style={styles.boldLine} numberOfLines={2}>
              {boldLine}
            </Text>
          </View>
          {!!item.jobStatus?.label && (
            <View style={[styles.pill, { backgroundColor: statusColors.background }]}>
              <Text style={[styles.pillText, { color: statusColors.text }]}>
                {item.jobStatus.label}
              </Text>
            </View>
          )}
        </View>
        <View style={styles.columns}>
          {renderColumn("Start", formatJobDate(item.startDate))}
          {completed
            ? renderColumn("Completed", formatJobDate(item.completedDate))
            : renderColumn(
                "Due",
                formatJobDate(item.dueDate),
                item.isOverdue && (
                  <Text style={styles.outstanding}> Outstanding</Text>
                )
              )}
          {renderColumn("Assigned to", item.assignedTo || "-")}
        </View>
      </TouchableOpacity>
    );
  };

  const header = (
    <View>
      {isPractice ? (
        <Text style={styles.title} accessibilityRole="header">
          AAS Jobs
        </Text>
      ) : null}
      {!!summary && <Text style={styles.summary}>{summary}</Text>}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {renderChip("all", "All", selectedYearId == null, () => selectYear(null))}
        {yearChips.map((fy) =>
          renderChip(String(fy.id), fy.label, fy.id === selectedYearId, () =>
            selectYear(fy.id)
          )
        )}
        {renderChip(
          "outstanding",
          `Outstanding (${outstandingCount})`,
          outstandingOnly,
          () => setOutstandingOnly((on) => !on)
        )}
      </ScrollView>
    </View>
  );

  const empty = !list ? (
    loading ? (
      <ActivityIndicator style={styles.spinner} color={colors.primary} />
    ) : error ? (
      <Text style={styles.emptyText}>Couldn't load jobs.</Text>
    ) : null
  ) : (
    <Text style={styles.emptyText}>
      {outstandingOnly
        ? "No outstanding jobs."
        : selectedYear
        ? `No jobs for ${selectedYear.label}.`
        : "No jobs."}
    </Text>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {!isPractice && <ScreenTitle title="Jobs" />}
      <FlatList
        data={shown}
        keyExtractor={(item) => item.jobId || item.jobNo}
        renderItem={renderJob}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={styles.list}
        // Dimmed while a year loads, instead of blanking the list
        style={loading && !!list && styles.dimmed}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      />
    </SafeAreaView>
  );
}

const getStyles = (width: number, height: number) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "#eee",
    },
    dimmed: {
      opacity: 0.5,
    },
    list: {
      paddingHorizontal: width * 0.03,
      paddingBottom: height * 0.03,
    },
    title: {
      fontSize: RFPercentage(3),
      fontWeight: "bold",
      color: colors.primary,
      paddingTop: height * 0.02,
    },
    summary: {
      fontSize: RFPercentage(1.8),
      color: "#5A6478",
      marginTop: 2,
    },
    chips: {
      gap: 8,
      paddingVertical: 12,
    },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      backgroundColor: "#fff",
      borderWidth: 1,
      borderColor: "#E5E7EB",
    },
    chipSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    chipText: {
      fontSize: RFPercentage(1.7),
      fontWeight: "600",
      color: colors.primary,
    },
    chipTextSelected: {
      color: "#fff",
    },
    card: {
      backgroundColor: "#fff",
      borderRadius: 14,
      borderWidth: 1,
      borderColor: "#E5E7EB",
      padding: 14,
    },
    separator: {
      height: 10,
    },
    cardTop: {
      flexDirection: "row",
      alignItems: "flex-start",
    },
    cardTitles: {
      flex: 1,
      marginRight: 10,
    },
    smallLine: {
      fontSize: RFPercentage(1.6),
      color: "#6B7280",
    },
    boldLine: {
      fontSize: RFPercentage(2),
      fontWeight: "bold",
      color: colors.primary,
      marginTop: 2,
    },
    pill: {
      borderRadius: 10,
      paddingHorizontal: 8,
      paddingVertical: 3,
      maxWidth: "45%",
    },
    pillText: {
      fontSize: RFPercentage(1.5),
      fontWeight: "bold",
    },
    columns: {
      flexDirection: "row",
      marginTop: 12,
      gap: 8,
    },
    column: {
      flex: 1,
    },
    columnLabel: {
      fontSize: RFPercentage(1.5),
      color: "#6B7280",
    },
    columnValue: {
      fontSize: RFPercentage(1.8),
      fontWeight: "600",
      color: "#333",
      marginTop: 2,
    },
    outstanding: {
      fontSize: RFPercentage(1.5),
      fontWeight: "bold",
      color: OUTSTANDING_COLOR,
    },
    spinner: {
      marginTop: 24,
    },
    emptyText: {
      fontSize: RFPercentage(1.9),
      color: "#6B7280",
      textAlign: "center",
      marginTop: 24,
    },
  });
