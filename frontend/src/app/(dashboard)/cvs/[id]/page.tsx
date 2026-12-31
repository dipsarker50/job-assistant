import { CvWorkspace } from "@/components/cvs/cv-workspace";
import { PageMotion } from "@/components/layout/page-motion";
import { fetchFromBackend } from "@/lib/server-api";
import type { Cv } from "@/types";

export default async function CvPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cv = await fetchFromBackend<Cv>(`/cvs/${encodeURIComponent(id)}`);
  return (
    <PageMotion>
      <CvWorkspace cv={cv} />
    </PageMotion>
  );
}
