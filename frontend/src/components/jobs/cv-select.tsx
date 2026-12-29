import { Select } from "@/components/ui/select";
import type { CvSummary } from "@/types";

/** Hidden when there is only one CV to choose. */
export function CvSelect({ cvs, defaultValue }: { cvs: CvSummary[]; defaultValue?: string }) {
  if (cvs.length === 1) return <input type="hidden" name="cvId" value={cvs[0]!.id} />;
  return (
    <Select label="Score against" name="cvId" defaultValue={defaultValue}>
      {cvs.map((cv) => (
        <option key={cv.id} value={cv.id}>
          {cv.name}
        </option>
      ))}
    </Select>
  );
}
