import { AdviserFinancialYear, Job } from "../navigation/types";
import { fyEndYear, getToggleYears } from "./financialYear";

const pad = (n: number) => String(n).padStart(2, "0");

// "10/12/2026". A value with a time zone ("Z", "+11:00") is converted to the phone's
// local day; otherwise the day is taken straight from the text so no time zone can shift it.
export const formatJobDate = (value: string | null): string => {
  if (!value) return "-";

  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(value.trim())) {
    const date = new Date(value);
    if (!isNaN(date.getTime())) {
      return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
    }
  }

  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : value;
};

export const isCompleted = (job: Job) => !!job.completedDate;

// The Outstanding chip covers every unfinished job. (The orange label beside a due date
// uses the server's isOverdue instead.)
export const isOutstanding = (job: Job) =>
  !job.completedDate ||
  job.jobStatus?.label.trim().toLowerCase() === "outstanding";

const jobNumber = (jobNo: string) => {
  const digits = jobNo.replace(/\D/g, "");
  return digits ? Number(digits) : -1;
};

// Highest jobNo first, compared as numbers
export const sortJobs = (jobs: Job[]) =>
  [...jobs].sort(
    (a, b) =>
      jobNumber(b.jobNo) - jobNumber(a.jobNo) ||
      b.jobNo.localeCompare(a.jobNo)
  );

// Previous and current financial year, oldest first, from the years the jobs belong to
export const getJobYearChips = (jobs: Job[]): AdviserFinancialYear[] => {
  const years = new Map<number, AdviserFinancialYear>();
  jobs.forEach((job) => {
    if (job.financialYear && !years.has(job.financialYear.id)) {
      years.set(job.financialYear.id, job.financialYear);
    }
  });
  const all = [...years.values()].sort(
    (a, b) => (fyEndYear(a) ?? 0) - (fyEndYear(b) ?? 0)
  );
  return getToggleYears(all);
};

// Percentage for the progress bar, or null to hide it
export const jobProgress = (job: Job) =>
  job.jobStatus?.progress == null
    ? null
    : Math.min(100, Math.max(0, Math.round(job.jobStatus.progress)));

export const STATUS_COLORS = {
  completed: { background: "#E3F4EA", text: "#1F7A4D" },
  other: { background: "#E6EBF3", text: "#3B4A66" },
};

export const OUTSTANDING_COLOR = "#C2410C";
