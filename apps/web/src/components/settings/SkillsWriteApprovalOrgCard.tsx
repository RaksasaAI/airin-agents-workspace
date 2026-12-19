import { Card } from "@airin/ui/card";
import { Spinner } from "@airin/ui/spinner";
import { Switch } from "@airin/ui/switch";
import { toast } from "@airin/ui/toast";
import { cn } from "@airin/ui/utils";
import { type ReactNode, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { OrgSettingsProfileBooleanOverrideField } from "@/components/profiles/ProfileOrgBooleanOverrideField";
import { SkillProposalsPanel } from "@/components/profiles/SkillProposalsPanel";
import { useAuth } from "@/context/use-auth";
import { useProfilesQuery } from "@/hooks/use-app-queries";
import { useSkillProposals } from "@/hooks/use-skill-proposals";
import { formatError } from "@/lib/client";
import { t } from "@/lib/i18n";

type SkillApprovalTab = "gate" | "proposals";

function SkillApprovalTabButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      className={cn(
        "-mb-px border-b-2 px-0 py-2.5 text-sm transition-colors",
        active
          ? "border-foreground font-semibold text-foreground"
          : "border-transparent font-normal text-muted-foreground hover:text-foreground"
      )}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}

export function SkillsWriteApprovalOrgCard() {
  const { activeOrg, updateOrg } = useAuth();
  const [searchParams] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<SkillApprovalTab>("gate");
  const orgId = activeOrg?.id ?? null;
  const filterProfileId = searchParams.get("profileId") ?? undefined;

  const { data: proposalsData } = useSkillProposals(orgId, {
    status: "pending",
  });

  const { data: profiles = [] } = useProfilesQuery();
  const pendingCount = proposalsData?.pendingCount ?? 0;

  useEffect(() => {
    if (searchParams.get("skillProposals") === "proposals") {
      setActiveTab("proposals");
    }
  }, [searchParams]);

  if (!activeOrg || activeOrg.role !== "admin") {
    return null;
  }

  const enabled = activeOrg.skillsWriteApproval === true;

  async function handleToggle(checked: boolean) {
    setBusy(true);

    try {
      await updateOrg(activeOrg!.id, { skillsWriteApproval: checked });
      toast(
        checked
          ? t("admin.skills.approval.onToast")
          : t("admin.skills.approval.offToast")
      );
    } catch (err) {
      toast(formatError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="w-full overflow-hidden shadow-none">
      <div className="border-border border-b px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          <p className="font-medium text-foreground text-sm">
            {t("admin.skills.approval.title")}
          </p>
          {activeTab === "gate" ? (
            <div className="flex shrink-0 items-center gap-2">
              {busy ? <Spinner /> : null}
              <Switch
                aria-label={t("admin.skills.approval.title")}
                checked={enabled}
                disabled={busy}
                onCheckedChange={(checked) => void handleToggle(checked)}
                size="sm"
              />
            </div>
          ) : null}
        </div>
      </div>

      <div className="border-border border-b px-4">
        <div className="flex gap-5">
          <SkillApprovalTabButton
            active={activeTab === "gate"}
            onClick={() => setActiveTab("gate")}
          >
            {t("owner.settings")}
          </SkillApprovalTabButton>
          <SkillApprovalTabButton
            active={activeTab === "proposals"}
            onClick={() => setActiveTab("proposals")}
          >
            {t("admin.skills.approval.proposals")}
            {pendingCount > 0 ? (
              <span className="ml-1 font-normal text-muted-foreground text-xs">
                ({pendingCount > 99 ? "99+" : pendingCount})
              </span>
            ) : null}
          </SkillApprovalTabButton>
        </div>
      </div>

      {activeTab === "proposals" ? (
        orgId ? (
          <SkillProposalsPanel
            orgId={orgId}
            profileId={filterProfileId}
            showProfileLabels
          />
        ) : null
      ) : (
        <OrgSettingsProfileBooleanOverrideField
          disabled={busy}
          field="skillsWriteApproval"
          profiles={profiles}
          savedToast={t("admin.skills.savedToast")}
        />
      )}
    </Card>
  );
}
