import { Message } from "@/components/ui/message";

/** Shows the result of an action and announces it to screen readers. */
export function Notice({ error, success }: { error?: string | null; success?: string | null }) {
  if (error) {
    return (
      <Message tone="bad" role="alert">
        {error}
      </Message>
    );
  }
  return success ? <Message role="status">{success}</Message> : null;
}
