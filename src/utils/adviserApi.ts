import Constants from "expo-constants";
import {
  AccountsSummary,
  Job,
  JobList,
  AdviserAccount,
  AdviserFinancialYear,
  BadgeCounts,
  InvestmentOverview,
  JobPhase,
  JobStage,
  JobSummary,
} from "../navigation/types";
import { normaliseKey } from "./userRoute";

const apiBaseUrl = Constants.expoConfig?.extra?.apiBaseUrl as string;

// GET /AdviserDashboard/BadgeCounts isn't built yet. Until it is, no badges are shown.
const BADGE_COUNTS_ENABLED = false;

const getJson = async (authToken: string, path: string): Promise<any> => {
  const response = await fetch(`${apiBaseUrl}/${path}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${authToken}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`${path} failed: ${response.status}`);
  }

  return response.json();
};

const getAdviserJson = (authToken: string, path: string) =>
  getJson(authToken, `AdviserDashboard/${path}`);

const toNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

const toNullableNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const PHASES: Record<string, JobPhase> = {
  notstarted: "notStarted",
  inprogress: "inProgress",
  lodged: "lodged",
};

// The server types phase as a free string, so accept "NotStarted", "not_started" etc.
const parsePhase = (stage: any): JobPhase | null => {
  const phase = PHASES[normaliseKey(String(stage?.phase ?? ""))] ?? null;
  if (!phase) {
    console.warn(`Job stage ${stage?.code} has unknown phase "${stage?.phase}"`);
  }
  return phase;
};

// stageCounts keys arrive in lower case ("os") and stages[].code in upper case ("OS")
const stageKey = (code: unknown) => String(code ?? "").trim().toLowerCase();

const parseStageCounts = (counts: any): Record<string, number> => {
  const result: Record<string, number> = {};
  Object.entries(counts ?? {}).forEach(([code, count]) => {
    const key = stageKey(code);
    result[key] = (result[key] ?? 0) + toNumber(count);
  });
  return result;
};

const parseFinancialYear = (fy: any): AdviserFinancialYear | null =>
  fy && fy.id != null ? { id: Number(fy.id), label: String(fy.label ?? "") } : null;

export const normaliseJobSummary = (data: any): JobSummary => ({
  financialYear: parseFinancialYear(data?.financialYear),
  availableFinancialYears: (data?.availableFinancialYears ?? [])
    .map(parseFinancialYear)
    .filter(Boolean) as AdviserFinancialYear[],
  stages: (data?.stages ?? []).map(
    (stage: any): JobStage => ({
      code: stageKey(stage.code),
      name: String(stage.name ?? stage.code),
      phase: parsePhase(stage),
      sortOrder: toNumber(stage.sortOrder),
    })
  ),
  jobTypes: (data?.jobTypes ?? []).map((jobType: any) => ({
    jobTypeName: String(jobType.jobTypeName ?? ""),
    stageCounts: parseStageCounts(jobType.stageCounts),
    total: toNumber(jobType.total),
  })),
});

// No year: the year the server treats as current
export const getJobSummary = async (
  authToken: string,
  financialYearId?: number
): Promise<JobSummary> => {
  const path =
    financialYearId != null ? `JobSummary/${financialYearId}` : "JobSummary";
  return normaliseJobSummary(await getAdviserJson(authToken, path));
};

export const getInvestmentOverview = async (
  authToken: string
): Promise<InvestmentOverview> => {
  const data = await getAdviserJson(authToken, "InvestmentOverview");
  return {
    asAtDate: data?.asAtDate ?? null,
    fundsUnderManagement: toNumber(data?.fundsUnderManagement),
    portfolioClients: toNumber(data?.portfolioClients),
    averageBalance: toNumber(data?.averageBalance),
    entityTypes: (data?.entityTypes ?? []).map((item: any) => ({
      entityType: String(item.entityType ?? ""),
      clientCount: toNumber(item.clientCount),
      totalBalance: toNumber(item.totalBalance),
      averageBalance: toNumber(item.averageBalance),
    })),
    portfolioChecks: (data?.portfolioChecks ?? []).map((item: any) => ({
      checkKey: String(item.checkKey ?? ""),
      label: String(item.label ?? ""),
      clientCount: toNumber(item.clientCount),
    })),
    topTenInvestments: (data?.topTenInvestments ?? []).map((item: any) => ({
      investmentCode: String(item.investmentCode ?? ""),
      investmentName: item.investmentName || null,
      marketValue: toNumber(item.marketValue),
      clientCount: toNumber(item.clientCount),
      averageValue: toNumber(item.averageValue),
    })),
  };
};

export const getAdviserAccounts = async (
  authToken: string
): Promise<AccountsSummary> => {
  const data = await getAdviserJson(authToken, "AccountsSummary");
  return {
    totalAccounts: toNumber(data?.totalAccounts),
    fundsUnderManagement: toNumber(data?.fundsUnderManagement),
    filters: (data?.filters ?? []).map((filter: any) => ({
      key: String(filter.key ?? ""),
      label: String(filter.label ?? ""),
      count: toNumber(filter.count),
    })),
    items: (data?.items ?? []).map(
      (item: any): AdviserAccount => ({
        accountId: String(item.accountId),
        accountCode: String(item.accountCode ?? ""),
        accountName: String(item.accountName ?? ""),
        accountType: String(item.accountType ?? ""),
        clientNames: item.clientNames || null,
        balance: toNullableNumber(item.balance),
        cashBalance: toNullableNumber(item.cashBalance),
        lastViewedAt: item.lastViewedAt || null,
        practiceId: item.practiceId ?? null,
        practiceName: item.practiceName ?? null,
      })
    ),
  };
};

// Records the visit for Recently viewed. Never awaited by the UI; failures are only logged.
export const markAccountViewed = async (
  authToken: string,
  accountId: string
): Promise<void> => {
  try {
    const ok = await getAdviserJson(
      authToken,
      `ViewAccount/${encodeURIComponent(accountId)}`
    );
    if (ok !== true) console.warn("ViewAccount returned", ok);
  } catch (error) {
    console.warn("Failed to mark account viewed:", error);
  }
};

export const getBadgeCounts = async (
  authToken: string
): Promise<BadgeCounts | null> => {
  if (!BADGE_COUNTS_ENABLED) return null;

  try {
    const data = await getAdviserJson(authToken, "BadgeCounts");
    return {
      unreadNotifications: toNumber(data?.unreadNotifications),
      unansweredQueries: toNumber(data?.unansweredQueries),
      unreadInbox: toNumber(data?.unreadInbox),
    };
  } catch (error) {
    console.warn("Failed to load badge counts:", error);
    return null;
  }
};

// Jobs: used by the adviser's own Jobs tab (the whole practice) and by the Jobs tab
// inside an account (clients, and advisers viewing a client)

const toNullableString = (value: unknown) =>
  typeof value === "string" && value.trim() ? value : null;

// Query counts and queries are not part of this release, so they're not read
const parseJob = (item: any): Job => ({
  jobId: String(item?.jobId ?? ""),
  jobNo: String(item?.jobNo ?? ""),
  jobName: String(item?.jobName ?? ""),
  jobDescription: toNullableString(item?.jobDescription),
  accountId: String(item?.accountId ?? ""),
  accountName: String(item?.accountName ?? ""),
  accountNo: toNullableString(item?.accountNo),
  accountType: toNullableString(item?.accountType),
  assignedTo: toNullableString(item?.assignedTo),
  practiceName: toNullableString(item?.practiceName),
  financialYear: parseFinancialYear(item?.financialYear),
  jobStatus: item?.jobStatus
    ? {
        label: String(item.jobStatus.label ?? ""),
        progress: toNullableNumber(item.jobStatus.progress),
      }
    : null,
  startDate: toNullableString(item?.startDate),
  dueDate: toNullableString(item?.dueDate),
  completedDate: toNullableString(item?.completedDate),
  isOverdue: item?.isOverdue === true,
});

export type JobListScope =
  | { kind: "practice" }
  | { kind: "account"; accountId: string };

// No year: every year
export const getJobList = async (
  authToken: string,
  scope: JobListScope,
  financialYearId?: number
): Promise<JobList> => {
  const base =
    scope.kind === "practice"
      ? "Jobs/JobList"
      : `Jobs/JobList/Account/${encodeURIComponent(scope.accountId)}`;
  const path =
    financialYearId != null
      ? `${base}/FY/${financialYearId}`
      : scope.kind === "practice"
      ? `${base}/All`
      : base;

  const data = await getJson(authToken, path);
  const items = (data?.items ?? []).map(parseJob);
  return {
    count: typeof data?.count === "number" ? data.count : items.length,
    financialYear: parseFinancialYear(data?.financialYear),
    practiceName: toNullableString(data?.practiceName),
    items,
  };
};

export const getJob = async (authToken: string, jobId: string): Promise<Job> =>
  parseJob(await getJson(authToken, `Jobs/JobData/${encodeURIComponent(jobId)}`));
