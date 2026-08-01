import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AppNav } from "@/components/auth/app-nav";
import { auth0 } from "@/lib/auth0";

/**
 * Authenticated area: every route under (authenticated) requires an
 * active Auth0 session (defense in depth with the middleware boundary)
 * and gets the role-aware app navigation.
 */
export default async function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth0.getSession();
  if (!session) {
    redirect("/auth/login");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppNav />
      <main className="flex-1">{children}</main>
    </div>
  );
}
