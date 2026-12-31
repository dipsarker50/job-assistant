import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/text-area";
import type { Contact } from "@/types";

type Props = { contact: Contact; onChange: (contact: Contact) => void };

/** The top of a CV with one of our designs. */
export function ContactFields({ contact, onChange }: Props) {
  const text = (id: Exclude<keyof Contact, "links">, label: string, extra: { maxLength: number; type?: string; required?: boolean }) => (
    <Field label={label} value={contact[id]} onChange={(event) => onChange({ ...contact, [id]: event.target.value })} {...extra} />
  );
  return (
    <fieldset className="grid gap-4 border-b-[1.5px] border-line pb-6">
      <legend className="mb-3 text-name font-[690]">About you</legend>
      <div className="grid gap-4 wide:grid-cols-2">
        {text("name", "Name", { maxLength: 100, required: true })}
        {text("headline", "Title below your name", { maxLength: 150 })}
        {text("email", "Email", { maxLength: 254, type: "email" })}
        {text("phone", "Phone", { maxLength: 50 })}
      </div>
      {text("place", "City and country", { maxLength: 150 })}
      <TextArea
        label="Links"
        hint="One per line, 6 at most"
        rows={3}
        value={contact.links.join("\n")}
        onChange={(event) => onChange({ ...contact, links: event.target.value.split("\n") })}
      />
      <TextArea
        label="Summary"
        rows={4}
        maxLength={1500}
        value={contact.summary}
        onChange={(event) => onChange({ ...contact, summary: event.target.value })}
      />
    </fieldset>
  );
}
