"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { Notice } from "@/components/ui/notice";
import { TextArea } from "@/components/ui/text-area";
import { showToast } from "@/components/ui/toast";
import { sendToBackend } from "@/lib/api";
import { photoLabel, uploadPhoto } from "@/lib/photos";
import { useAction } from "@/lib/use-action";

const MAX_FILE = 5_000_000;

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
  /** The photos that the LaTeX code asks for, and the files chosen for them. */
  const [wanted, setWanted] = useState<{ path: string }[]>([]);
  const [photos, setPhotos] = useState<Record<number, File>>({});
  const isLatex = !file && /\\documentclass|\\begin\{document\}/.test(text);

  useEffect(() => {
    setPhotos({});
    if (!isLatex) return setWanted([]);
    let current = true;
    const timer = setTimeout(() => {
      // Without an answer, the photo can still be added on the page of the CV.
      sendToBackend<{ path: string }[]>("POST", "/cvs/photos", { source: text }).then(
        (found) => current && setWanted(found),
        () => current && setWanted([]),
      );
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [isLatex, text]);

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
    const { id } = await sendToBackend<{ id: string }>("POST", "/cvs", { name, source: text });
    try {
      for (const [index, photo] of Object.entries(photos)) await uploadPhoto(id, Number(index), photo);
    } catch (problem) {
      // The CV is saved, so do not let the user add it twice.
      showToast(problem instanceof Error ? problem.message : "The photo could not be added.");
    }
    router.push(`/cvs/${id}`);
  }

  async function addOther() {
    if (file && file.size > MAX_FILE) throw new Error("This file is too large (5 MB at most)");
    const { id } = file
      ? await sendToBackend<{ id: string }>("POST", `/cvs/import?name=${encodeURIComponent(file.name)}`, file)
      : await sendToBackend<{ id: string }>("POST", "/cvs/text", { name, text });
    if (file && name.trim()) await sendToBackend("PUT", `/cvs/${id}`, { name });
    router.push(`/cvs/${id}?read=1`);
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
          AI reads the facts in it to score jobs and write cover letters. Your file is never changed: you apply with your own
          CV. The text is sent to the AI provider you chose in Settings, without your email, phone number and links.
        </Message>
      )}
      {isLatex && <Message tone="info">AI can adapt this CV to a job. Your own design stays as it is.</Message>}
      {wanted.map(({ path }, index) => (
        <Field
          key={index}
          label={photoLabel(index, wanted.length)}
          hint={`Your code uses a photo here${path ? ` (${path})` : ""}. Choose a JPG or PNG and we set the path for you.`}
          type="file"
          accept="image/*"
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            setPhotos(({ [index]: _, ...others }) => (chosen ? { ...others, [index]: chosen } : others));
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
