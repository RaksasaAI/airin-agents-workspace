import type { McpServerResponse, McpServerSummary } from "@airin/core/contract";
import { isPreinstalledMcpServerId } from "@airin/core/mcp/preinstalled";
import { Button } from "@airin/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { Spinner } from "@airin/ui/spinner";
import { useEffect, useState } from "react";
import { LibraryHubFrame } from "@/components/library-hub/LibraryHubTabs";
import { McpServerAuthorizeDialog } from "@/components/soul-tools/mcp-tab/McpServerAuthorizeDialog";
import { McpServerDialog } from "@/components/soul-tools/mcp-tab/McpServerDialog";
import {
  McpPageState,
  McpServersSection,
} from "@/components/soul-tools/mcp-tab/McpServersSection";
import { TapinallCatalogPanel } from "@/components/soul-tools/mcp-tab/TapinallCatalogPanel";
import { useMcpServersQuery } from "@/hooks/use-app-queries";
import {
  useConnectMcpServerMutation,
  useCreateMcpServerMutation,
  useDeleteMcpServerMutation,
  useSyncMcpServerMutation,
  useUpdateMcpServerMutation,
} from "@/hooks/use-resource-mutations";
import { client, formatError } from "@/lib/client";
import { t } from "@/lib/i18n";

function connectionTestNotice(count: number): string {
  return t(
    count === 1 ? "soul.mcp.tab.testOkOne" : "soul.mcp.tab.testOkOther",
    { count }
  );
}

/** The callback connects the server on its own, so the list is re-read until it lands. */
const AUTHORIZATION_POLL_INTERVAL_MS = 3000;

// oxlint-disable-next-line react-doctor/no-high-complexity-react-function -- Custom connector list, auth poll, and dialogs share one tab.
export function McpTab({ embedded = false }: { embedded?: boolean } = {}) {
  const [pendingAuth, setPendingAuth] = useState<{
    name: string;
    serverId: string;
    url: string;
  } | null>(null);

  const {
    data: servers = [],
    isLoading,
    error,
  } = useMcpServersQuery(
    pendingAuth ? { refetchInterval: AUTHORIZATION_POLL_INTERVAL_MS } : {}
  );

  const createMutation = useCreateMcpServerMutation();
  const updateMutation = useUpdateMcpServerMutation();
  const deleteMutation = useDeleteMcpServerMutation();
  const connectMutation = useConnectMcpServerMutation();
  const syncMutation = useSyncMcpServerMutation();
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [testingServerId, setTestingServerId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editServerId, setEditServerId] = useState<string | null>(null);
  const [expandedServerId, setExpandedServerId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<McpServerSummary | null>(
    null
  );

  const pendingAuthStatus = pendingAuth
    ? servers.find((server) => server.id === pendingAuth.serverId)?.status
    : undefined;

  const editServer =
    servers.find((server) => server.id === editServerId) ?? null;

  const loading = isLoading && servers.length === 0;

  const busy =
    [
      createMutation,
      updateMutation,
      deleteMutation,
      connectMutation,
      syncMutation,
    ].some((mutation) => mutation.isPending) || testingServerId !== null;

  const errorMessage = actionError ?? (error ? formatError(error) : null);

  useEffect(() => {
    if (pendingAuthStatus === "connected") {
      setPendingAuth(null);
    }
  }, [pendingAuthStatus]);

  function startAuthorization(response: McpServerResponse): boolean {
    if (!response.authorizationUrl) {
      return false;
    }

    setPendingAuth({
      name: response.server.name,
      serverId: response.server.id,
      url: response.authorizationUrl,
    });

    return true;
  }

  function requestDelete(server: McpServerSummary) {
    if (isPreinstalledMcpServerId(server.id)) {
      return;
    }

    setDeleteTarget(server);
  }

  async function confirmDelete() {
    if (!deleteTarget) {
      return;
    }

    setActionError(null);

    try {
      await deleteMutation.mutateAsync({
        force: true,
        serverId: deleteTarget.id,
      });
      setExpandedServerId((current) =>
        current === deleteTarget.id ? null : current
      );
      setDeleteTarget(null);
    } catch (err) {
      setActionError(formatError(err));
    }
  }

  async function handleConnect(serverId: string) {
    setActionError(null);

    try {
      const response = await connectMutation.mutateAsync(serverId);

      if (startAuthorization(response)) {
        return;
      }

      setExpandedServerId(serverId);
    } catch (err) {
      setActionError(formatError(err));
    }
  }

  async function handleSync(serverId: string) {
    setActionError(null);

    try {
      await syncMutation.mutateAsync(serverId);
      setExpandedServerId(serverId);
    } catch (err) {
      setActionError(formatError(err));
    }
  }

  async function handleTestConnection(server: McpServerSummary) {
    setActionError(null);
    setActionNotice(null);
    setTestingServerId(server.id);

    try {
      const result = await client.testMcpServer({
        config: server.transport === "http" ? { url: "" } : { command: "" },
        name: server.name,
        serverId: server.id,
        transport: server.transport,
      });

      if (result.ok) {
        setActionNotice(connectionTestNotice(result.toolCount));
      } else {
        setActionError(result.error ?? t("soul.mcp.tab.testFailed"));
      }
    } catch (err) {
      setActionError(formatError(err));
    } finally {
      setTestingServerId(null);
    }
  }

  if (loading) {
    return (
      <McpPageState embedded={embedded} message={t("soul.mcp.tab.loading")} />
    );
  }

  const content = (
    <>
      <McpNotices error={errorMessage} notice={actionNotice} />

      <McpServerAuthorizeDialog
        authorizationUrl={pendingAuth?.url ?? null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setPendingAuth(null);
          }
        }}
        open={pendingAuth !== null}
        serverName={pendingAuth?.name ?? ""}
      />

      {embedded ? <TapinallCatalogPanel embedded /> : null}

      <McpServersSection
        busy={busy}
        embedded={embedded}
        expandedServerId={expandedServerId}
        onAddServer={() => setCreateOpen(true)}
        onConnect={(serverId) => void handleConnect(serverId)}
        onDelete={requestDelete}
        onEdit={setEditServerId}
        onSync={(serverId) => void handleSync(serverId)}
        onTestConnection={(serverId) => {
          const server = servers.find((item) => item.id === serverId);

          if (server) {
            void handleTestConnection(server);
          }
        }}
        onToggleServer={setExpandedServerId}
        servers={servers}
        syncingServerId={syncMutation.isPending ? syncMutation.variables : null}
      />

      <McpServerDialog
        busy={createMutation.isPending}
        onOpenChange={(open) => {
          setCreateOpen(open);

          if (!open) {
            setActionError(null);
          }
        }}
        onSubmit={async (request) => {
          setActionError(null);

          try {
            const response = await createMutation.mutateAsync({
              ...request,
              connect: true,
            });

            if (!response.authorizationUrl) {
              setCreateOpen(false);
              setExpandedServerId(response.server.id);
            }

            return response;
          } catch (err) {
            const message = formatError(err);
            setActionError(message);
            throw new Error(message);
          }
        }}
        open={createOpen}
      />

      <McpServerDialog
        busy={updateMutation.isPending || connectMutation.isPending}
        onOpenChange={(open) => {
          if (!open) {
            setEditServerId(null);
            setActionError(null);
          }
        }}
        onSubmit={async (request) => {
          if (!editServer) {
            return;
          }

          setActionError(null);

          try {
            const wasConnected = editServer.status === "connected";
            const { connect: _connect, ...updateRequest } = request;
            await updateMutation.mutateAsync({
              request: updateRequest,
              serverId: editServer.id,
            });
            setEditServerId(null);

            if (wasConnected) {
              await connectMutation.mutateAsync(editServer.id);
            }
          } catch (err) {
            const message = formatError(err);
            setActionError(message);
            throw new Error(message);
          }
        }}
        open={editServerId !== null}
        server={editServer}
      />

      <DeleteMcpServerDialog
        busy={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        target={deleteTarget}
      />
    </>
  );

  if (embedded) {
    return content;
  }

  return (
    <LibraryHubFrame
      toolbar={
        <p className="text-muted-foreground text-sm">
          {t("soul.mcp.tab.customConnectors")}
        </p>
      }
    >
      {content}
    </LibraryHubFrame>
  );
}

function McpNotices({
  error,
  notice,
}: {
  error: string | null | undefined;
  notice: string | null;
}) {
  return (
    <>
      {error ? (
        <p className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-destructive text-sm">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mb-4 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-emerald-700 text-sm dark:text-emerald-300">
          {notice}
        </p>
      ) : null}
    </>
  );
}

function DeleteMcpServerDialog({
  busy,
  onClose,
  onConfirm,
  target,
}: {
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
  target: McpServerSummary | null;
}) {
  return (
    <Dialog
      onOpenChange={(open) => {
        if (!(open || busy)) {
          onClose();
        }
      }}
      open={target !== null}
    >
      <DialogContent className="gap-6 p-6 sm:max-w-md">
        <DialogHeader className="gap-3">
          <DialogTitle>{t("soul.mcp.delete.title")}</DialogTitle>
          <DialogDescription>
            {t("soul.mcp.delete.body", {
              name: target?.name
                ? `"${target.name}"`
                : t("soul.mcp.delete.thisConnector"),
            })}
            {(target?.assignedProfileCount ?? 0) > 0
              ? t(
                  target?.assignedProfileCount === 1
                    ? "soul.mcp.delete.unassignOne"
                    : "soul.mcp.delete.unassignOther",
                  { count: target?.assignedProfileCount ?? 0 }
                )
              : null}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="mx-0 mb-0 gap-2 border-0 bg-transparent p-0 sm:flex-row sm:justify-end">
          <Button
            disabled={busy}
            onClick={() => onClose()}
            type="button"
            variant="outline"
          >
            {t("soul.mcp.common.cancel")}
          </Button>
          <Button
            disabled={busy}
            onClick={onConfirm}
            type="button"
            variant="destructive"
          >
            {busy ? (
              <Spinner className="size-4" />
            ) : (target?.assignedProfileCount ?? 0) > 0 ? (
              t("soul.mcp.delete.force")
            ) : (
              t("soul.mcp.common.delete")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
