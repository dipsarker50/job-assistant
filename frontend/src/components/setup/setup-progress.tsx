"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import Link from "@/components/ui/link";
import { Message } from "@/components/ui/message";
import type { SetupStep } from "@/lib/setup";

const problems: Record<SetupStep, { text: string; href: string; action: string }> = {
  search: { text: "Your Apify key is missing, so job searches do not work.", href: "/settings#keys", action: "Add the key" },
  ai: { text: "No AI is set up, so new jobs get no score.", href: "/settings#model", action: "Set up AI" },
  cv: { text: "No CV has confirmed facts, so new jobs get no score.", href: "/cvs", action: "Open CVs" },
};

/** Leads a new user through the setup, and later tells them if a part of it is gone. */
export function SetupProgress({ finished, missing }: { finished: boolean; missing: SetupStep[] }) {
  const path = usePathname();
  const router = useRouter();
  const wasFinished = useRef(finished);
  useEffect(() => {
    // The last step ends on the page of the CV. Go back and say that everything is ready.
    if (finished && !wasFinished.current) router.push("/start");
    wasFinished.current = finished;
  }, [finished, router]);

  if (!finished) {
    if (!path.startsWith("/cvs/")) return null;
    return (
      <div className="mb-5">
        <Message tone="info">
          <strong className="font-[690]">Last step:</strong> let AI read the facts in your CV, check them and choose “These facts
          are correct”. The setup then finishes by itself.
        </Message>
      </div>
    );
  }
  if (path === "/start" || missing.length === 0) return null;
  return (
    <div className="mb-5">
      <Message tone="warn">
        <ul className="grid gap-1">
          {missing.map((step) => (
            <li key={step}>
              {problems[step].text}{" "}
              <Link href={problems[step].href} className="font-bold underline underline-offset-4">
                {problems[step].action}
              </Link>
            </li>
          ))}
        </ul>
      </Message>
    </div>
  );
}
