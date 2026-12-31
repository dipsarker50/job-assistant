"use client";

import { Icon } from "@/components/ui/icon";
import { authClient } from "@/lib/auth-client";

export function LogoutButton() {
  return (
    <button
      type="button"
      className="choice max-lg:w-11 max-lg:justify-center max-lg:px-0"
      onClick={async () => {
        await authClient.signOut();
        window.location.assign("/login");
      }}
    >
      <Icon name="logout" />
      <span className="max-lg:sr-only">Log out</span>
    </button>
  );
}
