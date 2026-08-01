import { Auth0Client } from "@auth0/nextjs-auth0/server";

/**
 * Auth0 server client (ADR-0005).
 *
 * Authentication is fully delegated: Universal Login, PKCE, the
 * authorization-code exchange, encrypted session cookies (AUTH0_SECRET)
 * and rolling token refresh are all owned by the SDK. The
 * authorization request carries the API audience so Auth0 issues an
 * RS256 access token that the API verifies against the tenant JWKS.
 */
export const auth0 = new Auth0Client({
  authorizationParameters: {
    scope: process.env.AUTH0_SCOPE ?? "openid profile email",
    ...(process.env.AUTH0_AUDIENCE
      ? { audience: process.env.AUTH0_AUDIENCE }
      : {}),
  },
});
