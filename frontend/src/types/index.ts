export type User = { name: string; email: string; twoFactorEnabled: boolean };

export type AiProvider = "openrouter" | "openai" | "deepinfra" | "gemini" | "claude" | "tokenharbor";
export type Provider = "apify" | AiProvider;

export type Credential = { provider: Provider; lastFour: string; updatedAt: string };

export type Settings = {
  timezone: string;
  qualifyThreshold: number;
  aiProvider: AiProvider | null;
  aiModel: string | null;
  backupProvider: AiProvider | null;
  backupModel: string | null;
  /** Null: job alerts go to the login email. */
  alertEmail: string | null;
  /** Waits until its owner confirms it. */
  newAlertEmail: string | null;
};

export type CvVersion = {
  id: string;
  number: number;
  error: string | null;
  errorLine: number | null;
  createdAt: string;
};

export type CvSummary = {
  id: string;
  name: string;
  isDefault: boolean;
  tailorMode: "manual" | "auto";
  /** "latex" can be changed for a job. "file" is a PDF, Word file or text that we only read. */
  kind: "latex" | "file";
  /** The name of the PDF or Word file, if there is one. */
  file: string | null;
  profileConfirmedAt: string | null;
  updatedAt: string;
  /** Empty for a CV of the kind "file". */
  versions: CvVersion[];
};

export type Block = {
  id: string;
  label: string;
  origin: "marker" | "detected" | "custom";
  editable: boolean;
  text: string;
};

export type Profile = {
  skills: string[];
  experience: { title: string; organization: string; period: string; facts: string[] }[];
  education: string[];
  projects: string[];
  other: string[];
};

export type Cv = CvSummary & {
  source: string;
  blocks: Block[];
  lockedSections: string[];
  profile: Profile | null;
  /** The photos that the code asks for. */
  photos: { path: string; saved: boolean }[];
};

export type JobStatus = "open" | "applied" | "interview" | "offer" | "rejected" | "hidden";

export type Evaluation = {
  summary: string;
  strengths: string[];
  gaps: string[];
  /** A must-have the candidate lacks, or "". */
  failedRequirement: string;
};

export type Website = "linkedin" | "bdjobs" | "indeed" | "glassdoor" | "bayt" | "himalayas";

export type JobSummary = {
  id: string;
  source: Website | "pasted";
  title: string;
  company: string;
  location: string;
  salary: string | null;
  postedAt: string | null;
  deadline: string | null;
  status: JobStatus;
  seenAt: string | null;
  scoring: "pending" | "done" | "failed";
  score: number | null;
  evaluation: Evaluation | null;
  employmentType: string | null;
  applyUrl: string | null;
  /** UK adverts only: what the words in them say about a visa. */
  visa: "offered" | "refused" | "required" | null;
  createdAt: string;
  /** The CV it was scored against. */
  cv: Pick<CvSummary, "id" | "name" | "kind"> | null;
};

/** The newest CV that AI wrote for a job. */
export type CvState = Pick<DocumentSummary, "id" | "status" | "error" | "approvedAt">;
export type ListedJob = JobSummary & { cvDocument: CvState | null };

export type Job = JobSummary & {
  description: string;
  skills: string[];
  seniority: string | null;
  jobUrl: string | null;
  scoringError: string | null;
  appliedAt: string | null;
  notes: string;
  history: { status: JobStatus; at: string }[];
};

export type JobList = {
  items: ListedJob[];
  total: number;
  pageSize: number;
  qualifyThreshold: number;
  waitingForScore: number;
  scoringNote: string | null;
  failedScores: number;
};

export type JobSearch = {
  id: string;
  /** "cv" looks on several websites for jobs that fit a CV. */
  source: "linkedin" | "bdjobs" | "indeed" | "cv";
  keyword: string;
  status: "running" | "done" | "failed";
  error: string | null;
  found: number;
  added: number;
  /** Found, but other jobs fit the CV better. */
  leftOut: number;
  createdAt: string;
};

export type DocumentSummary = {
  id: string;
  kind: "cv" | "letter" | "upload";
  name: string;
  status: "pending" | "ready" | "failed";
  error: string | null;
  size: number;
  approvedAt: string | null;
  createdAt: string;
};

/** One part of a CV that AI reworded for a job. */
export type CvPart = {
  id: string;
  label: string;
  reason: string;
  /** Words that the user's facts do not mention. */
  warnings: string[];
  accepted: boolean;
  changes: { start: number; before: string; after: string }[];
};

type InJob = { job: { id: string; title: string; company: string } };
export type CvDocument = DocumentSummary &
  InJob & { kind: "cv"; draft: { parts: CvPart[]; unchanged: string[] } | null };
export type LetterDocument = DocumentSummary &
  InJob & { kind: "letter"; draft: { text: string; warnings: string[] } | null };
export type JobDocument = CvDocument | LetterDocument | (DocumentSummary & InJob & { kind: "upload"; draft: null });

/** Filters for finding jobs with a CV. Countries are codes such as "BD". */
export type PlanFilters = {
  /** Where the user lives. */
  home: string;
  /** Where the user wants to work. */
  countries: string[];
  remoteOnly: boolean;
  remoteAbroad: boolean;
  jobType: string;
  level: string;
  visaSponsorship: boolean;
  without: string[];
  postedWithinDays: number;
};
export type SearchPlan = { titles: string[]; skills: string[]; filters: PlanFilters };

/** The saved plan of a CV, and what the form can offer. */
export type SearchPlanChoices = {
  plan: SearchPlan | null;
  /** The facts were confirmed again after the plan was saved. */
  outdated: boolean;
  countries: { code: string; name: string; websites: Website[] }[];
  /** US dollars for one job. */
  prices: Partial<Record<Website, number>>;
  titlesAtOnce: number;
  jobsPerWebsite: number;
};

/** What a search for one job title looks for. */
export type SearchChoices = {
  source: "linkedin" | "bdjobs" | "indeed";
  keyword: string;
  maxJobs: number;
  filters: {
    location: string;
    remote: boolean;
    postedWithinDays: number;
    jobType: string;
    jobLevel: string;
    /** Indeed only. */
    distanceMiles?: number;
    visaSponsorship?: boolean;
  };
};

type CvChoices = { source: "cv"; keyword: string; maxJobs: number; filters: SearchPlan };

export type Schedule = (SearchChoices | CvChoices) & {
  id: string;
  cvId: string | null;
  /** For example "09:00", in the user's timezone. */
  time: string;
  enabled: boolean;
  email: boolean;
  nextRunAt: string;
  /** Why the last run could not start. */
  error: string | null;
  searches: Pick<JobSearch, "status" | "error" | "found" | "added" | "leftOut" | "createdAt">[];
};

export type JobCounts = Record<"new" | "qualified" | "open" | "applied" | "interview" | "offer", number>;
