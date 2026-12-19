import { Button } from "@airin/ui/button";
import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ProfileCreateDialog } from "@/components/ProfileCreateDialog";
import { useAuth } from "@/context/use-auth";
import {
  useAcpAgentPresetsQuery,
  useToolsQuery,
} from "@/hooks/use-app-queries";
import {
  useOrganizationOverview,
  useOrgUsageSummary,
} from "@/hooks/use-org-members";
import { formatError } from "@/lib/client";
import { t } from "@/lib/i18n";
import { PAGE_PATHS } from "@/lib/navigation";
import { TeamAddPersonDialog } from "@/pages/team-detail/team-add-person-dialog";
import { TeamAdminCard } from "@/pages/team-detail/team-admin-card";
import {
  ReadinessCard,
  TeamPeopleAndAgents,
  TeamStats,
  type TeamStep,
} from "@/pages/team-detail/team-sections";

function TeamHeader({
  busy,
  onWork,
  showWork,
  team,
}: {
  busy: boolean;
  onWork: () => void;
  showWork: boolean;
  team: { memberCount: number; name: string };
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <TeamBreadcrumb name={team.name} />
        <h2 className="break-words font-semibold text-xl">{team.name}</h2>
        <p className="text-muted-foreground text-sm">
          {team.memberCount === 1
            ? t("pages.teamDetail.personCountOne", { count: team.memberCount })
            : t("pages.teamDetail.personCountOther", {
                count: team.memberCount,
              })}
        </p>
      </div>
      {showWork && (
        <Button disabled={busy} onClick={onWork} type="button">
          {t("pages.teamDetail.workInTeam")}
        </Button>
      )}
    </div>
  );
}

function TeamBreadcrumb({ name }: { name: string }) {
  return (
    <nav
      aria-label={t("pages.teamDetail.breadcrumb")}
      className="flex flex-wrap items-center pb-3 text-sm"
    >
      <ol className="flex min-w-0 flex-wrap items-center gap-2">
        <li>
          <Link
            className="text-muted-foreground transition-colors hover:text-foreground"
            to={PAGE_PATHS.organization}
          >
            {t("pages.teamDetail.teams")}
          </Link>
        </li>
        <li aria-hidden className="text-muted-foreground/60">
          /
        </li>
        <li
          aria-current="page"
          className="min-w-0 truncate font-semibold text-foreground"
        >
          {name}
        </li>
      </ol>
    </nav>
  );
}

function TeamMissing({ loading }: { loading: boolean }) {
  return (
    <section className="mx-auto min-w-0 max-w-3xl space-y-3">
      <Link
        className="text-muted-foreground text-sm"
        to={PAGE_PATHS.organization}
      >
        {t("pages.teamDetail.backToOrg")}
      </Link>
      <p className="text-muted-foreground text-sm" role="status">
        {loading
          ? t("pages.teamDetail.loadingTeam")
          : t("pages.teamDetail.notFound")}
      </p>
    </section>
  );
}

function useTeam(
  teamId: string | undefined,
  activeOrg: { id: string; parentOrgId?: string | null } | null | undefined
) {
  const overview = useOrganizationOverview(
    activeOrg?.id ?? null,
    activeOrg?.parentOrgId ?? null
  );

  const foundTeam = overview.data?.teams.find((entry) => entry.id === teamId);
  const [lastTeam, setLastTeam] = useState(foundTeam);

  if (foundTeam && foundTeam !== lastTeam) {
    setLastTeam(foundTeam);
  }

  return {
    loading: overview.isLoading,
    team: foundTeam ?? (lastTeam?.id === teamId ? lastTeam : undefined),
  };
}

export function TeamDetailPage() {
  const { teamId } = useParams();
  const { activeOrg, orgs, switchOrg, user } = useAuth();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);
  const [addOpen, setAddOpen] = useState(false);
  const [addAgentOpen, setAddAgentOpen] = useState(false);
  const { data: tools = [] } = useToolsQuery();
  const { data: agentPresets = [] } = useAcpAgentPresetsQuery();

  const { loading, team } = useTeam(teamId, activeOrg);
  const { data: usage } = useOrgUsageSummary(team?.id ?? null);

  if (!team) {
    return <TeamMissing loading={loading} />;
  }

  const canWork = team.isCurrent || team.canSwitch;

  const canManage =
    user?.isPlatformAdmin === true ||
    orgs.find((org) => org.id === team.id)?.role === "admin";

  const showAddPerson = () => setAddOpen(true);
  const showAddAgent = () => setAddAgentOpen(true);
  const addActions = { agent: showAddAgent, person: showAddPerson };

  const steps: TeamStep[] = [
    ...(canManage
      ? [
          {
            action: t("pages.teamDetail.addPerson"),
            description: t("pages.teamDetail.inviteStepBody"),
            done: team.memberCount > 1,
            onOpen: showAddPerson,
            title: t("pages.teamDetail.inviteStepTitle"),
          },
        ]
      : []),
    ...(canManage
      ? [
          {
            action: t("pages.teamDetail.addAgent"),
            description: t("pages.teamDetail.agentStepBody"),
            done: team.localResourceCounts.agents > 0,
            onOpen: showAddAgent,
            title: t("pages.teamDetail.agentStepTitle"),
          },
        ]
      : []),
  ];

  const doneCount = steps.filter((step) => step.done).length + 1;
  const total = steps.length + 1;
  const nextStep = steps.find((step) => !step.done);

  async function openIn(open: () => void) {
    if (running.current || !team) {
      return;
    }

    running.current = true;
    setPending(true);
    setError(null);

    try {
      if (!team.isCurrent) {
        await switchOrg(team.id);
      }

      open();
    } catch (cause) {
      setError(formatError(cause));
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  return (
    <section className="mx-auto min-w-0 max-w-3xl space-y-5">
      <TeamHeader
        busy={pending}
        onWork={() => void openIn(() => navigate(PAGE_PATHS.chat))}
        showWork={canWork && !team.isCurrent}
        team={team}
      />
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
      {nextStep && (
        <ReadinessCard
          busy={pending || !canWork}
          doneCount={doneCount}
          nextStep={nextStep}
          onOpen={(open) => void openIn(open)}
          steps={steps}
          total={total}
        />
      )}
      {usage && <TeamStats usage={usage} />}
      <TeamPeopleAndAgents
        canManage={canManage}
        onAddAgent={() => void openIn(addActions.agent)}
        onAddPerson={() => void openIn(addActions.person)}
        orgId={team.id}
      />
      {canManage && <TeamAdminCard team={team} />}
      <ProfileCreateDialog
        agentPresets={agentPresets}
        onCreated={() => undefined}
        onOpenChange={setAddAgentOpen}
        open={addAgentOpen}
        tools={tools}
      />
      {activeOrg && (
        <TeamAddPersonDialog
          onOpenChange={setAddOpen}
          open={addOpen}
          orgId={team.id}
          parentOrgId={activeOrg.parentOrgId ?? activeOrg.id}
        />
      )}
    </section>
  );
}
