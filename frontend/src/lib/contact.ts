import "server-only";

export type ContactLink = { name: string; text: string; href: string };

const links = [
  { name: "GitHub", value: process.env.CONTACT_GITHUB },
  { name: "LinkedIn", value: process.env.CONTACT_LINKEDIN },
  { name: "Facebook", value: process.env.CONTACT_FACEBOOK },
];

/** The public contact details from .env. Empty or wrong ones are left out. */
export function getContactLinks(): ContactLink[] {
  const found: ContactLink[] = [];
  const email = process.env.CONTACT_EMAIL?.trim();
  if (email && /^[^\s@<>?&]+@[^\s@<>?&]+\.[^\s@<>?&]+$/.test(email)) {
    found.push({ name: "Email", text: email, href: `mailto:${email}` });
  }
  for (const { name, value } of links) {
    const url = value ? URL.parse(value.trim()) : null;
    if (url?.protocol === "https:") {
      found.push({ name, text: `${url.host}${url.pathname}`.replace(/^www\.|\/$/g, ""), href: url.href });
    }
  }
  return found;
}
