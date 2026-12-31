import { CvWorkspace } from "@/components/cvs/cv-workspace";
import { PageMotion } from "@/components/layout/page-motion";
import { fetchFromBackend } from "@/lib/server-api";
import type { Cv, Settings } from "@/types";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; read?: string }> };

export default async function CvPage({ params, searchParams }: Props) {
  const [{ id }, { tab, read }] = await Promise.all([params, searchParams]);
  const [cv, settings] = await Promise.all([
    fetchFromBackend<Cv>(`/cvs/${encodeURIComponent(id)}`),
    fetchFromBackend<Settings>("/settings"),
  ]);
  return (
    <PageMotion>
      <CvWorkspace cv={cv} firstTab={tab} readNow={read === "1"} timezone={settings.timezone} />
    </PageMotion>
  );
}
