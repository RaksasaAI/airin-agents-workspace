import type { ProfileDetail } from "@airin/core/contract";
import { Shield01Icon } from "hugeicons-react";
import { ProfileOrgBooleanOverrideField } from "@/components/profiles/ProfileOrgBooleanOverrideField";
import { t } from "@/lib/i18n";

export function ProfileSkillsWriteApprovalField({
  profile,
  disabled = false,
}: {
  profile: ProfileDetail;
  disabled?: boolean;
}) {
  return (
    <ProfileOrgBooleanOverrideField
      description={t("soul.profiles.skills.writeApprovalDescription")}
      disabled={disabled}
      field="skillsWriteApproval"
      icon={<Shield01Icon size={18} />}
      id="profile-skills-write-approval"
      label={t("soul.profiles.skills.writeApprovalLabel")}
      profile={profile}
      savedToast={t("soul.profiles.saved")}
    />
  );
}
