"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import type { AvailabilityStatus } from "@hwp/types";
import { AVAILABILITY_STATUSES } from "@hwp/types";
import { ApiClientError } from "@hwp/api-client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api";
import { useActiveOrganizationId } from "@/lib/organization";

const WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 7, label: "Sun" },
];

interface Props {
  professionalId: string;
  canManage: boolean;
}

export function AvailabilitySection({ professionalId, canManage }: Props) {
  const queryClient = useQueryClient();
  const organizationId = useActiveOrganizationId();

  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<AvailabilityStatus>("AVAILABLE");
  const [preferredShift, setPreferredShift] = useState("");
  const [preferredDays, setPreferredDays] = useState<number[]>([]);
  const [maximumWeeklyHours, setMaximumWeeklyHours] = useState("");
  const [minimumNoticeHours, setMinimumNoticeHours] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const availability = useQuery({
    queryKey: ["professionals", organizationId, professionalId, "availability"],
    queryFn: () =>
      apiClient.professionals.getAvailability(
        organizationId as string,
        professionalId,
      ),
    enabled: organizationId !== null,
  });

  useEffect(() => {
    if (availability.data) {
      setStatus(availability.data.status);
      setPreferredShift(availability.data.preferredShift ?? "");
      setPreferredDays(availability.data.preferredDays);
      setMaximumWeeklyHours(
        availability.data.maximumWeeklyHours?.toString() ?? "",
      );
      setMinimumNoticeHours(
        availability.data.minimumNoticeHours?.toString() ?? "",
      );
      setNotes(availability.data.notes ?? "");
    }
  }, [availability.data]);

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: [
        "professionals",
        organizationId,
        professionalId,
        "availability",
      ],
    });

  const upsert = useMutation({
    mutationFn: () =>
      apiClient.professionals.upsertAvailability(
        organizationId as string,
        professionalId,
        {
          status,
          preferredShift: preferredShift || null,
          preferredDays,
          maximumWeeklyHours: maximumWeeklyHours
            ? parseInt(maximumWeeklyHours, 10)
            : null,
          minimumNoticeHours: minimumNoticeHours
            ? parseInt(minimumNoticeHours, 10)
            : null,
          notes: notes || null,
        },
      ),
    onSuccess: () => {
      setEditing(false);
      setFormError(null);
      void invalidate();
    },
    onError: (error) => {
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Could not save availability.",
      );
    },
  });

  const toggleDay = (day: number) => {
    setPreferredDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    upsert.mutate();
  };

  if (availability.isPending) {
    return (
      <p className="text-sm text-muted-foreground">Loading availability…</p>
    );
  }

  if (availability.isError) {
    return (
      <p className="text-sm text-destructive">Could not load availability.</p>
    );
  }

  if (!availability.data && !editing) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          No availability preferences recorded.
        </p>
        {canManage && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            Set Availability
          </Button>
        )}
      </div>
    );
  }

  if (!editing && availability.data) {
    const data = availability.data;
    return (
      <div className="space-y-4">
        <Card>
          <CardContent className="pt-6">
            <dl className="grid gap-3 sm:grid-cols-2 text-sm">
              <div>
                <dt className="text-muted-foreground">Status</dt>
                <dd className="font-medium">
                  {data.status.replace(/_/g, " ")}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Preferred Shift</dt>
                <dd className="font-medium">{data.preferredShift ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Preferred Days</dt>
                <dd className="font-medium">
                  {data.preferredDays.length > 0
                    ? data.preferredDays
                        .map(
                          (d) =>
                            WEEKDAYS.find((w) => w.value === d)?.label ?? d,
                        )
                        .join(", ")
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Max Weekly Hours</dt>
                <dd className="font-medium">
                  {data.maximumWeeklyHours !== null
                    ? `${data.maximumWeeklyHours}h`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Min Notice</dt>
                <dd className="font-medium">
                  {data.minimumNoticeHours !== null
                    ? `${data.minimumNoticeHours}h`
                    : "—"}
                </dd>
              </div>
              {data.notes && (
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">Notes</dt>
                  <dd className="font-medium">{data.notes}</dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>
        {canManage && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            Edit Availability
          </Button>
        )}
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {availability.data ? "Edit Availability" : "Set Availability"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="av-status">Status</Label>
              <select
                id="av-status"
                required
                className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as AvailabilityStatus)
                }
              >
                {AVAILABILITY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="av-shift">Preferred Shift (optional)</Label>
              <Input
                id="av-shift"
                value={preferredShift}
                onChange={(e) => setPreferredShift(e.target.value)}
                placeholder="e.g. MORNING, NIGHT"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="av-max-hours">Max Weekly Hours (optional)</Label>
              <Input
                id="av-max-hours"
                type="number"
                min="0"
                max="168"
                value={maximumWeeklyHours}
                onChange={(e) => setMaximumWeeklyHours(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="av-notice">Min Notice Hours (optional)</Label>
              <Input
                id="av-notice"
                type="number"
                min="0"
                value={minimumNoticeHours}
                onChange={(e) => setMinimumNoticeHours(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Preferred Days</Label>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((day) => (
                <label
                  key={day.value}
                  className="flex cursor-pointer items-center gap-1.5 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={preferredDays.includes(day.value)}
                    onChange={() => toggleDay(day.value)}
                  />
                  {day.label}
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="av-notes">Notes (optional)</Label>
            <textarea
              id="av-notes"
              rows={2}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {formError && <p className="text-sm text-destructive">{formError}</p>}

          <div className="flex gap-2">
            <Button type="submit" disabled={upsert.isPending}>
              {upsert.isPending ? "Saving…" : "Save"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setEditing(false);
                setFormError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
