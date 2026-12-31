import { PictureRow } from "@/components/cvs/picture-row";
import { Rows } from "@/components/ui/rows";
import { isPicture, picturesOf, usedPictures } from "@/lib/pictures";
import type { Cv } from "@/types";

/** The pictures of a CV written in LaTeX. Nothing is shown when it uses none. */
export function PictureList({ cv }: { cv: Cv }) {
  const saved = picturesOf(cv).map((file) => file.name);
  const used = usedPictures(cv.source);
  const unused = saved.filter((name) => !used.some((item) => isPicture(name, item)));
  if (used.length + unused.length === 0) return null;
  return (
    <section className="mt-7">
      <h2 className="heading mb-4">Pictures</h2>
      <Rows label="Pictures">
        {used.map((name) => (
          <PictureRow
            key={name}
            cvId={cv.id}
            title={name}
            used={name}
            saved={saved.find((item) => isPicture(item, name))}
            missing="Missing"
          />
        ))}
        {unused.map((name) => (
          <PictureRow key={name} cvId={cv.id} title={name} used={name} saved={name} note="Your code does not use it." />
        ))}
      </Rows>
    </section>
  );
}
