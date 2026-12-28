import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Not found</h1>
      <p className="mt-2">
        This page does not exist or was removed.{" "}
        <Link href="/" className="text-brand underline">
          Go home
        </Link>
      </p>
    </>
  );
}
