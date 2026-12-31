"use client";

import Link from "@/components/ui/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { backLinkStyle } from "@/components/ui/back-link";
import { readList } from "@/lib/back-to-jobs";

/** Goes back to the list with the same filters and scroll position. */
export function AllJobsLink() {
  const router = useRouter();
  const path = usePathname();
  const [href, setHref] = useState("/jobs");
  const isPrevious = useRef(false);
  useEffect(() => {
    const from = readList(path);
    isPrevious.current = from.isPrevious;
    setHref(from.list);
  }, [path]);
  return (
    <Link
      href={href}
      className={backLinkStyle}
      onNavigate={(event) => {
        if (!isPrevious.current) return;
        event.preventDefault();
        router.back();
      }}
    >
      <Icon name="back" />
      All jobs
    </Link>
  );
}
