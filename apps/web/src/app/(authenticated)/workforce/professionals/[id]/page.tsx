import type { Metadata } from "next";
import Link from "next/link";

import { ProfessionalProfile } from "@/components/workforce/professional-profile";

export const metadata: Metadata = {
  title: "Professional Profile",
};

interface Props {
  params: Promise<{ id: string }>;
}

export default async function ProfessionalProfilePage({ params }: Props) {
  const { id } = await params;

  return (
    <div className="container py-10">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/workforce"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Workforce
          </Link>
          <span className="text-muted-foreground">/</span>
          <Link
            href="/workforce/professionals"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Professionals
          </Link>
          <span className="text-muted-foreground">/</span>
          <span className="text-sm font-medium">Profile</span>
        </div>
        <div className="mt-8">
          <ProfessionalProfile professionalId={id} />
        </div>
      </div>
    </div>
  );
}
