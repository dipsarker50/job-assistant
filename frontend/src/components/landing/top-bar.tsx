import { Logo } from "@/components/layout/logo";
import Link from "@/components/ui/link";

export function TopBar({ hasContact }: { hasContact: boolean }) {
  return (
    <header className="top" data-ink="light">
      <a href="#start">
        <Logo />
      </a>
      <nav aria-label="Main">
        <a className="extra" href="#app">
          The app
        </a>
        <a className="extra" href="#questions">
          Questions
        </a>
        {hasContact && (
          <a className="extra" href="#contact">
            Contact
          </a>
        )}
        <Link href="/login">Log in</Link>
      </nav>
    </header>
  );
}
