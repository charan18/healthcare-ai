import { SetMetadata } from "@nestjs/common";

/** Marks a route as unauthenticated (global JwtAuthGuard bypass). */
export const IS_PUBLIC_KEY = "isPublic";
export const Public = (): ReturnType<typeof SetMetadata> =>
  SetMetadata(IS_PUBLIC_KEY, true);
