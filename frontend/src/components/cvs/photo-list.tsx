"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { Row, Rows } from "@/components/ui/rows";
import { showToast } from "@/components/ui/toast";
import { photoLabel, uploadPhoto } from "@/lib/photos";
import { useAction } from "@/lib/use-action";
import type { Cv } from "@/types";

/** One upload button for each photo in the code. Nothing is shown when it has none. */
export function PhotoList({ cv, blocked }: { cv: Cv; /** The code has changes that are not saved. */ blocked: boolean }) {
  if (cv.photos.length === 0) return null;
  return (
    <section className="mb-3">
      <h2 className="heading mb-1">{cv.photos.length > 1 ? "Photos" : "Photo"}</h2>
      <p className="mb-4 text-muted">{blocked ? "Save your code first. Then you can upload." : "Upload it here. We put the right path into your code."}</p>
      <Rows label="Photos">
        {cv.photos.map(({ path, saved }, index) => (
          <PhotoRow key={index} cvId={cv.id} index={index} total={cv.photos.length} path={path} saved={saved} blocked={blocked} />
        ))}
      </Rows>
    </section>
  );
}

type Props = { cvId: string; index: number; total: number; path: string; saved: boolean; blocked: boolean };

function PhotoRow({ cvId, index, total, path, saved, blocked }: Props) {
  const router = useRouter();
  const action = useAction();
  const input = useRef<HTMLInputElement>(null);
  const name = photoLabel(index, total);

  const save = (file: File) =>
    action.run(async () => {
      await uploadPhoto(cvId, index, file);
      showToast("Photo added. The path in your code is set.");
      router.refresh();
    });

  return (
    <Row
      title={name}
      note={
        <>
          <span className="break-all">Path in your code: {path || "empty"}</span>
          <Notice error={action.error} />
        </>
      }
      label={!saved && <Label tone="pop">Not uploaded</Label>}
    >
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label={`Choose a file for ${name}`}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Lets the same file be chosen again after a problem.
          event.target.value = "";
          if (file) void save(file);
        }}
      />
      <Button
        variant={saved ? "outline" : "main"}
        action={action}
        busy="Saving…"
        disabled={blocked}
        onClick={() => input.current!.click()}
      >
        {saved ? "Replace photo" : "Upload photo"}
        {total > 1 && <span className="sr-only">: {name}</span>}
      </Button>
    </Row>
  );
}
