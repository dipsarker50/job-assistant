"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { TextArea } from "@/components/ui/text-area";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";

export function NewCvForm() {
  const router = useRouter();
  const action = useAction();
  const [name, setName] = useState("");
  const [source, setSource] = useState("");

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setSource(await file.text());
    setName((current) => current || file.name.replace(/\.tex$/i, ""));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void action.run(async () => {
      const { id } = await sendToBackend<{ id: string }>("POST", "/cvs", { name, source });
      router.push(`/cvs/${id}`);
    });
  }

  return (
    <form onSubmit={submit} className="grid content-start gap-4 rounded-lg border border-line bg-surface p-5">
      <h2 className="font-semibold">Add a CV</h2>
      <Field label="Name" value={name} maxLength={100} placeholder="Web developer CV" required onChange={(event) => setName(event.target.value)} />
      <Field label="LaTeX file (.tex)" type="file" accept=".tex" onChange={readFile} />
      <TextArea
        label="Or paste your LaTeX code"
        className="h-48 font-mono text-xs"
        spellCheck={false}
        value={source}
        required
        onChange={(event) => setSource(event.target.value)}
      />
      <Notice error={action.error} />
      <Button type="submit" disabled={action.pending}>
        {action.pending ? "Compiling…" : "Add CV"}
      </Button>
    </form>
  );
}
