"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";

import { ApiClientError } from "@hwp/api-client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api";
import { useActiveOrganizationId } from "@/lib/organization";

const WEEK_DAYS = [
  { value: 0, label: "Sunday" },
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
];

/**
 * Operational configuration of the active organization (ADR-0007) —
 * timezone, currency, week start and shift approval behavior. Later
 * sprints (scheduling, notifications, payroll) read these settings.
 */
export function OrganizationSettingsForm() {
  const queryClient = useQueryClient();
  const organizationId = useActiveOrganizationId();
  const [timezone, setTimezone] = useState("UTC");
  const [currency, setCurrency] = useState("USD");
  const [weekStart, setWeekStart] = useState(1);
  const [shiftApprovalRequired, setShiftApprovalRequired] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const settings = useQuery({
    queryKey: ["organization-settings", organizationId],
    queryFn: () =>
      apiClient.organizations.getSettings(organizationId as string),
    enabled: organizationId !== null,
  });

  useEffect(() => {
    if (settings.data) {
      setTimezone(settings.data.timezone);
      setCurrency(settings.data.currency);
      setWeekStart(settings.data.weekStart);
      setShiftApprovalRequired(settings.data.shiftApprovalRequired);
    }
  }, [settings.data]);

  const update = useMutation({
    mutationFn: () =>
      apiClient.organizations.updateSettings(organizationId as string, {
        timezone,
        currency,
        weekStart,
        shiftApprovalRequired,
      }),
    onSuccess: async () => {
      setFeedback("Settings saved.");
      setFormError(null);
      await queryClient.invalidateQueries({
        queryKey: ["organization-settings", organizationId],
      });
    },
    onError: (error) => {
      setFeedback(null);
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Could not save the settings.",
      );
    },
  });

  if (organizationId === null) {
    return (
      <p className="text-sm text-muted-foreground">
        Select or found an organization to configure its settings.
      </p>
    );
  }

  if (settings.isPending) {
    return <p className="text-sm text-muted-foreground">Loading settings…</p>;
  }

  if (settings.isError || !settings.data) {
    return (
      <p className="text-sm text-destructive">
        Could not load settings. You may not have permission to view them.
      </p>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFeedback(null);
    setFormError(null);
    update.mutate();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Organization settings</CardTitle>
        <CardDescription>
          Operational defaults for scheduling, notifications and payroll in this
          organization.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="settings-timezone">Timezone (IANA)</Label>
              <Input
                id="settings-timezone"
                required
                value={timezone}
                onChange={(event) => setTimezone(event.target.value)}
                placeholder="Europe/Berlin"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="settings-currency">Currency (ISO-4217)</Label>
              <Input
                id="settings-currency"
                required
                minLength={3}
                maxLength={3}
                pattern="[A-Z]{3}"
                title="Three-letter ISO-4217 code, e.g. USD"
                value={currency}
                onChange={(event) =>
                  setCurrency(event.target.value.toUpperCase())
                }
                placeholder="USD"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="settings-week-start">Week starts on</Label>
              <select
                id="settings-week-start"
                className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                value={weekStart}
                onChange={(event) => setWeekStart(Number(event.target.value))}
              >
                {WEEK_DAYS.map((day) => (
                  <option key={day.value} value={day.value}>
                    {day.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end pb-1.5">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={shiftApprovalRequired}
                  onChange={(event) =>
                    setShiftApprovalRequired(event.target.checked)
                  }
                />
                Shifts require approval before publishing
              </label>
            </div>
          </div>
          {feedback && (
            <p className="text-sm text-muted-foreground">{feedback}</p>
          )}
          {formError && <p className="text-sm text-destructive">{formError}</p>}
          <Button type="submit" disabled={update.isPending}>
            {update.isPending ? "Saving…" : "Save settings"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
