import { Card } from "@airin/ui/card";
import { Spinner } from "@airin/ui/spinner";
import { Switch } from "@airin/ui/switch";
import { toast } from "@airin/ui/toast";
import { useState } from "react";
import { OrgSettingsProfileBooleanOverrideField } from "@/components/profiles/ProfileOrgBooleanOverrideField";
import { useAuth } from "@/context/use-auth";
import { useProfilesQuery } from "@/hooks/use-app-queries";
import { formatError } from "@/lib/client";
import { t } from "@/lib/i18n";

export function SkillsPostTurnReviewOrgCard() {
  const { activeOrg, updateOrg } = useAuth();
  const [busy, setBusy] = useState(false);
  const { data: profiles = [] } = useProfilesQuery();

  if (!activeOrg || activeOrg.role !== "admin") {
    return null;
  }

  const enabled = activeOrg.skillsPostTurnReview === true;

  async function handleToggle(checked: boolean) {
    setBusy(true);

    try {
      await updateOrg(activeOrg!.id, { skillsPostTurnReview: checked });
      toast(
        checked
          ? t("admin.skills.postTurn.onToast")
          : t("admin.skills.postTurn.offToast")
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
            {t("admin.skills.postTurn.title")}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            {busy ? <Spinner /> : null}
            <Switch
              aria-label={t("admin.skills.postTurn.title")}
              checked={enabled}
              disabled={busy}
              onCheckedChange={(checked) => void handleToggle(checked)}
              size="sm"
            />
          </div>
        </div>
      </div>
      <OrgSettingsProfileBooleanOverrideField
        disabled={busy}
        field="skillsPostTurnReview"
        profiles={profiles}
        savedToast={t("admin.skills.postTurn.savedToast")}
      />
    </Card>
  );
}
