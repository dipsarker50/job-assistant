import type { Provider } from "@/types";

type ProviderInfo = {
  name: string;
  /** The page where people make a key. */
  keyPage: string;
  steps: string[];
};

const usual = (name: string) => [
  `Open the key page and log in to ${name}. Create an account if you have none.`,
  "Create a new key and copy it.",
  "Paste it here.",
];

/** Who gives out keys, and how to get one. Checked on their own pages in December 2026. */
export const providers: Record<Provider, ProviderInfo> = {
  apify: {
    name: "Apify",
    keyPage: "https://console.apify.com/settings/integrations",
    steps: [
      "Open the key page and create a free Apify account, or log in.",
      "In Apify, go to Settings, then API & Integrations. Under “Personal API tokens”, choose “Create a new token”.",
      "Give it a name, for example Job Assistant. Apify stops the key after 90 days unless you choose another time under “Expiration”. Do not limit its permissions.",
      "Choose “Create” and copy the token at once, because Apify shows it only once.",
      "Paste it here.",
    ],
  },
  openrouter: {
    name: "OpenRouter",
    keyPage: "https://openrouter.ai/settings/keys",
    steps: [
      "Open the key page and create a free OpenRouter account, or log in.",
      "Create a new API key. Any name is fine.",
      "Copy the key. It starts with sk-or-.",
      "Paste it here.",
    ],
  },
  claude: {
    name: "Claude",
    keyPage: "https://platform.claude.com/settings/keys",
    steps: [
      "Open the key page and create a Claude Console account, or log in. This is not the same as a claude.ai subscription.",
      "Add credit under Billing. Without credit, the key does not work.",
      "Create a new API key and copy it.",
      "Paste it here.",
    ],
  },
  openai: { name: "OpenAI", keyPage: "https://platform.openai.com/api-keys", steps: usual("OpenAI") },
  deepinfra: { name: "DeepInfra", keyPage: "https://deepinfra.com/dash/api_keys", steps: usual("DeepInfra") },
  gemini: { name: "Google Gemini", keyPage: "https://aistudio.google.com/apikey", steps: usual("Google AI Studio") },
  tokenharbor: { name: "TokenHarbor", keyPage: "https://tokenharbor.ai/dashboard/keys", steps: usual("TokenHarbor") },
};
