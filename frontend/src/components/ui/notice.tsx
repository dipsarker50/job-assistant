/** Shows the result of an action and announces it to screen readers. */
export function Notice({ error, success }: { error?: string | null; success?: string | null }) {
  if (error) {
    return (
      <p role="alert" className="settle text-sm font-medium text-danger">
        {error}
      </p>
    );
  }
  if (success) {
    return (
      <p role="status" className="settle text-sm font-medium text-good">
        {success}
      </p>
    );
  }
  return null;
}
