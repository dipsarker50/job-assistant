"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Message } from "@/components/ui/message";

function watch(onChange: () => void) {
  addEventListener("online", onChange);
  addEventListener("offline", onChange);
  return () => {
    removeEventListener("online", onChange);
    removeEventListener("offline", onChange);
  };
}

export function OfflineMessage() {
  const router = useRouter();
  const online = useSyncExternalStore(
    watch,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <div className="mb-5">
      <Message tone="warn" role="status">
        <strong className="font-[690]">No internet.</strong> You may see old information, and changes are not saved.{" "}
        <button type="button" className="press font-bold underline underline-offset-4" onClick={() => router.refresh()}>
          Try again
        </button>
      </Message>
    </div>
  );
}
