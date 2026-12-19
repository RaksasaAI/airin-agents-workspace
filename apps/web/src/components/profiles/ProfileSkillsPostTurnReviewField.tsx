import type { ProfileDetail } from "@airin/core/contract";
import { BookOpen01Icon } from "hugeicons-react";
import { ProfileOrgBooleanOverrideField } from "@/components/profiles/ProfileOrgBooleanOverrideField";
import { t } from "@/lib/i18n";

export function ProfileSkillsPostTurnReviewField({
  profile,
  disabled = false,
}: {
  profile: ProfileDetail;
  disabled?: boolean;
}) {
  return (
    <ProfileOrgBooleanOverrideField
      description={t("soul.profiles.skills.postTurnDescription")}
      disabled={disabled}
      field="skillsPostTurnReview"
      icon={<BookOpen01Icon size={18} />}
      id="profile-skills-post-turn-review"
      label={t("soul.profiles.skills.postTurnLabel")}
      profile={profile}
      savedToast={t("soul.profiles.saved")}
    />
  );
}
