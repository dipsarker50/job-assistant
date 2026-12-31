"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { Row } from "@/components/ui/rows";
import { sendToBackend } from "@/lib/api";
import { preparePicture } from "@/lib/pictures";
import { useAction } from "@/lib/use-action";

type Props = {
  cvId: string;
  title: string;
  /** The name the CV uses. */
  used: string;
  /** The saved file, if there is one. */
  saved?: string;
  note?: string;
  /** Shown while no picture is saved. */
  missing?: string;
};

/** Adds, replaces or removes one picture, and makes the PDF again. */
export function PictureRow({ cvId, title, used, saved, note, missing }: Props) {
  const router = useRouter();
  const action = useAction();
  const input = useRef<HTMLInputElement>(null);
  const address = (name: string) => `/cvs/${cvId}/pictures/${encodeURIComponent(name)}`;

  const save = (file: File) =>
    action.run(async () => {
      const picture = await preparePicture(file, used);
      if (saved && saved !== picture.name) await sendToBackend("DELETE", address(saved));
      await sendToBackend("PUT", address(picture.name), picture);
      await sendToBackend("POST", `/cvs/${cvId}/rebuild`);
      router.refresh();
    });
  const remove = () =>
    action.run(async () => {
      await sendToBackend("DELETE", address(saved!));
      await sendToBackend("POST", `/cvs/${cvId}/rebuild`);
      router.refresh();
    });

  return (
    <Row
      title={title}
      note={
        <>
          {note}
          <Notice error={action.error} />
        </>
      }
      label={!saved && missing && <Label tone="pop">{missing}</Label>}
    >
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label={`Choose a file for ${title}`}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Lets the same file be chosen again after a problem.
          event.target.value = "";
          if (file) void save(file);
        }}
      />
      {saved && (
        <Button variant="delete" disabled={action.pending} onClick={remove}>
          Remove<span className="sr-only">: {title}</span>
        </Button>
      )}
      <Button variant="outline" action={action} busy="Saving…" onClick={() => input.current!.click()}>
        {saved ? "Replace" : "Add"}
        <span className="sr-only">: {title}</span>
      </Button>
    </Row>
  );
}
