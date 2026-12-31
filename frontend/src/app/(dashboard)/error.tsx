"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { Button } from "@/components/ui/button";

/** Shown in place of a page that could not be loaded. The menu stays. */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  return (
    <section role="alert" className="panel px-5 py-6 wide:px-8 wide:py-8">
      <h1 className="title">This page did not load</h1>
      <p className="mt-2 mb-5 text-muted">Your data is safe. Please try again in a moment.</p>
      <Button
        onClick={() =>
          startTransition(() => {
            router.refresh();
            reset();
          })
        }
      >
        Try again
      </Button>
    </section>
  );
}
