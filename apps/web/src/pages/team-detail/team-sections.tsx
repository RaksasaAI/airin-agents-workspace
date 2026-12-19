import type {
  OrgUsageLeader,
  OrgUsageSummaryResponse,
} from "@airin/core/contract";
import { Button } from "@airin/ui/button";
import { Card } from "@airin/ui/card";
import { Tick02Icon } from "hugeicons-react";
import { type ReactNode, useState } from "react";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { OrgMembersTable } from "@/components/settings/org-members-table";
import { useAuth } from "@/context/use-auth";
import { useOrgProfilesQuery } from "@/hooks/use-app-queries";
import { useOrgMembers } from "@/hooks/use-org-members";
import { intlLocale, t } from "@/lib/i18n";
import { SpendChart } from "@/pages/status/usage-dashboard";

export type TeamStep = {
  action: string;
  description: string;
  done: boolean;
  onOpen: () => void;
  title: string;
};

function ProgressRing({ done, total }: { done: number; total: number }) {
  const radius = 20;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="relative size-11 shrink-0">
      <svg aria-hidden className="size-11 -rotate-90" viewBox="0 0 48 48">
        <circle
          className="stroke-muted"
          cx="24"
          cy="24"
          fill="none"
          r={radius}
          strokeWidth="4"
        />
        <circle
          className="stroke-primary"
          cx="24"
          cy="24"
          fill="none"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - done / total)}
          strokeLinecap="round"
          strokeWidth="4"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-semibold text-xs">
        {done}/{total}
      </span>
    </div>
  );
}

export function ReadinessCard({
  busy,
  doneCount,
  nextStep,
  onOpen,
  steps,
  total,
}: {
  busy: boolean;
  doneCount: number;
  nextStep: TeamStep;
  onOpen: (open: () => void) => void;
  steps: TeamStep[];
  total: number;
}) {
  return (
    <Card className="gap-0 overflow-hidden py-0 shadow-none">
      <div className="flex items-center gap-4 px-4 py-3">
        <ProgressRing done={doneCount} total={total} />
        <div className="space-y-0">
          <h3 className="font-semibold">{t("pages.teamDetail.getReady")}</h3>
          <p className="text-muted-foreground text-sm">
            {total - doneCount === 0
              ? t("pages.teamDetail.allStepsDone")
              : total - doneCount === 1
                ? t("pages.teamDetail.stepsLeftOne")
                : t("pages.teamDetail.stepsLeftOther", {
                    count: total - doneCount,
                  })}
          </p>
        </div>
      </div>
      <ul className="divide-y divide-border border-border border-t">
        <li className="flex items-center gap-3 px-4 py-2.5 text-muted-foreground">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Tick02Icon aria-hidden className="size-3.5" />
          </span>
          <span className="line-through">
            {t("pages.teamDetail.createTeam")}
          </span>
        </li>
        {steps.map((step, index) => {
          const active = step === nextStep;

          return (
            <li
              className={`flex items-center gap-3 px-4 py-2.5 ${active ? "bg-primary/5" : ""}`}
              key={step.title}
            >
              {step.done ? (
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Tick02Icon aria-hidden className="size-3.5" />
                </span>
              ) : (
                <span
                  aria-hidden
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 font-semibold text-xs ${active ? "border-primary text-primary" : "border-border text-muted-foreground"}`}
                >
                  {index + 2}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p
                  className={
                    step.done
                      ? "text-muted-foreground line-through"
                      : "font-medium"
                  }
                >
                  {step.title}
                </p>
                {!step.done && (
                  <p className="text-muted-foreground text-sm">
                    {step.description}
                  </p>
                )}
              </div>
              {!step.done && (
                <Button
                  disabled={busy}
                  onClick={() => onOpen(step.onOpen)}
                  size="sm"
                  type="button"
                  variant={active ? "default" : "outline"}
                >
                  {step.action}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function TeamPeopleAndAgents({
  canManage,
  onAddAgent,
  onAddPerson,
  orgId,
}: {
  canManage: boolean;
  onAddAgent: () => void;
  onAddPerson: () => void;
  orgId: string;
}) {
  const { data: membersData } = useOrgMembers(canManage ? orgId : null);
  const { data: agents } = useOrgProfilesQuery(orgId);
  const { user } = useAuth();

  return (
    <>
      {canManage && (
        <TeamList
          action={t("pages.teamDetail.addPerson")}
          empty={t("pages.teamDetail.noPeople")}
          items={membersData?.members.map((member) => ({
            id: member.userId,
            name: member.email,
          }))}
          onAction={onAddPerson}
          title={t("pages.teamDetail.people")}
        >
          <OrgMembersTable
            currentUserEmail={user?.email}
            isLoading={false}
            members={membersData?.members ?? []}
            removePending={false}
            updatePending={false}
          />
        </TeamList>
      )}
      <TeamList
        action={t("pages.teamDetail.addAgent")}
        empty={t("pages.teamDetail.noAgents")}
        items={agents
          ?.filter((agent) => !agent.isSuper)
          .map((agent) => ({
            avatar: (
              <ProfileAvatar
                className="rounded-md outline-none"
                profile={agent}
                size="sm"
              />
            ),
            id: agent.id,
            name: agent.name,
          }))}
        onAction={canManage ? onAddAgent : undefined}
        title={t("pages.teamDetail.agents")}
      />
    </>
  );
}

export function TeamStats({ usage }: { usage: OrgUsageSummaryResponse }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const change = usage.requests7d - usage.requestsPrev7d;

  const stats = [
    {
      detail: t("pages.teamDetail.fromLastWeek", {
        change: `${change >= 0 ? "+" : ""}${change}`,
      }),
      label: t("pages.teamDetail.aiCallsThisWeek"),
      value: usage.requests7d.toLocaleString(intlLocale()),
    },
    {
      detail: t("pages.teamDetail.approximate"),
      label: t("pages.teamDetail.spent30d"),
      value: `$${usage.costUsd30d.toFixed(2)}`,
    },
    {
      detail: usage.topAgent
        ? t("pages.teamDetail.aiCalls", {
            count: usage.topAgent.requestCount.toLocaleString(intlLocale()),
          })
        : t("pages.teamDetail.notUsedYet"),
      label: t("pages.teamDetail.busiestAgent"),
      value: usage.topAgent?.name ?? "-",
    },
  ];

  return (
    <Card className="gap-0 py-0 shadow-none">
      <div className="grid grid-cols-3 divide-x divide-border">
        {stats.map((stat) => (
          <div className="min-w-0 px-4 py-2.5" key={stat.label}>
            <p className="text-muted-foreground text-xs">{stat.label}</p>
            <p className="truncate font-semibold text-lg">{stat.value}</p>
            <p className="truncate text-muted-foreground text-xs">
              {stat.detail}
            </p>
          </div>
        ))}
      </div>
      {usage.daily.length > 1 ? (
        <div className="border-border border-t px-4 py-3">
          <SpendChart
            daily={usage.daily}
            metric={(day) => day.estimatedCostUsd}
            onSelect={setActiveIndex}
            selected={activeIndex ?? usage.daily.length - 1}
          />
        </div>
      ) : null}
      <div className="grid divide-border border-border border-t sm:grid-cols-2 sm:divide-x">
        <TeamLeaderboard
          leaders={usage.people}
          title={t("pages.teamDetail.people")}
        />
        <TeamLeaderboard
          leaders={usage.agents}
          title={t("pages.teamDetail.agents")}
        />
      </div>
    </Card>
  );
}

function TeamLeaderboard({
  leaders,
  title,
}: {
  leaders: OrgUsageLeader[];
  title: string;
}) {
  const top = leaders[0]?.requestCount ?? 0;

  return (
    <div className="min-w-0 space-y-2 px-4 py-3">
      <h3 className="text-muted-foreground text-xs">{title}</h3>
      {leaders.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {t("pages.teamDetail.nobodyYet")}
        </p>
      ) : (
        <ol className="space-y-2">
          {leaders.map((leader, index) => (
            <li className="text-sm" key={leader.name}>
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate">
                  <span className="mr-2 text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  {leader.name}
                </span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {t("pages.teamDetail.aiCalls", {
                    count: leader.requestCount.toLocaleString(intlLocale()),
                  })}
                </span>
              </div>
              <div className="mt-1 h-1 rounded-full bg-muted">
                <div
                  className="h-1 rounded-full bg-primary/60"
                  style={{
                    width: `${top > 0 ? (leader.requestCount / top) * 100 : 0}%`,
                  }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function TeamList({
  action,
  empty,
  items,
  onAction,
  title,
  children,
}: {
  action: string;
  children?: ReactNode;
  empty: string;
  items:
    | { avatar?: ReactNode; detail?: string; id: string; name: string }[]
    | undefined;
  onAction?: () => void;
  title: string;
}) {
  return (
    <Card className="gap-0 overflow-hidden py-0 shadow-none">
      <div className="flex items-center justify-between gap-3 px-4 py-2.5">
        <h3 className="font-semibold">
          {title}
          {items ? ` (${items.length})` : ""}
        </h3>
        {onAction && (
          <Button onClick={onAction} size="sm" type="button" variant="outline">
            {action}
          </Button>
        )}
      </div>
      {children && items && items.length > 0 ? (
        <div className="border-border border-t">{children}</div>
      ) : null}
      {items?.length === 0 && (
        <p className="border-border border-t px-4 py-2.5 text-muted-foreground text-sm">
          {empty}
        </p>
      )}
      {!children && items && items.length > 0 && (
        <ul className="divide-y divide-border border-border border-t">
          {items.map((item) => (
            <li
              className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
              key={item.id}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                {item.avatar}
                <span className="truncate font-medium">{item.name}</span>
              </span>
              {item.detail && (
                <span className="shrink-0 text-muted-foreground">
                  {item.detail}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
