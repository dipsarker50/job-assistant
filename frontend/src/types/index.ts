export type User = { name: string; email: string; twoFactorEnabled: boolean };

export type Provider = "apify" | "openrouter" | "openai" | "deepinfra";

export type Credential = { provider: Provider; lastFour: string; updatedAt: string };

export type Settings = { timezone: string; qualifyThreshold: number };
