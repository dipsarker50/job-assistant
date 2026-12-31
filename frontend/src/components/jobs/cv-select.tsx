import { Select } from "@/components/ui/select";
import type { CvSummary } from "@/types";

type Props = {
  cvs: CvSummary[];
  defaultValue?: string;
  label?: string;
  value?: string;
  onChange?: (id: string) => void;
};

/** Hidden when there is only one CV to choose. */
export function CvSelect({ cvs, defaultValue, label = "Score against", value, onChange }: Props) {
  if (cvs.length === 1) return <input type="hidden" name="cvId" value={cvs[0]!.id} />;
  return (
    <Select
      label={label}
      name="cvId"
      defaultValue={defaultValue}
      value={value}
      onChange={onChange && ((event) => onChange(event.target.value))}
    >
      {cvs.map((cv) => (
        <option key={cv.id} value={cv.id}>
          {cv.name}
        </option>
      ))}
    </Select>
  );
}
