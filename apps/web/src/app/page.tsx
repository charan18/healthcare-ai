import Link from "next/link";
import { Activity, CalendarClock, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";

const pillars = [
  {
    icon: CalendarClock,
    title: "Shift marketplace",
    description:
      "Hospitals publish open shifts; verified professionals accept them in minutes.",
  },
  {
    icon: ShieldCheck,
    title: "Compliance-first",
    description:
      "Credential and compliance management designed for regulated healthcare environments.",
  },
  {
    icon: Activity,
    title: "Built to operate",
    description:
      "Attendance, rota, payroll export and analytics on one workforce operating system.",
  },
];

export default function HomePage() {
  return (
    <div className="container py-16">
      <section className="mx-auto max-w-3xl text-center">
        <p className="text-sm font-medium uppercase tracking-widest text-primary">
          Blue Orbit Innovation Labs
        </p>
        <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
          The healthcare workforce operating system
        </h1>
        <p className="mt-6 text-lg text-muted-foreground">
          Publish open shifts. Fill them fast. One platform for hospitals and
          healthcare professionals — starting in India, built for the world.
        </p>
        <div className="mt-8 flex items-center justify-center gap-4">
          <Button asChild size="lg">
            {/* Full navigation: the route is owned by the Auth0 middleware. */}
            <a href="/auth/login">Sign in</a>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/health">View system status</Link>
          </Button>
        </div>
      </section>

      <section className="mx-auto mt-20 grid max-w-5xl gap-6 sm:grid-cols-3">
        {pillars.map((pillar) => (
          <div
            key={pillar.title}
            className="rounded-lg border bg-card p-6 text-card-foreground shadow-sm"
          >
            <pillar.icon className="h-8 w-8 text-primary" aria-hidden />
            <h2 className="mt-4 font-semibold">{pillar.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {pillar.description}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
