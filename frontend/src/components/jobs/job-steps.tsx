import { Icon } from "@/components/ui/icon";
import type { Step } from "@/lib/next-step";

const circles = {
  done: "bg-accent-fill text-white",
  todo: "bg-pop",
  none: "ring-[2.5px] ring-field ring-inset",
};
const spoken = { done: "done", todo: "now", none: "later" };

/** Where a job is on its way from found to applied. */
export function JobSteps({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid grid-cols-[1fr_1fr_1.35fr_1.1fr] py-1 wide:grid-cols-4">
      {steps.map(({ name, note, tone }, index) => (
        <li
          key={index}
          aria-current={tone === "todo" ? "step" : undefined}
          className={`relative min-w-0 pt-9 text-small font-[680] max-wide:whitespace-nowrap max-[22rem]:text-tiny wide:pt-10 wide:text-body ${tone === "none" ? "text-muted" : ""}`}
        >
          <span className={`absolute top-0 left-0 grid size-7.5 place-items-center rounded-full ${circles[tone]}`}>
            {tone === "done" && <Icon name="check" size={18} />}
            {tone === "todo" && <span className="size-2.5 rounded-full bg-on-pop" />}
          </span>
          {index < steps.length - 1 && (
            <span
              aria-hidden="true"
              className={`absolute top-[13.5px] right-0 left-[31px] h-[3px] ${tone === "done" ? "bg-accent" : "bg-track"}`}
            />
          )}
          {name}
          <span className="sr-only">, {spoken[tone]}</span>
          {note && <span className="block pr-3 text-small font-[470] break-words text-muted max-wide:hidden">{note}</span>}
        </li>
      ))}
    </ol>
  );
}
