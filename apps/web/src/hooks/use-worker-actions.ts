import { toast } from "@airin/ui/toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/use-auth";
import { useChannelProfileId } from "@/hooks/use-app-queries";
import { client, formatError } from "@/lib/client";
import { t } from "@/lib/i18n";
import { invalidateQueries } from "@/lib/query-client";
import { queryKeys } from "@/lib/query-keys";

function useWorkerMutation(
  mutationFn: (name: string) => Promise<{ ok: boolean }>
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onError: (error) => toast(formatError(error)),
    onSuccess: () =>
      invalidateQueries(queryClient, queryKeys.systemStatus, [
        "plugin-workers",
      ]),
  });
}

export function useStartWorker() {
  const profileId = useChannelProfileId();
  const { activeOrg } = useAuth();
  const api = client.forOrg(activeOrg?.id ?? null);

  return useWorkerMutation((name) => api.startWorker(name, profileId));
}

export function useStopWorker() {
  const profileId = useChannelProfileId();
  const { activeOrg } = useAuth();
  const api = client.forOrg(activeOrg?.id ?? null);

  return useWorkerMutation((name) => api.stopWorker(name, profileId));
}

export function useRestartWorker() {
  const profileId = useChannelProfileId();
  const { activeOrg } = useAuth();
  const api = client.forOrg(activeOrg?.id ?? null);

  return useWorkerMutation((name) => api.restartWorker(name, profileId));
}

export function usePluginWorkers() {
  const { activeOrg } = useAuth();
  const orgId = activeOrg?.id;

  return useQuery({
    enabled: Boolean(orgId),
    queryFn: () => client.listPluginWorkers(orgId),
    queryKey: ["plugin-workers", orgId],
    refetchInterval: 5000,
  });
}

export function useDisconnectChannel() {
  const profileId = useChannelProfileId();
  const { activeOrg } = useAuth();
  const api = client.forOrg(activeOrg?.id ?? null);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => {
      if (!profileId) {
        throw new Error(t("data.workers.chooseConnection"));
      }

      return api.disconnectChannel(name, profileId);
    },
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
