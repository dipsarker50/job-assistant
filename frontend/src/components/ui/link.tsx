import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * A link that loads its page only when it is clicked. Next.js loads every visible link in advance, and a list of
 * jobs would then use up the backend's limit of requests per minute. Only the main menu loads in advance.
 */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
