"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ApiClientError } from "@hwp/api-client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api";
import { useActiveOrganizationId } from "@/lib/organization";

interface Props {
  professionalId: string;
  canManage: boolean;
}

export function SkillSection({ professionalId, canManage }: Props) {
  const queryClient = useQueryClient();
  const organizationId = useActiveOrganizationId();

  const [showAdd, setShowAdd] = useState(false);
  const [skillId, setSkillId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const catalog = useQuery({
    queryKey: ["skills"],
    queryFn: () => apiClient.skills.list(),
  });

  const skills = useQuery({
    queryKey: ["professionals", organizationId, professionalId, "skills"],
    queryFn: () =>
      apiClient.professionals.listSkills(
        organizationId as string,
        professionalId,
      ),
    enabled: organizationId !== null,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["professionals", organizationId, professionalId, "skills"],
    });

  const currentSkillIds = new Set(skills.data?.map((s) => s.skillId) ?? []);

  const add = useMutation({
    mutationFn: () =>
      apiClient.professionals.addSkill(
        organizationId as string,
        professionalId,
        { skillId },
      ),
    onSuccess: () => {
      setShowAdd(false);
      setSkillId("");
      setFormError(null);
      void invalidate();
    },
    onError: (error) => {
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Could not add skill.",
      );
    },
  });

  const remove = useMutation({
    mutationFn: (skillLinkId: string) =>
      apiClient.professionals.removeSkill(
        organizationId as string,
        professionalId,
        skillLinkId,
      ),
    onSuccess: () => void invalidate(),
  });

  const handleAdd = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    add.mutate();
  };

  return (
    <div className="space-y-4">
      {skills.isPending && (
        <p className="text-sm text-muted-foreground">Loading skills…</p>
      )}
      {skills.isError && (
        <p className="text-sm text-destructive">Could not load skills.</p>
      )}

      {skills.data && skills.data.length === 0 && (
        <p className="text-sm text-muted-foreground">No skills recorded.</p>
      )}

      {skills.data && skills.data.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {skills.data.map((skill) => (
            <div
              key={skill.id}
              className="flex items-center gap-1.5 rounded-md border bg-secondary px-3 py-1.5 text-sm"
            >
              <span>{skill.skillName}</span>
              {canManage && (
                <button
                  type="button"
                  className="ml-1 text-muted-foreground hover:text-foreground"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(skill.id)}
                  aria-label={`Remove ${skill.skillName}`}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {canManage && !showAdd && (
        <Button variant="outline" size="sm" onClick={() => setShowAdd(true)}>
          Add Skill
        </Button>
      )}

      {canManage && showAdd && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add Skill</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="skill-select">Skill</Label>
                <select
                  id="skill-select"
                  required
                  className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                  value={skillId}
                  onChange={(e) => setSkillId(e.target.value)}
                >
                  <option value="">Select skill…</option>
                  {catalog.data
                    ?.filter((s) => s.isActive && !currentSkillIds.has(s.id))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.category ? ` — ${s.category}` : ""}
                      </option>
                    ))}
                </select>
              </div>
              {formError && (
                <p className="text-sm text-destructive">{formError}</p>
              )}
              <div className="flex gap-2">
                <Button type="submit" disabled={add.isPending}>
                  {add.isPending ? "Adding…" : "Add"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowAdd(false);
                    setFormError(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
