import type { McpServerSummary } from "@airin/core/contract";
import { Spinner } from "@airin/ui/spinner";
import { McpToolList } from "@/components/soul-tools/McpToolList";
import { useMcpServerDetailQuery } from "@/hooks/use-app-queries";
import { formatError } from "@/lib/client";
import { t } from "@/lib/i18n";

function McpServerToolsContent({
  detail,
  isLoading,
  error,
  server,
}: {
  detail: ReturnType<typeof useMcpServerDetailQuery>["data"];
  isLoading: boolean;
  error: unknown;
  server: McpServerSummary;
}) {
  if (isLoading && !detail) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground text-sm">
        <Spinner className="size-4" />
        {t("soul.mcp.server.loadingTools")}
      </div>
    );
  }

  if (error) {
    return (
      <p className="rounded-md bg-destructive/10 px-3 py-2.5 text-destructive text-sm">
        {formatError(error)}
      </p>
    );
  }

  if (!detail || detail.cachedTools.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        {server.status === "connected"
          ? t("soul.mcp.server.connectedNoTools")
          : t("soul.mcp.server.noCachedTools")}
      </p>
    );
  }

  return <McpToolList tools={detail.cachedTools} />;
}

export function McpServerTools({ server }: { server: McpServerSummary }) {
  const { data: detail, isLoading, error } = useMcpServerDetailQuery(server.id);

  const endpoint =
    detail?.transport === "stdio" && "command" in detail.config
      ? `${detail.config.command}${detail.config.args?.length ? ` ${detail.config.args.join(" ")}` : ""}`
      : detail?.transport === "http" && "url" in detail.config
        ? detail.config.url
        : null;

  return (
    <div className="space-y-3">
      {endpoint ? (
        <p
          className="truncate font-mono text-muted-foreground text-xs"
          title={endpoint}
        >
          {endpoint}
        </p>
      ) : isLoading ? (
        <p className="text-muted-foreground text-xs">
          {t("soul.mcp.server.loadingDetails")}
        </p>
      ) : null}
      <McpServerToolsContent
        detail={detail}
        error={error}
        isLoading={isLoading}
        server={server}
      />
    </div>
  );
}
