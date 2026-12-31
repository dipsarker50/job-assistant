import type { ContactLink } from "@/lib/contact";

export function Contact({ links }: { links: ContactLink[] }) {
  return (
    <section id="contact">
      <div className="in split">
        <div>
          <h2>Connect with us</h2>
          <p className="lead">Do you have a question or an idea? Write to us.</p>
        </div>
        <ul className="contacts">
          {links.map((link) => (
            <li key={link.name}>
              <a href={link.href} rel="noreferrer">
                <span>{link.name}</span>
                <span className="address">{link.text}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
