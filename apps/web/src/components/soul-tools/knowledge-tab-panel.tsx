import type {
  ImportKnowledgeBaseZipResponse,
  KnowledgeBaseDocument,
} from "@airin/core/contract";
import { MAX_KNOWLEDGE_DOCUMENT_BYTES } from "@airin/core/message-content";
import { Button } from "@airin/ui/button";
import { Spinner } from "@airin/ui/spinner";
import { cn } from "@airin/ui/utils";
import { Delete02Icon, File01Icon, Upload04Icon } from "hugeicons-react";
import type { RefObject } from "react";
import { KnowledgeDocumentPreview } from "@/components/soul-tools/knowledge-document-preview";
import { t } from "@/lib/i18n";
import { formatBytes, KNOWLEDGE_BASE_ACCEPT } from "@/lib/knowledge-base-files";

/** Extend icon-sm (28px) to a 40px hit target without overlapping neighbors at gap-3. */
const iconActionHitArea =
  "relative after:absolute after:top-1/2 after:left-1/2 after:size-10 after:-translate-x-1/2 after:-translate-y-1/2";

const uploadedAtFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatUploadedAt(value: string): string {
  try {
    return uploadedAtFormatter.format(new Date(value));
  } catch {
    return value;
  }
}

function formatDocumentCount(count: number): string {
  if (count === 0) {
    return t("soul.knowledge.noDocuments");
  }

  return count === 1
    ? t("soul.knowledge.oneDocument")
    : t("soul.knowledge.documentsCount", { count });
}

export function KnowledgeZipImportResult({
  result,
}: {
  result: ImportKnowledgeBaseZipResponse;
}) {
  const problemEntries = result.entries.filter(
    (entry) => entry.outcome !== "created" || entry.status === "failed"
  );

  return (
    <div
      className="mb-4 rounded-md border border-border px-4 py-3 text-sm"
      role="status"
    >
      <p className="font-medium">
        {t("soul.knowledge.zipImport", {
          created: result.totals.created,
          duplicate: result.totals.duplicate,
          error: result.totals.error,
          unsupported: result.totals.unsupported,
        })}
        {result.totals.failedExtraction > 0
          ? t("soul.knowledge.zipUnreadableCount", {
              count: result.totals.failedExtraction,
            })
          : ""}
      </p>
      {problemEntries.length > 0 ? (
        <ul className="mt-2 list-inside list-disc text-muted-foreground">
          {problemEntries.map((entry) => (
            <li key={entry.filename}>
              {entry.filename}:{" "}
              {entry.outcome === "created"
                ? t("soul.knowledge.unreadable")
                : entry.outcome}
              {entry.match ? ` (${entry.match.replace("_", " ")})` : ""}
              {entry.reason ? ` — ${entry.reason}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function KnowledgeTabPanel({
  documents,
  readyCount,
  profileId,
  busy,
  uploadPending,
  fileInputRef,
  onUpload,
  onDeleteDocument,
}: {
  documents: KnowledgeBaseDocument[];
  readyCount: number;
  profileId: string | null;
  busy: boolean;
  uploadPending: boolean;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onUpload: (files: FileList | null) => void;
  onDeleteDocument: (document: KnowledgeBaseDocument) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-md border border-border">
        <div className="flex flex-wrap items-center justify-between gap-3 border-border border-b px-4 py-3">
          <p className="text-muted-foreground text-xs tabular-nums">
            {formatDocumentCount(documents.length)}
            {readyCount === documents.length
              ? ""
              : ` · ${t("soul.knowledge.readyCount", { count: readyCount })}`}
            {" · "}txt, md, csv, pdf, docx, zip ·{" "}
            {t("soul.knowledge.maxSize", {
              size: MAX_KNOWLEDGE_DOCUMENT_BYTES / (1024 * 1024),
            })}
          </p>

          <div>
            <input
              accept={KNOWLEDGE_BASE_ACCEPT}
              className="hidden"
              multiple
              onChange={(event) => onUpload(event.target.files)}
              ref={fileInputRef}
              type="file"
            />
            <Button
              disabled={!profileId || busy}
              onClick={() => fileInputRef.current?.click()}
              size="sm"
              type="button"
            >
              {uploadPending ? (
                <Spinner className="size-3.5" />
              ) : (
                <Upload04Icon aria-hidden className="size-3.5" />
              )}
              {t("soul.knowledge.addDocument")}
            </Button>
          </div>
        </div>

        {documents.length === 0 ? (
          <div className="px-4 py-10 text-center text-muted-foreground text-sm">
            {t("soul.knowledge.noDocumentsYet")}
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {documents.map((document) => (
              <li
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors duration-100 ease-out hover:bg-muted/40"
                key={document.id}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <File01Icon
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground text-sm">
                      {document.filename}
                    </p>
                    <p className="text-pretty text-muted-foreground text-xs">
                      {document.scope === "organization"
                        ? `${t("soul.knowledge.sharedDocLabel")} · `
                        : `${t("soul.knowledge.profileDocLabel")} · `}
                      <span className="tabular-nums">
                        {formatBytes(document.sizeBytes)}
                      </span>
                      {" · "}
                      {formatUploadedAt(document.uploadedAt)}
                    </p>
                    {document.status === "failed" && document.error ? (
                      <p className="mt-1 text-pretty text-destructive text-xs">
                        {document.error}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 font-medium text-xs",
                      document.status === "ready"
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "bg-destructive/10 text-destructive"
                    )}
                  >
                    {document.status}
                  </span>
                  <KnowledgeDocumentPreview
                    className={iconActionHitArea}
                    document={document}
                    profileId={profileId ?? ""}
                  />
                  <Button
                    aria-label={t("soul.knowledge.deleteNamed", {
                      name: document.filename,
                    })}
                    className={iconActionHitArea}
                    disabled={busy}
                    onClick={() => onDeleteDocument(document)}
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <Delete02Icon aria-hidden className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function SharedKnowledgeDocuments({
  availableDocuments,
  busy,
  documents,
  onAttach,
}: {
  availableDocuments?: KnowledgeBaseDocument[];
  busy: boolean;
  documents: KnowledgeBaseDocument[];
  onAttach: (documentId: string) => Promise<void>;
}) {
  const organizationDocuments = availableDocuments ?? [];

  const attachedOrganizationDocumentIds = new Set(
    documents
      .filter((document) => document.scope === "organization")
      .map((document) => document.id)
  );

  return (
    <section className="mb-4 rounded-md border border-border">
      <div className="border-border border-b px-4 py-3">
        <h3 className="font-medium text-sm">
          {t("soul.knowledge.sharedTitle")}
        </h3>
        <p className="mt-1 text-muted-foreground text-xs">
          {t("soul.knowledge.sharedHint")}
        </p>
      </div>
      {organizationDocuments.length === 0 ? (
        <p className="px-4 py-3 text-muted-foreground text-sm">
          {t("soul.knowledge.noShared")}
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {organizationDocuments.map((document) => {
            const attached = attachedOrganizationDocumentIds.has(document.id);

            return (
              <li
                className="flex items-center justify-between gap-3 px-4 py-3"
                key={document.id}
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-sm">
                    {document.filename}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {document.status} ·{" "}
                    {t("soul.knowledge.bytes", {
                      count: document.sizeBytes.toLocaleString(),
                    })}
                  </p>
                </div>
                <Button
                  disabled={busy || attached}
                  onClick={() => void onAttach(document.id)}
                  size="sm"
                  type="button"
                  variant={attached ? "outline" : "secondary"}
                >
                  {attached
                    ? t("soul.knowledge.attached")
                    : t("soul.knowledge.attach")}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
