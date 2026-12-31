import { PageMotion } from "@/components/layout/page-motion";
import { AiModel } from "@/components/settings/ai-model";
import { ApiKeys } from "@/components/settings/api-keys";
import { ChangePassword } from "@/components/settings/change-password";
import { DeleteAccount } from "@/components/settings/delete-account";
import { Preferences } from "@/components/settings/preferences";
import { TwoFactor } from "@/components/settings/two-factor";
import { Section } from "@/components/ui/section";
import { fetchFromBackend, requireUser } from "@/lib/server-api";
import type { Credential, Settings } from "@/types";

export default async function SettingsPage() {
  const [user, credentials, settings] = await Promise.all([
    requireUser(),
    fetchFromBackend<Credential[]>("/credentials"),
    fetchFromBackend<Settings>("/settings"),
  ]);

  return (
    <PageMotion>
      <h1 className="mb-6 title">Settings</h1>
      <Section
        title="API keys"
        description="Used only for your searches and CVs. Saved keys are encrypted and never shown again."
      >
        <ApiKeys credentials={credentials} />
      </Section>
      <Section title="AI model" description="Reads your CV, scores jobs and tailors text.">
        <AiModel credentials={credentials} settings={settings} />
      </Section>
      <Section title="Backup AI" description="Optional. Used when your main AI fails or reaches its limit.">
        <AiModel credentials={credentials} settings={settings} backup />
      </Section>
      <Section title="Preferences" description="Used for daily searches and job scores.">
        <Preferences settings={settings} />
      </Section>
      <Section title="Two-step login" description="Asks for a code from your phone at log in.">
        <TwoFactor enabled={user.twoFactorEnabled} />
      </Section>
      <Section title="Password" description="Changing it logs out your other devices.">
        <ChangePassword />
      </Section>
      <Section title="Delete account" description="Removes your account, keys and settings.">
        <DeleteAccount />
      </Section>
    </PageMotion>
  );
}
