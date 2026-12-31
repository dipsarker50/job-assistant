import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { twoFactor } from "better-auth/plugins";
import type { Env } from "../../config/env.js";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type { MailService } from "../mail/mail.service.js";

const MINUTE = 60;

export function createAuth(env: Env, prisma: PrismaClient, mail: MailService) {
  return betterAuth({
    appName: "Job Assistant",
    baseURL: env.APP_ORIGIN,
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.APP_ORIGIN],
    database: prismaAdapter(prisma, { provider: "postgresql" }),

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 12,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        mail.send(
          user.email,
          "Reset your password",
          `Use this link to choose a new password:\n\n${url}\n\nIf you did not ask for this, ignore this email.`,
        );
      },
    },

    emailVerification: {
      sendOnSignUp: true,
      sendVerificationEmail: async ({ user, url }) => {
        mail.send(
          user.email,
          "Confirm your email",
          `Welcome to Job Assistant. Confirm your email to start:\n\n${url}\n\nIf you did not sign up, ignore this email.`,
        );
      },
    },

    user: { deleteUser: { enabled: true } },

    plugins: [twoFactor({ issuer: "Job Assistant" })],

    // Stored in the database so limits survive restarts.
    rateLimit: {
      enabled: true,
      storage: "database",
      window: MINUTE,
      max: 100,
      customRules: {
        // Every page load asks this. The counter only restarts after a full
        // minute without requests, so normal use would reach the limit.
        "/get-session": false,
        "/sign-in/email": { window: 5 * MINUTE, max: 10 },
        "/sign-up/email": { window: 10 * MINUTE, max: 10 },
        "/request-password-reset": { window: 15 * MINUTE, max: 5 },
        "/send-verification-email": { window: 15 * MINUTE, max: 5 },
      },
    },

    // Caddy overwrites this header, so visitors cannot fake their address.
    advanced: { ipAddress: { ipAddressHeaders: ["x-forwarded-for"] } },

    databaseHooks: {
      session: {
        create: {
          after: async (session) => {
            // createMany does not read the row back; this role may only insert.
            await prisma.auditLog.createMany({
              data: [{ userId: session.userId, action: "auth.sign_in" }],
            });
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
export const AUTH = Symbol("AUTH");
