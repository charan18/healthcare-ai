"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ApiClientError } from "@hwp/api-client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api";
import { useActiveOrganizationId } from "@/lib/organization";

const VERIFICATION_BADGE: Record<string, string> = {
  VERIFIED:
    "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  SUBMITTED: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  UNDER_REVIEW:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  REJECTED: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  DRAFT: "bg-secondary text-secondary-foreground",
  EXPIRED:
    "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface Props {
  professionalId: string;
  canManage: boolean;
}

export function DocumentSection({ professionalId, canManage }: Props) {
  const queryClient = useQueryClient();
  const organizationId = useActiveOrganizationId();

  const [showAdd, setShowAdd] = useState(false);
  const [documentType, setDocumentType] = useState("");
  const [name, setName] = useState("");
  const [storageKey, setStorageKey] = useState("");
  const [mimeType, setMimeType] = useState("");
  const [sizeBytes, setSizeBytes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const documents = useQuery({
    queryKey: ["professionals", organizationId, professionalId, "documents"],
    queryFn: () =>
      apiClient.professionals.listDocuments(
        organizationId as string,
        professionalId,
      ),
    enabled: organizationId !== null,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["professionals", organizationId, professionalId, "documents"],
    });

  const add = useMutation({
    mutationFn: () =>
      apiClient.professionals.addDocument(
        organizationId as string,
        professionalId,
        {
          documentType,
          name,
          storageKey,
          mimeType,
          sizeBytes: parseInt(sizeBytes, 10) || 0,
        },
      ),
    onSuccess: () => {
      setShowAdd(false);
      setDocumentType("");
      setName("");
      setStorageKey("");
      setMimeType("");
      setSizeBytes("");
      setFormError(null);
      void invalidate();
    },
    onError: (error) => {
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Could not add document.",
      );
    },
  });

  const remove = useMutation({
    mutationFn: (documentId: string) =>
      apiClient.professionals.removeDocument(
        organizationId as string,
        professionalId,
        documentId,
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
      {documents.isPending && (
        <p className="text-sm text-muted-foreground">Loading documents…</p>
      )}
      {documents.isError && (
        <p className="text-sm text-destructive">Could not load documents.</p>
      )}

      {documents.data && documents.data.length === 0 && (
        <p className="text-sm text-muted-foreground">No documents recorded.</p>
      )}

      {documents.data && documents.data.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="p-4 font-medium">Name</th>
                  <th className="p-4 font-medium">Type</th>
                  <th className="p-4 font-medium">MIME</th>
                  <th className="p-4 font-medium">Size</th>
                  <th className="p-4 font-medium">Status</th>
                  {canManage && <th className="p-4 font-medium">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {documents.data.map((doc) => (
                  <tr key={doc.id} className="border-b last:border-0">
                    <td className="p-4">
                      <div className="font-medium">{doc.name}</div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {doc.storageKey}
                      </div>
                    </td>
                    <td className="p-4">{doc.documentType}</td>
                    <td className="p-4 text-xs">{doc.mimeType}</td>
                    <td className="p-4">{formatBytes(doc.sizeBytes)}</td>
                    <td className="p-4">
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-medium ${VERIFICATION_BADGE[doc.verificationStatus] ?? ""}`}
                      >
                        {doc.verificationStatus.replace(/_/g, " ")}
                      </span>
                    </td>
                    {canManage && (
                      <td className="p-4">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={remove.isPending}
                          onClick={() => remove.mutate(doc.id)}
                        >
                          Remove
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {canManage && !showAdd && (
        <Button variant="outline" size="sm" onClick={() => setShowAdd(true)}>
          Add Document
        </Button>
      )}

      {canManage && showAdd && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add Document Metadata</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="doc-type">Document Type</Label>
                  <Input
                    id="doc-type"
                    required
                    value={documentType}
                    onChange={(e) => setDocumentType(e.target.value)}
                    placeholder="e.g. LICENSE, CV, CERTIFICATE"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="doc-name">Display Name</Label>
                  <Input
                    id="doc-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Medical License 2025"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="doc-key">Storage Key</Label>
                  <Input
                    id="doc-key"
                    required
                    value={storageKey}
                    onChange={(e) => setStorageKey(e.target.value)}
                    placeholder="e.g. org/professionals/uuid/license.pdf"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="doc-mime">MIME Type</Label>
                  <Input
                    id="doc-mime"
                    required
                    value={mimeType}
                    onChange={(e) => setMimeType(e.target.value)}
                    placeholder="e.g. application/pdf"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="doc-size">Size (bytes)</Label>
                  <Input
                    id="doc-size"
                    type="number"
                    min="0"
                    required
                    value={sizeBytes}
                    onChange={(e) => setSizeBytes(e.target.value)}
                    placeholder="e.g. 204800"
                  />
                </div>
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
