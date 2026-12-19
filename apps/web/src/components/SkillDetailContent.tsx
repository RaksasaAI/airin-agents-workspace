import type {
  SkillCreatedBy,
  SkillDetail,
  SkillUsageSummary,
} from "@airin/core/contract";
import { BUNDLED_SKILL_NAMES } from "@airin/core/skills/bundled-names";
import { Button } from "@airin/ui/button";
import { CodeBlock } from "@airin/ui/code-block";
import { Input } from "@airin/ui/input";
import { Spinner } from "@airin/ui/spinner";
import { Textarea } from "@airin/ui/textarea";
import { cn } from "@airin/ui/utils";
import { Link } from "react-router-dom";
import { isPluginOwned } from "@/hooks/use-plugins";
import { formatSessionRelativeTime } from "@/lib/chat-history";
import { t } from "@/lib/i18n";
import { pluginManagementPath } from "@/lib/navigation";

const bundledSkillNames = new Set<string>(BUNDLED_SKILL_NAMES);

function formatCreatedByLabel(value: SkillCreatedBy): string {
  if (value === "agent") {
    return t("shell2.skillDetail.createdByAgent");
  }

  if (value === "human") {
    return t("shell2.skillDetail.createdByHuman");
  }

  return t("shell2.skillDetail.createdByBundled");
}

function formatUsageTimestamp(value: string | null | undefined): string {
  if (!value) {
    return t("shell2.skillDetail.never");
  }

  return formatSessionRelativeTime(value);
}

function formatSkillMeta(
  skill: Pick<SkillDetail, "disableModelInvocation" | "hasTool" | "pluginId">
): string[] {
  const parts: string[] = [];

  if (isPluginOwned(skill) && skill.pluginId) {
    parts.push(skill.pluginId);
  }

  if (skill.hasTool) {
    parts.push(t("shell2.skillDetail.includesTool"));
  }

  if (skill.disableModelInvocation) {
    parts.push(t("shell2.skillDetail.explicitInvokeOnly"));
  }

  return parts;
}

function formatInlineMetaLine({
  skill,
  createdBy,
  usageSummary,
}: {
  skill: Pick<SkillDetail, "disableModelInvocation" | "hasTool" | "pluginId">;
  createdBy?: SkillCreatedBy | null;
  usageSummary?: SkillUsageSummary | null;
}): string | null {
  const parts: string[] = [];

  if (createdBy) {
    parts.push(formatCreatedByLabel(createdBy));
  }

  for (const label of formatSkillMeta(skill)) {
    parts.push(label);
  }

  if (usageSummary) {
    if (usageSummary.useCount === 0 && !usageSummary.lastUsedAt) {
      parts.push(t("shell2.skillDetail.neverMatched"));
    } else {
      parts.push(
        t(
          usageSummary.useCount === 1
            ? "shell2.skillDetail.matchesOne"
            : "shell2.skillDetail.matchesOther",
          { count: usageSummary.useCount }
        )
      );

      if (usageSummary.lastUsedAt) {
        parts.push(
          t("shell2.skillDetail.lastMatched", {
            time: formatUsageTimestamp(usageSummary.lastUsedAt),
          })
        );
      }
    }
  }

  return parts.length > 0 ? parts.join(" · ") : null;
}

function canEditSkill(skill: SkillDetail): boolean {
  return !(bundledSkillNames.has(skill.name) || isPluginOwned(skill));
}

const skillBodyScrollClass = "max-h-[min(calc(100dvh-13rem),48rem)]";

export function SkillDetailContent({
  skill,
  showTitle = true,
  usageSummary,
  createdBy,
  editing = false,
  editBody = "",
  onEditBodyChange,
  editNote = "",
  onEditNoteChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  saveBusy = false,
  saveError = null,
}: {
  skill: SkillDetail;
  showTitle?: boolean;
  usageSummary?: SkillUsageSummary | null;
  createdBy?: SkillCreatedBy | null;
  editing?: boolean;
  editBody?: string;
  onEditBodyChange?: (body: string) => void;
  editNote?: string;
  onEditNoteChange?: (note: string) => void;
  onStartEdit?: () => void;
  onCancelEdit?: () => void;
  onSaveEdit?: () => void;
  saveBusy?: boolean;
  saveError?: string | null;
}) {
  const body = skill.body.trim();
  const editable = canEditSkill(skill);
  const inlineMeta = formatInlineMetaLine({ createdBy, skill, usageSummary });

  return (
    <div className="space-y-3 sm:space-y-4">
      <header className="space-y-1 sm:space-y-1.5">
        {showTitle && (
          <h1 className="font-semibold text-base text-foreground">
            {skill.name}
          </h1>
        )}
        {skill.description ? (
          <p className="whitespace-pre-wrap text-muted-foreground text-sm leading-relaxed">
            {skill.description}
          </p>
        ) : null}
        {inlineMeta ? (
          <p className="text-muted-foreground text-xs">{inlineMeta}</p>
        ) : null}
        {skill.pluginId ? (
          <Link
            className="inline-block text-xs underline underline-offset-2"
            to={pluginManagementPath()}
          >
            {t("shell2.skillDetail.editIn", { plugin: skill.pluginId })}
          </Link>
        ) : null}
      </header>

      {skill.scriptIssues.length > 0 ? (
        <section
          aria-label={t("shell2.skillDetail.scriptIssues")}
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm"
        >
          <h2 className="font-medium text-destructive">
            {t("shell2.skillDetail.scriptIssues")}
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {skill.scriptIssues.map((issue) => (
              <li key={issue.path}>
                <code className="break-all">{issue.path}</code>: {issue.reason}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {editing ? (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex shrink-0 items-center justify-between gap-2 border-border border-b px-3 py-2">
            <span className="font-medium text-muted-foreground text-xs">
              markdown
            </span>
            <div className="flex items-center gap-2">
              <Button
                disabled={saveBusy}
                onClick={onCancelEdit}
                size="sm"
                type="button"
                variant="outline"
              >
                {t("shell2.skill.cancel")}
              </Button>
              <Button
                disabled={saveBusy}
                onClick={onSaveEdit}
                size="sm"
                type="button"
              >
                {saveBusy ? (
                  <Spinner className="size-4" />
                ) : (
                  t("shell2.skill.save")
                )}
              </Button>
            </div>
          </div>
          <Textarea
            className={cn(
              skillBodyScrollClass,
              "min-h-[min(50vh,28rem)] overflow-y-auto border-0 bg-muted/20 font-mono text-xs leading-6 shadow-none focus-visible:ring-0"
            )}
            disabled={saveBusy}
            onChange={(event) => onEditBodyChange?.(event.target.value)}
            value={editBody}
          />
          <div className="border-border border-t p-2">
            <Input
              aria-label={t("shell2.skillDetail.changeNote")}
              disabled={saveBusy}
              maxLength={200}
              onChange={(event) => onEditNoteChange?.(event.target.value)}
              placeholder={t("shell2.skillDetail.changeNotePlaceholder")}
              value={editNote}
            />
          </div>
        </div>
      ) : body ? (
        <CodeBlock
          className="rounded-lg border border-border"
          code={body}
          lang="markdown"
          maxScrollHeightClass={skillBodyScrollClass}
          onEdit={onStartEdit}
          showEdit={editable}
        />
      ) : editable ? (
        <div className="space-y-3 rounded-lg border border-border border-dashed px-4 py-6 text-center">
          <p className="text-muted-foreground text-sm">
            {t("shell2.skillDetail.noBody")}
          </p>
          <Button
            onClick={onStartEdit}
            size="sm"
            type="button"
            variant="outline"
          >
            {t("shell2.skillDetail.addInstructions")}
          </Button>
        </div>
      ) : (
        <p className="rounded-lg border border-border border-dashed px-4 py-6 text-center text-muted-foreground text-sm">
          {t("shell2.skillDetail.noBody")}
        </p>
      )}

      {saveError ? (
        <p
          className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-destructive text-sm"
          role="alert"
        >
          {saveError}
        </p>
      ) : null}
    </div>
  );
}
