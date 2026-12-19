import type { ProfileDetail } from "@airin/core/contract";
import { Layers01Icon } from "hugeicons-react";
import { ProfileOrgBooleanOverrideField } from "@/components/profiles/ProfileOrgBooleanOverrideField";
import { t } from "@/lib/i18n";

export function ProfileSkillsCuratorConsolidateField({
  profile,
  disabled = false,
}: {
  profile: ProfileDetail;
  disabled?: boolean;
}) {
  return (
    <ProfileOrgBooleanOverrideField
      description={t("soul.profiles.skills.curatorDescription")}
      disabled={disabled}
      field="skillsCuratorConsolidateEnabled"
      icon={<Layers01Icon size={18} />}
      id="profile-skills-curator-consolidate"
      label={t("soul.profiles.skills.curatorLabel")}
      profile={profile}
      savedToast={t("soul.profiles.saved")}
    />
  );
}
