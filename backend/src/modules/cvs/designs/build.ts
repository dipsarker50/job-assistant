import type { Contact, Profile } from "../dto/cv.dto.js";
import { escapeText } from "../latex/wording.js";
import { type Design, STYLES } from "./styles.js";

/** For CVs that came as a PDF, Word file or plain text. Nothing in the text can act as a command. */
export function buildCv(design: Design, contact: Contact, profile: Profile, photo: string | null): string {
  const section = (title: string, content: string) => (content ? `\\section{${title}}\n${content}\n` : "");
  const text = (value: string) => escapeText(value.replace(/\s+/g, " ").trim());
  const list = (items: string[]) =>
    items.length ? `\\begin{itemize}\n${items.map((item) => `  \\item ${text(item)}`).join("\n")}\n\\end{itemize}` : "";
  const jobs = profile.experience.map(({ title, organization, period, facts }) =>
    // An entry without a title starts with the employer.
    [`\\jobentry{${text(title || organization)}}{${title ? text(organization) : ""}}{${text(period)}}`, list(facts)]
      .filter(Boolean)
      .join("\n"),
  );
  const reach = [
    contact.place && text(contact.place),
    contact.phone && text(contact.phone),
    contact.email && link(`mailto:${contact.email}`, contact.email),
    ...contact.links.map((address) => link(address, address.replace(/^https?:\/\/(www\.)?|\/$/g, ""))),
  ].filter(Boolean);

  return `${STYLES[design]}${photo ? photoLine(photo) : ""}\\begin{document}
\\cvhead{${text(contact.name) || "\\strut"}}{${text(contact.headline)}}{${reach.join(" \\quad{} ")}}
${section("Summary", text(contact.summary))}${section("Experience", jobs.join("\n"))}${section("Projects", list(profile.projects))}${section("Education", list(profile.education))}${section("Skills", profile.skills.map(text).join(", "))}${section("Awards, certificates and languages", list(profile.other))}\\end{document}
`;

  function link(address: string, shown: string): string {
    const safe = address.replace(/[^\w.~:/?=&%#+@,-]/g, encodeURIComponent).replace(/[%#&]/g, "\\$&");
    return `\\mbox{\\href{${safe}}{${text(shown)}}}`;
  }
}

const photoLine = (name: string) => `\\def\\cvphoto{${name}}\n`;

/** Takes the photo out for one job. Spaces keep every other part at its place in the text. */
export const withoutPhoto = (source: string) => source.replace(/^\\def\\cvphoto\{[^}\n]*\}$/m, (line) => " ".repeat(line.length));
