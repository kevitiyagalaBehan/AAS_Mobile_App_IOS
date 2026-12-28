import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { RFPercentage } from "react-native-responsive-fontsize";
import { RouteProp, useRoute } from "@react-navigation/native";
import { useAuth } from "../context/AuthContext";
import { getJob } from "../utils/adviserApi";
import {
  formatJobDate,
  isCompleted,
  jobProgress,
  STATUS_COLORS,
} from "../utils/jobDisplay";
import { Card } from "../../components";
import { Job, JobsStackParamList } from "../navigation/types";
import { colors } from "../theme/colors";

// Starts from the job the list passed in, then refreshes it from the server
export default function JobDetailScreen() {
  const { params } = useRoute<RouteProp<JobsStackParamList, "JobDetail">>();
  const { userData } = useAuth();
  const authToken = userData?.authToken;
  const [job, setJob] = useState<Job>(params.job);
  const { width, height } = useWindowDimensions();
  const styles = getStyles(width, height);

  useEffect(() => {
    if (!authToken || !params.job.jobId) return;
    let cancelled = false;
    getJob(authToken, params.job.jobId)
      .then((data) => {
        if (!cancelled) setJob(data);
      })
      .catch((err) => console.error("Failed to load job:", err));
    return () => {
      cancelled = true;
    };
  }, [authToken, params.job.jobId]);

  const completed = isCompleted(job);
  const statusColors = completed ? STATUS_COLORS.completed : STATUS_COLORS.other;
  const progress = jobProgress(job);
  const dateChip = completed
    ? `Completed ${formatJobDate(job.completedDate)}`
    : job.dueDate
    ? `${job.isOverdue ? "Outstanding" : "Due"} ${formatJobDate(job.dueDate)}`
    : null;

  // Rows with `optional` are hidden when empty; the rest show "-"
  const rows: { label: string; value: string | null; optional?: boolean }[] = [
    { label: "Job no", value: job.jobNo },
    { label: "Job name", value: job.jobName },
    { label: "Account", value: job.accountName },
    { label: "Account no", value: job.accountNo, optional: true },
    { label: "Account type", value: job.accountType, optional: true },
    { label: "Practice", value: job.practiceName, optional: true },
    { label: "Assigned to", value: job.assignedTo },
    { label: "Financial year", value: job.financialYear?.label ?? null, optional: true },
    { label: "Status", value: job.jobStatus?.label || null, optional: true },
    { label: "Start date", value: formatJobDate(job.startDate) },
    { label: "Due date", value: formatJobDate(job.dueDate) },
    {
      label: "Completed",
      value: job.completedDate ? formatJobDate(job.completedDate) : null,
      optional: true,
    },
  ];
  const shownRows = rows.filter((row) => !row.optional || !!row.value);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.navyCard}>
        <Text style={styles.navySmall} numberOfLines={2}>
          {[job.jobNo, job.jobName].filter(Boolean).join(" · ")}
        </Text>
        <Text style={styles.navyTitle}>{job.accountName}</Text>

        <View style={styles.chips}>
          {!!job.jobStatus?.label && (
            <View style={[styles.chip, { backgroundColor: statusColors.background }]}>
              <Text style={[styles.chipText, { color: statusColors.text }]}>
                {job.jobStatus.label}
              </Text>
            </View>
          )}
          {!!dateChip && (
            <View style={styles.dateChip}>
              <Text style={styles.dateChipText}>{dateChip}</Text>
            </View>
          )}
        </View>

        {progress != null && (
          <View style={styles.progressRow}>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progress}%` }]} />
            </View>
            <Text style={styles.progressText}>{progress}%</Text>
          </View>
        )}
      </View>

      <Card>
        <Text style={styles.cardTitle}>Job details</Text>
        {shownRows.map((row, index) => (
          <View key={row.label} style={[styles.row, index > 0 && styles.rowBorder]}>
            <Text style={styles.rowLabel}>{row.label}</Text>
            <Text style={styles.rowValue}>{row.value || "-"}</Text>
          </View>
        ))}
        {!!job.jobDescription && (
          <View style={[styles.description, styles.rowBorder]}>
            <Text style={styles.rowLabel}>Job description</Text>
            <Text style={styles.descriptionText}>{job.jobDescription}</Text>
          </View>
        )}
      </Card>
    </ScrollView>
  );
}

const getStyles = (width: number, height: number) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "#eee",
    },
    content: {
      paddingHorizontal: width * 0.03,
      paddingBottom: height * 0.03,
    },
    navyCard: {
      backgroundColor: colors.primary,
      borderRadius: 18,
      padding: 16,
      marginTop: 12,
    },
    navySmall: {
      fontSize: RFPercentage(1.7),
      color: "#C9D3E6",
    },
    navyTitle: {
      fontSize: RFPercentage(2.6),
      fontWeight: "bold",
      color: "#fff",
      marginTop: 4,
    },
    chips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 12,
    },
    chip: {
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    chipText: {
      fontSize: RFPercentage(1.6),
      fontWeight: "bold",
    },
    dateChip: {
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 4,
      backgroundColor: "rgba(255, 255, 255, 0.12)",
    },
    dateChipText: {
      fontSize: RFPercentage(1.6),
      fontWeight: "600",
      color: "#fff",
    },
    progressRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 16,
    },
    progressTrack: {
      flex: 1,
      height: 8,
      borderRadius: 4,
      backgroundColor: "rgba(255, 255, 255, 0.15)",
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      borderRadius: 4,
      backgroundColor: "#5BCB5B",
    },
    progressText: {
      fontSize: RFPercentage(1.7),
      fontWeight: "bold",
      color: "#fff",
      marginLeft: 10,
    },
    cardTitle: {
      fontSize: RFPercentage(2.2),
      fontWeight: "bold",
      color: colors.primary,
      marginBottom: 4,
    },
    row: {
      flexDirection: "row",
      paddingVertical: 10,
    },
    rowBorder: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: "#E5E7EB",
    },
    rowLabel: {
      flex: 1,
      fontSize: RFPercentage(1.8),
      color: "#6B7280",
      marginRight: 12,
    },
    rowValue: {
      flex: 1.4,
      fontSize: RFPercentage(1.8),
      fontWeight: "600",
      color: "#333",
      textAlign: "right",
    },
    description: {
      paddingVertical: 10,
    },
    descriptionText: {
      fontSize: RFPercentage(1.8),
      color: "#333",
      marginTop: 4,
    },
  });
