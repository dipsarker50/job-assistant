import Link from "@/components/ui/link";
import { Icon } from "@/components/ui/icon";

export const backLinkStyle =
  "mb-2 inline-flex min-h-11 items-center gap-2 font-[660] underline-offset-4 hover:underline";

export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className={backLinkStyle}>
      <Icon name="back" />
      {children}
    </Link>
  );
}
