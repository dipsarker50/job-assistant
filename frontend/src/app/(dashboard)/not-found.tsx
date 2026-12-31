import Link from "@/components/ui/link";
import { buttonStyle } from "@/components/ui/button-style";

export default function NotFound() {
  return (
    <section className="panel px-5 py-6 wide:px-8 wide:py-8">
      <h1 className="title">Not found</h1>
      <p className="mt-2 mb-5 text-muted">This page does not exist, or it was deleted.</p>
      <Link href="/" className={buttonStyle()}>
        Go home
      </Link>
    </section>
  );
}
