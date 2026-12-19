import type { ToolDetail } from "@airin/core/contract";
import {
  BUILTIN_TOOL_IDS,
  isProtectedToolId,
} from "@airin/core/tools/protected";
import { Button } from "@airin/ui/button";
import { Card, CardContent } from "@airin/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { Input } from "@airin/ui/input";
import { Spinner } from "@airin/ui/spinner";
import { cn } from "@airin/ui/utils";
import { Add01Icon, Delete02Icon, Search01Icon } from "hugeicons-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmailSettingsDialog } from "@/components/EmailSettingsDialog";
import { useAuth } from "@/context/use-auth";
import { useAppNavigation } from "@/hooks/use-app-navigation";
import { useProfilesQuery, useToolsQuery } from "@/hooks/use-app-queries";
import { isPluginOwned } from "@/hooks/use-plugins";
import { useDeleteToolMutation } from "@/hooks/use-resource-mutations";
import { formatError } from "@/lib/client";
import { t } from "@/lib/i18n";
import {
  canUseToolPlayground,
  pluginIcon,
  pluginManagementPath,
  toolPlaygroundPath,
} from "@/lib/navigation";
import { findSuperAirinProfile } from "@/lib/profiles";

const toolSearchThreshold = 10;

function isDeletableTool(tool: ToolDetail): boolean {
  return !(isProtectedToolId(tool.id) || isPluginOwned(tool));
}

function isListedCustomTool(tool: ToolDetail): boolean {
  return !isProtectedToolId(tool.id);
}

export function ToolsTab({ embedded = false }: { embedded?: boolean } = {}) {
  const { navigateToNewChat } = useAppNavigation();
  const { user, activeOrg } = useAuth();
  const canConfigureEmail = user?.isPlatformAdmin === true;

  const canUsePlayground = canUseToolPlayground(
    user?.isPlatformAdmin === true,
    activeOrg?.role
  );

  const { data: tools = [], isLoading, error } = useToolsQuery();
  const { data: profiles = [] } = useProfilesQuery();
  const superAirinProfile = findSuperAirinProfile(profiles);
  const deleteToolMutation = useDeleteToolMutation();
  const [actionError, setActionError] = useState<string | null>(null);
  const [emailConfigOpen, setEmailConfigOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const loading = isLoading && tools.length === 0;
  const busy = deleteToolMutation.isPending;
  const errorMessage = actionError ?? (error ? formatError(error) : null);
  const customTools = tools.filter(isListedCustomTool);
  const builtinTools = tools.filter((tool) => !isListedCustomTool(tool));

  function goToCreateTool() {
    if (!superAirinProfile) {
      setActionError(t("soul.tools.noSuperAirin"));

      return;
    }

    navigateToNewChat(superAirinProfile.id);
  }

  function requestDeleteTool(toolId: string, toolName: string) {
    if (isProtectedToolId(toolId)) {
      return;
    }

    setDeleteTarget({ id: toolId, name: toolName });
  }

  async function confirmDeleteTool() {
    if (!deleteTarget || isProtectedToolId(deleteTarget.id)) {
      return;
    }

    setActionError(null);

    try {
      await deleteToolMutation.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setActionError(formatError(err));
    }
  }

  if (loading) {
    return <PageState embedded={embedded} message={t("soul.tools.loading")} />;
  }

  const content = (
    <div className={cn("min-w-0 space-y-8", embedded && "p-4 sm:p-5")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="type-body text-pretty text-muted-foreground text-xs tabular-nums">
            {tools.length === 0
              ? t("soul.tools.noneRegistered")
              : t("soul.tools.summary", {
                  builtin: builtinTools.length,
                  custom: customTools.length,
                  total: tools.length,
                })}
          </p>
        </div>

        <Button onClick={goToCreateTool} type="button">
          <Add01Icon aria-hidden className="size-4" data-icon="inline-start" />
          {t("soul.tools.create")}
        </Button>
      </div>

      {tools.length === 0 ? (
        <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-center text-muted-foreground text-sm">
          <p>{t("soul.tools.empty")}</p>
          <Button onClick={goToCreateTool} type="button">
            <Add01Icon
              aria-hidden
              className="size-4"
              data-icon="inline-start"
            />
            {t("soul.tools.create")}
          </Button>
        </div>
      ) : (
        <div className="space-y-8">
          <ToolListSection
            busy={busy}
            canConfigureEmail={canConfigureEmail}
            canUsePlayground={canUsePlayground}
            onConfigureEmail={() => setEmailConfigOpen(true)}
            onCreateTool={goToCreateTool}
            onDelete={requestDeleteTool}
            title={t("soul.tools.customTitle")}
            tools={customTools}
          />

          <ToolListSection
            busy={busy}
            canConfigureEmail={canConfigureEmail}
            canUsePlayground={canUsePlayground}
            onConfigureEmail={() => setEmailConfigOpen(true)}
            onDelete={requestDeleteTool}
            title={t("soul.tools.builtinTitle")}
            tools={builtinTools}
          />
        </div>
      )}
    </div>
  );

  return (
    <>
      <div
        className={cn("min-w-0 space-y-4", !embedded && "mx-auto max-w-3xl")}
      >
        {errorMessage ? (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-destructive text-sm">
            {errorMessage}
          </p>
        ) : null}

        {content}
      </div>

      {canConfigureEmail ? (
        <EmailSettingsDialog
          onOpenChange={setEmailConfigOpen}
          open={emailConfigOpen}
        />
      ) : null}

      <Dialog
        onOpenChange={(open) => {
          if (!(open || busy)) {
            setDeleteTarget(null);
          }
        }}
        open={deleteTarget !== null}
      >
        <DialogContent className="gap-6 p-6 sm:max-w-md">
          <DialogHeader className="gap-3">
            <DialogTitle>{t("soul.tools.deleteTitle")}</DialogTitle>
            <DialogDescription>
              {deleteTarget?.name
                ? t("soul.tools.deleteBodyNamed", { name: deleteTarget.name })
                : t("soul.tools.deleteBodyThis")}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="mx-0 mb-0 gap-2 border-0 bg-transparent p-0 sm:flex-row sm:justify-end">
            <Button
              disabled={busy}
              onClick={() => setDeleteTarget(null)}
              type="button"
              variant="outline"
            >
              {t("soul.tools.cancel")}
            </Button>
            <Button
              disabled={busy}
              onClick={() => void confirmDeleteTool()}
              type="button"
              variant="destructive"
            >
              {busy ? <Spinner className="size-4" /> : t("soul.tools.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ToolListSection({
  title,
  tools,
  busy,
  canUsePlayground,
  canConfigureEmail,
  onCreateTool,
  onDelete,
  onConfigureEmail,
}: {
  title: string;
  tools: ToolDetail[];
  busy: boolean;
  canUsePlayground: boolean;
  canConfigureEmail: boolean;
  onCreateTool?: () => void;
  onDelete: (toolId: string, toolName: string) => void;
  onConfigureEmail: () => void;
}) {
  const [query, setQuery] = useState("");
  const trimmedQuery = query.trim();
  const showSearch = tools.length >= toolSearchThreshold;

  const filteredTools = useMemo(() => {
    const needle = trimmedQuery.toLowerCase();

    if (!needle) {
      return tools;
    }

    return tools.filter((tool) => {
      const haystack =
        `${tool.id} ${tool.name} ${tool.description}`.toLowerCase();

      return haystack.includes(needle);
    });
  }, [tools, trimmedQuery]);

  const pluginGroups = new Map<string, ToolDetail[]>();
  const standaloneTools: ToolDetail[] = [];

  for (const tool of filteredTools) {
    if (tool.pluginId) {
      const group = pluginGroups.get(tool.pluginId) ?? [];
      group.push(tool);
      pluginGroups.set(tool.pluginId, group);
    } else {
      standaloneTools.push(tool);
    }
  }

  return (
    <section>
      <div className="mb-3 flex items-baseline gap-2">
        <h3 className="font-medium text-muted-foreground text-sm">{title}</h3>
        {tools.length > 0 ? (
          <span className="text-muted-foreground text-xs tabular-nums">
            {trimmedQuery
              ? `${filteredTools.length}/${tools.length}`
              : tools.length}
          </span>
        ) : null}
      </div>

      {tools.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-border border-dashed px-4 py-6 text-center">
          <p className="text-pretty text-muted-foreground text-xs">
            {t("soul.tools.noneRegisteredSection")}
          </p>
          {onCreateTool ? (
            <Button
              disabled={busy}
              onClick={onCreateTool}
              size="sm"
              type="button"
            >
              <Add01Icon
                aria-hidden
                className="size-4"
                data-icon="inline-start"
              />
              {t("soul.tools.createCustom")}
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          {showSearch ? (
            <div className="relative">
              <Search01Icon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                aria-label={t("soul.tools.searchLabel", {
                  title: title.toLowerCase(),
                })}
                className="h-8 border-border/60 bg-muted/20 pl-8 text-sm shadow-none focus-visible:border-foreground/20 focus-visible:bg-background focus-visible:ring-1 focus-visible:ring-foreground/10 dark:bg-muted/15 dark:focus-visible:bg-background/60"
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("soul.tools.searchPlaceholder")}
                value={query}
              />
            </div>
          ) : null}

          {filteredTools.length === 0 ? (
            <p className="text-pretty py-6 text-center text-muted-foreground text-sm">
              {t("soul.tools.noMatch", { query: trimmedQuery })}
            </p>
          ) : (
            <Card className="w-full overflow-hidden shadow-none">
              <CardContent className="p-0">
                <ul className="divide-y divide-border">
                  {standaloneTools.map((tool) => (
                    <ToolListItem
                      busy={busy}
                      key={tool.id}
                      onConfigure={
                        canConfigureEmail && tool.id === BUILTIN_TOOL_IDS.email
                          ? onConfigureEmail
                          : undefined
                      }
                      onDelete={() => onDelete(tool.id, tool.name)}
                      playgroundHref={
                        canUsePlayground && isDeletableTool(tool)
                          ? toolPlaygroundPath(tool.id)
                          : undefined
                      }
                      tool={tool}
                    />
                  ))}
                  {[...pluginGroups].map(([pluginId, group]) => (
                    <PluginToolGroup
                      busy={busy}
                      key={`${pluginId}:${Boolean(trimmedQuery)}`}
                      pluginId={pluginId}
                      searching={Boolean(trimmedQuery)}
                      tools={group}
                    />
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </section>
  );
}

function PluginToolGroup({
  pluginId,
  tools,
  busy,
  searching,
}: {
  pluginId: string;
  tools: ToolDetail[];
  busy: boolean;
  searching: boolean;
}) {
  const Icon = pluginIcon(pluginId);
  const label = pluginId === "supermemory" ? "Supermemory" : pluginId;

  return (
    <li>
      <details open={searching}>
        <summary className="cursor-pointer rounded-md px-4 py-3 text-sm marker:text-muted-foreground hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring">
          <span className="ml-2 inline-flex items-center gap-2 align-middle">
            <Icon aria-hidden className="size-4" />
            <span className="font-medium font-mono text-[13px]">{label}</span>
            <span className="text-muted-foreground text-xs tabular-nums">
              {tools.length === 1
                ? t("soul.tools.toolOne", { count: tools.length })
                : t("soul.tools.toolOther", { count: tools.length })}
            </span>
          </span>
        </summary>
        <ul className="divide-y divide-border border-border border-t">
          {tools.map((tool) => (
            <ToolListItem busy={busy} key={tool.id} tool={tool} />
          ))}
        </ul>
      </details>
    </li>
  );
}

function ToolListItem({
  tool,
  busy,
  playgroundHref,
  onDelete,
  onConfigure,
}: {
  tool: ToolDetail;
  busy: boolean;
  playgroundHref?: string;
  onDelete?: () => void;
  onConfigure?: () => void;
}) {
  const deletable = isDeletableTool(tool);

  const summary = (
    <div className="min-w-0">
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-medium font-mono text-[13px] text-foreground">
          {tool.name}
        </span>
        {isPluginOwned(tool) ? (
          <span className="scope-badge scope-badge-custom">
            {tool.pluginId}
          </span>
        ) : deletable ? (
          <span className="scope-badge scope-badge-custom">
            {t("soul.tools.custom")}
          </span>
        ) : (
          <span className="scope-badge bg-muted text-muted-foreground">
            {t("soul.tools.builtIn")}
          </span>
        )}
      </p>
      <p className="mt-0.5 line-clamp-2 text-pretty text-muted-foreground text-xs leading-relaxed">
        {tool.description}
      </p>
    </div>
  );

  return (
    <li className="group flex items-start justify-between gap-3 px-4 py-3 transition-colors duration-150 ease-out first:rounded-t-md last:rounded-b-md hover:bg-muted/40">
      {playgroundHref ? (
        <Link
          aria-label={t("soul.tools.openPlayground", { name: tool.name })}
          className={cn(
            "min-w-0 flex-1 text-left",
            busy && "pointer-events-none opacity-50"
          )}
          to={playgroundHref}
        >
          {summary}
        </Link>
      ) : (
        <div className="min-w-0 flex-1">{summary}</div>
      )}

      <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
        {tool.pluginId ? (
          <Button
            render={<Link to={pluginManagementPath()} />}
            size="sm"
            variant="outline"
          >
            {t("soul.tools.plugin")}
          </Button>
        ) : null}

        {onConfigure ? (
          <Button
            disabled={busy}
            onClick={(event) => {
              event.stopPropagation();
              onConfigure();
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            {t("soul.tools.configure")}
          </Button>
        ) : null}

        {deletable ? (
          <Button
            className="text-muted-foreground hover:text-destructive"
            disabled={busy}
            onClick={(event) => {
              event.stopPropagation();
              onDelete?.();
            }}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Delete02Icon
              aria-hidden
              className="size-4"
              data-icon="inline-start"
            />
            {t("soul.tools.delete")}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

function PageState({
  message,
  embedded = false,
}: {
  message: string;
  embedded?: boolean;
}) {
  return (
    <div
      className={cn(
        !embedded && "mx-auto max-w-3xl",
        "flex min-h-64 flex-col items-center justify-center gap-3 p-8 text-muted-foreground text-sm"
      )}
    >
      <Spinner className="size-5" />
      {message}
    </div>
  );
}
