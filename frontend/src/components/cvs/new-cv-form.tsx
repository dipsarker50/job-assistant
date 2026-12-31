"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { Notice } from "@/components/ui/notice";
import { TextArea } from "@/components/ui/text-area";
import { sendToBackend } from "@/lib/api";
import { preparePicture, usedPictures } from "@/lib/pictures";
import { useAction } from "@/lib/use-action";

const MAX_FILE = 5_000_000;
const MAX_PICTURES = 5;

/** The button and its window. */
export function AddCv({ disabled }: { disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button aria-haspopup="dialog" disabled={disabled} onClick={() => setOpen(true)}>
        Add a CV
      </Button>
      <Dialog open={open} title="Add a CV" onClose={() => setOpen(false)}>
        <NewCvForm onCancel={() => setOpen(false)} />
      </Dialog>
    </>
  );
}

function NewCvForm({ onCancel }: { onCancel: () => void }) {
  const router = useRouter();
  const action = useAction();
  const [name, setName] = useState("");
  /** A PDF or Word file. LaTeX files are read into the text instead. */
  const [file, setFile] = useState<File | null>(null);
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState("");
  const [pictures, setPictures] = useState<Record<string, File>>({});
  const isLatex = !file && /\\documentclass|\\begin\{document\}/.test(text);
  const wanted = isLatex ? usedPictures(text).slice(0, MAX_PICTURES) : [];

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    if (!chosen) return setFile(null);
    const latex = /\.tex$/i.test(chosen.name);
    setFile(latex ? null : chosen);
    setText(latex ? await chosen.text() : "");
    setPasting(false);
    setName((current) => current || chosen.name.replace(/\.[^.]+$/, "").slice(0, 100));
  }

  async function addLatex() {
    const ready = await Promise.all(
      wanted.flatMap((used) => (pictures[used] ? [preparePicture(pictures[used], used)] : [])),
    );
    const { id } = await sendToBackend<{ id: string }>("POST", "/cvs", { name, source: text });
    if (ready.length > 0) {
      for (const picture of ready) {
        await sendToBackend("PUT", `/cvs/${id}/pictures/${encodeURIComponent(picture.name)}`, picture);
      }
      await sendToBackend("POST", `/cvs/${id}/rebuild`);
    }
    router.push(`/cvs/${id}`);
  }

  async function addOther() {
    if (file && file.size > MAX_FILE) throw new Error("This file is too large (5 MB at most)");
    const { id } = file
      ? await sendToBackend<{ id: string }>("POST", `/cvs/import?name=${encodeURIComponent(file.name)}`, file)
      : await sendToBackend<{ id: string }>("POST", "/cvs/text", { name, text });
    if (file && name.trim()) await sendToBackend("PUT", `/cvs/${id}`, { name });
    router.push(`/cvs/${id}?tab=facts&read=1`);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void action.run(async () => {
      if (!file && !text.trim()) throw new Error("Choose a file or paste your CV");
      await (isLatex ? addLatex() : addOther());
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <Field
        label="Your CV"
        hint="PDF, Word (.docx) or LaTeX (.tex)"
        type="file"
        accept=".pdf,.docx,.tex"
        onChange={readFile}
      />
      {pasting ? (
        <TextArea
          label="Text or LaTeX code of your CV"
          className="h-48 text-small"
          spellCheck={false}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setFile(null);
          }}
        />
      ) : (
        <Button type="button" variant="text" className="-my-2 -ml-3 justify-self-start" onClick={() => setPasting(true)}>
          Paste text instead
        </Button>
      )}
      <Field
        label="Name"
        value={name}
        maxLength={100}
        placeholder="Web developer CV"
        required
        onChange={(event) => setName(event.target.value)}
      />
      {(file || (text.trim() && !isLatex)) && (
        <Message tone="info">
          We read the text and put it in one of our 3 designs. Then you check it. The text is sent to the AI provider you
          chose in Settings, without your email, phone number and links.
        </Message>
      )}
      {isLatex && <Message tone="info">Your own design stays as it is.</Message>}
      {wanted.map((used) => (
        <Field
          key={used}
          label={`Picture: ${used}`}
          hint="Your CV uses this picture. JPG or PNG."
          type="file"
          accept="image/*"
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            setPictures(({ [used]: _, ...others }) => (chosen ? { ...others, [used]: chosen } : others));
          }}
        />
      ))}
      <Notice error={action.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" action={action} busy={isLatex ? "Compiling…" : "Reading…"}>
          Add CV
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
