import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

const tones = {
  /** Everything is fine. */
  calm: { box: "bg-tint", icon: "check", iconColor: "" },
  info: { box: "bg-tint", icon: "info", iconColor: "" },
  warn: { box: "bg-warn", icon: "info", iconColor: "text-on-warn" },
  bad: { box: "bg-bad-soft text-bad", icon: "info", iconColor: "" },
} as const;

type Props = { tone?: keyof typeof tones; role?: "alert" | "status"; children: ReactNode };

/** A coloured box that says what happened and what to do. */
export function Message({ tone = "calm", role, children }: Props) {
  const { box, icon, iconColor } = tones[tone];
  return (
    <div role={role} className={`settle flex gap-3 rounded-[1.125rem] px-5 py-4 font-[540] ${box}`}>
      <Icon name={icon} size={24} className={iconColor} />
      <div className="min-w-0 flex-1 break-words">{children}</div>
    </div>
  );
}
