"use client";

import { type KeyboardEvent, useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";

type TagsProps = { label: string; tags: { id: string; name: string }[]; onRemove: (id: string) => void };

/** Short texts that can be removed one by one. */
export function Tags({ label, tags, onRemove }: TagsProps) {
  if (tags.length === 0) return null;
  return (
    <ul aria-label={label} className="flex flex-wrap gap-2">
      {tags.map(({ id, name }) => (
        <li key={id} className="flex max-w-full items-center rounded-pill bg-soft pl-4 font-[620]">
          <span className="min-w-0 break-words">{name}</span>
          <button
            type="button"
            aria-label={`Remove ${name}`}
            onClick={() => onRemove(id)}
            className="press flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-pill hover:bg-ink/8"
          >
            <Icon name="cross" size={18} />
          </button>
        </li>
      ))}
    </ul>
  );
}

type Props = {
  label: string;
  hint?: string;
  placeholder?: string;
  most: number;
  value: string[];
  onChange: (value: string[]) => void;
};

/** A list of short texts. Enter, a comma or leaving the field adds what was typed. */
export function TagList({ label, hint, placeholder, most, value, onChange }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const full = value.length >= most;

  function add() {
    const known = new Set(value.map((entry) => entry.toLowerCase()));
    const added = text
      .split(",")
      .map((entry) => entry.trim().slice(0, 60))
      .filter((entry) => entry && !known.has(entry.toLowerCase()) && known.add(entry.toLowerCase()));
    if (added.length > 0) onChange([...value, ...added].slice(0, most));
    setText("");
  }

  function onKeyDown(event: KeyboardEvent) {
    // While a Bangla or other keyboard helper is open, Enter only picks a word.
    if ((event.key !== "Enter" && event.key !== ",") || event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && !text.trim()) return;
    event.preventDefault();
    add();
  }

  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <label htmlFor={id} className="font-[620]">
        {label}
      </label>
      <Tags
        label={label}
        tags={value.map((name) => ({ id: name, name }))}
        onRemove={(name) => {
          onChange(value.filter((entry) => entry !== name));
          input.current?.focus();
        }}
      />
      <input
        ref={input}
        id={id}
        className="control"
        value={text}
        maxLength={200}
        disabled={full}
        placeholder={full ? `${most} is the most` : placeholder}
        aria-describedby={hint && `${id}-hint`}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={add}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-small text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
