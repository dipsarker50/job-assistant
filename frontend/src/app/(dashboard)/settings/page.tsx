import { LogoutButton } from "@/components/layout/logout-button";
import { PageMotion } from "@/components/layout/page-motion";
import { AlertEmail } from "@/components/settings/alert-email";
import { AiModel } from "@/components/settings/ai-model";
import { ApiKeys } from "@/components/settings/api-keys";
import { ChangePassword } from "@/components/settings/change-password";
import { DeleteAccount } from "@/components/settings/delete-account";
import { Preferences } from "@/components/settings/preferences";
import { SettingsMenu } from "@/components/settings/settings-menu";
import { TwoFactor } from "@/components/settings/two-factor";
import { PageHead } from "@/components/ui/page-head";
import { Section } from "@/components/ui/section";
import { fetchFromBackend, requireUser } from "@/lib/server-api";
import { getTheme } from "@/lib/theme";
import type { Credential, Settings } from "@/types";

type Props = { searchParams: Promise<{ alertCode?: string | string[] }> };

export default async function SettingsPage({ searchParams }: Props) {
  const [{ alertCode }, user, credentials, settings, theme] = await Promise.all([
    searchParams,
    requireUser(),
    fetchFromBackend<Credential[]>("/credentials"),
    fetchFromBackend<Settings>("/settings"),
    getTheme(),
  ]);
  const timezones = [...new Set([settings.timezone, "UTC", ...Intl.supportedValuesOf("timeZone")])].toSorted();

  return (
    <PageMotion>
      <PageHead title="Settings" />
      <div className="grid gap-5 wide:grid-cols-[14.375rem_minmax(0,1fr)] wide:gap-6">
        <SettingsMenu />
        <div className="grid min-w-0 gap-5">
          <Section id="keys" title="API keys" description="Searches and AI use your own keys and credit.">
            <ApiKeys credentials={credentials} />
          </Section>
          <Section id="model" title="AI model">
            <AiModel credentials={credentials} settings={settings} />
          </Section>
          <Section id="backup" title="Backup AI">
            <AiModel credentials={credentials} settings={settings} backup />
          </Section>
          <Section id="alerts" title="Job alerts" description="Emails about new jobs from your daily searches.">
            <AlertEmail
              settings={settings}
              loginEmail={user.email}
              code={typeof alertCode === "string" ? alertCode : undefined}
            />
          </Section>
          <Section id="preferences" title="Preferences">
            <Preferences settings={settings} timezones={timezones} theme={theme} />
          </Section>
          <Section id="two-step" title="Two-step login">
            <TwoFactor enabled={user.twoFactorEnabled} />
          </Section>
          <Section id="password" title="Password">
            <ChangePassword />
          </Section>
          <Section id="delete" title="Delete account">
            <DeleteAccount />
          </Section>
          <p className="flex flex-wrap items-center gap-x-3 text-muted">
            <span className="min-w-0 break-words">{user.email}</span>
            <LogoutButton />
          </p>
        </div>
      </div>
    </PageMotion>
  );
}
