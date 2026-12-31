import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1 className="title">Not found</h1>
      <p className="mt-2">
        This page does not exist or was removed.{" "}
        <Link href="/" className="link">
          Go home
        </Link>
      </p>
    </>
  );
}
