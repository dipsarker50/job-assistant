/** Shows the result of an action and announces it to screen readers. */
export function Notice({ error, success }: { error?: string | null; success?: string | null }) {
  if (error) {
    return (
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
    );
  }
  if (success) {
    return (
      <p role="status" className="text-sm text-brand">
        {success}
      </p>
    );
  }
  return null;
}
