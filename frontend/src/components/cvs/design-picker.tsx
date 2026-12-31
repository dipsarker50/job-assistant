"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { PictureRow } from "@/components/cvs/picture-row";
import { buttonStyle } from "@/components/ui/button-style";
import { Choice } from "@/components/ui/choice";
import { Notice } from "@/components/ui/notice";
import { Rows } from "@/components/ui/rows";
import { sendToBackend } from "@/lib/api";
import { PHOTO, picturesOf } from "@/lib/pictures";
import { useAction } from "@/lib/use-action";
import type { Cv } from "@/types";

const designs = [
  { id: "classic", name: "Classic", note: "Serif letters and thin lines" },
  { id: "modern", name: "Modern", note: "Blue headings, round photo" },
  { id: "compact", name: "Compact", note: "Fits more on one page" },
] as const;

/** For CVs that came as a PDF, Word file or text. */
export function DesignPicker({ cv }: { cv: Cv }) {
  const router = useRouter();
  const action = useAction();
  const photo = picturesOf(cv).find((file) => file.name === PHOTO);
  const original = cv.files.find((file) => file.kind === "original");

  const save = (changes: { design?: string; showPhoto?: boolean }) =>
    action.run(async () => {
      await sendToBackend("PUT", `/cvs/${cv.id}/design`, { design: cv.design, showPhoto: cv.showPhoto, ...changes });
      router.refresh();
    });

  return (
    <div className="grid gap-6">
      <fieldset disabled={action.pending} aria-busy={action.pending}>
        <legend className="heading mb-3">Choose a design</legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {designs.map(({ id, name, note }) => (
            <label
              key={id}
              className="grid cursor-pointer content-start gap-2 rounded-[1.125rem] p-2.5 ring-2 ring-line ring-inset has-checked:ring-3 has-checked:ring-accent has-focus-visible:outline-3 has-focus-visible:outline-accent max-sm:grid-cols-[6rem_1fr] max-sm:items-center"
            >
              {/* The paper is white in dark mode too. */}
              <Image
                src={`/designs/${id}.png`}
                alt=""
                width={480}
                height={679}
                unoptimized
                className="w-full rounded-[0.625rem] ring-1 ring-line"
              />
              <span className="px-1">
                <span className="flex items-center gap-2.5 font-[670]">
                  <input type="radio" name="design" checked={cv.design === id} onChange={() => save({ design: id })} />
                  {name}
                </span>
                <span className="block text-small text-muted">{note}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Notice error={action.error} />
      <section>
        <Rows label="Photo">
          <PictureRow
            cvId={cv.id}
            title="Your photo"
            used={PHOTO}
            saved={photo?.name}
            note="Optional. Employers in the UK usually do not want one."
          />
        </Rows>
        {photo && (
          <Choice
            type="checkbox"
            checked={cv.showPhoto}
            disabled={action.pending}
            onChange={(event) => save({ showPhoto: event.target.checked })}
          >
            Show my photo on this CV
          </Choice>
        )}
      </section>
      {original && (
        <div>
          <a href={`/api/cvs/${cv.id}/original`} download className={buttonStyle("outline", "max-w-full")}>
            Download my original file
          </a>
          <p className="mt-2 text-small break-words text-muted">{original.name}, as you uploaded it.</p>
        </div>
      )}
    </div>
  );
}
