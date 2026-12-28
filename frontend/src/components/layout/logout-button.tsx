"use client";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function LogoutButton() {
  return (
    <Button
      variant="secondary"
      onClick={async () => {
        await authClient.signOut();
        window.location.assign("/login");
      }}
    >
      Log out
    </Button>
  );
}
