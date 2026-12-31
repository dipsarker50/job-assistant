import { Logo } from "@/components/layout/logo";
import Link from "@/components/ui/link";
import type { ContactLink } from "@/lib/contact";

export function Footer({ contact }: { contact: ContactLink[] }) {
  return (
    <footer>
      <div className="in">
        <div className="about">
          <Logo />
          <p>Finds jobs, checks them with your CV, and helps you apply.</p>
        </div>
        <nav aria-label="Footer">
          <div>
            <h2>This page</h2>
            <a href="#found">How it works</a>
            <a href="#app">The app</a>
            <a href="#questions">Questions</a>
          </div>
          <div>
            <h2>Your account</h2>
            <Link href="/signup">Create an account</Link>
            <Link href="/login">Log in</Link>
          </div>
          {contact.length > 0 && (
            <div>
              <h2>Connect with us</h2>
              {contact.map((link) => (
                <a key={link.name} href={link.href} rel="noreferrer">
                  {link.name}
                </a>
              ))}
            </div>
          )}
        </nav>
        <div className="last">
          <span>© {new Date().getFullYear()} Job Assistant</span>
          <a href="#start">Back to top</a>
        </div>
      </div>
    </footer>
  );
}
