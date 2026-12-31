import { buttonStyle } from "@/components/ui/button-style";
import { providers } from "@/lib/providers";
import type { Provider } from "@/types";

/** How to get a key, with a link to the right page. */
export function KeySteps({ provider }: { provider: Provider }) {
  const { name, keyPage, steps } = providers[provider];
  return (
    <div className="grid justify-items-start gap-4">
      <ol className="grid list-decimal gap-2 pl-6 marker:font-[690]">
        {steps.map((step) => (
          <li key={step} className="pl-1 break-words">
            {step}
          </li>
        ))}
      </ol>
      <a href={keyPage} target="_blank" rel="noreferrer" className={buttonStyle("outline", "max-w-full whitespace-normal! py-2 text-center")}>
        Open the {name} key page
        <span className="sr-only"> in a new tab</span>
      </a>
    </div>
  );
}
