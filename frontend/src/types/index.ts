export type User = { name: string; email: string; twoFactorEnabled: boolean };

export type AiProvider = "openrouter" | "openai" | "deepinfra";
export type Provider = "apify" | AiProvider;

export type Credential = { provider: Provider; lastFour: string; updatedAt: string };

export type Settings = {
  timezone: string;
  qualifyThreshold: number;
  aiProvider: AiProvider | null;
  aiModel: string | null;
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
  profileConfirmedAt: string | null;
  updatedAt: string;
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
};
