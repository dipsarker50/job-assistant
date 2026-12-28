import { CvWorkspace } from "@/components/cvs/cv-workspace";
import { fetchFromBackend } from "@/lib/server-api";
import type { Cv } from "@/types";

export default async function CvPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cv = await fetchFromBackend<Cv>(`/cvs/${encodeURIComponent(id)}`);
  return <CvWorkspace cv={cv} />;
}
