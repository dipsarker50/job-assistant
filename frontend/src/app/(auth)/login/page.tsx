import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getUser } from "@/lib/server-api";

type Props = { searchParams: Promise<{ verified?: string; reset?: string; error?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  if (await getUser()) redirect("/");
  const { verified, reset, error } = await searchParams;
  const linkFailed = error ? "That link has expired or was already used." : null;
  const message = verified
    ? "Email confirmed. You can log in now."
    : reset
      ? "Password changed. Log in with your new password."
      : null;
  return <LoginForm error={linkFailed} message={linkFailed ? null : message} />;
}
