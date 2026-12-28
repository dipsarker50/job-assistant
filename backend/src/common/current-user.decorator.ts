import { createParamDecorator, type ExecutionContext, UnauthorizedException } from "@nestjs/common";
import type { SignedInRequest } from "../modules/auth/session.guard.js";

/** The signed-in user's id, taken from the session and never from the request body. */
export const CurrentUserId = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const { userId } = context.switchToHttp().getRequest<SignedInRequest>();
  if (!userId) throw new UnauthorizedException();
  return userId;
});
