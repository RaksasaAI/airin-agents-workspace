import type { ProfileDetail } from "@airin/core/contract";
import { Card, CardContent } from "@airin/ui/card";
import { Spinner } from "@airin/ui/spinner";
import { Switch } from "@airin/ui/switch";
import { toast } from "@airin/ui/toast";
import { Clock01Icon, UserGroupIcon } from "hugeicons-react";
import { SettingIcon } from "@/components/profiles/ProfileOrgBooleanOverrideField";
import { ProfileSkillsCuratorConsolidateField } from "@/components/profiles/ProfileSkillsCuratorConsolidateField";
import { ProfileSkillsPostTurnReviewField } from "@/components/profiles/ProfileSkillsPostTurnReviewField";
import { ProfileSkillsWriteApprovalField } from "@/components/profiles/ProfileSkillsWriteApprovalField";
import { useAuth } from "@/context/use-auth";
import { useUpdateProfileMutation } from "@/hooks/use-resource-mutations";
import { formatError } from "@/lib/client";
import { t } from "@/lib/i18n";
import { isProfileOwner } from "@/lib/profiles";

export function ProfileSkillsSettingsSection({
  profile,
  disabled = false,
}: {
  profile: ProfileDetail;
  disabled?: boolean;
}) {
  const { activeOrg, user } = useAuth();
  const updateMutation = useUpdateProfileMutation();
  const readOnly = disabled || Boolean(profile.sharedAgent);
  const isOrgAdmin = activeOrg?.role === "admin";

  if (!(activeOrg && (isOrgAdmin || isProfileOwner(profile, user?.id)))) {
    return null;
  }

  const automationsEnabled = profile.automationsEnabled !== false;
  const groupsEnabled = profile.groupsEnabled !== false;

  return (
    <div className="flex w-full flex-col gap-6">
      <section
        aria-labelledby="profile-behavior-scheduling"
        className="flex flex-col gap-2"
      >
        <h3 className="type-label" id="profile-behavior-scheduling">
          {t("soul.profiles.behavior.scheduling")}
        </h3>
        <Card className="w-full overflow-hidden shadow-none">
          <CardContent className="p-0">
            <div className="flex items-center justify-between gap-3 p-3 sm:px-4 sm:py-3">
              <label
                className="flex min-w-0 items-center gap-3 text-balance font-medium text-foreground text-sm"
                htmlFor="profile-automations-enabled"
              >
                <SettingIcon checked={automationsEnabled}>
                  <Clock01Icon size={18} />
                </SettingIcon>
                <span className="min-w-0">
                  <span className="block">
                    {t("soul.profiles.behavior.automations")}
                  </span>
                  <span
                    className="mt-1 block text-pretty font-normal text-muted-foreground text-xs"
                    id="profile-automations-enabled-description"
                  >
                    {t("soul.profiles.behavior.automationsDescription")}
                  </span>
                </span>
              </label>
              <div className="flex shrink-0 items-center gap-2">
                {updateMutation.isPending ? <Spinner /> : null}
                <Switch
                  aria-describedby="profile-automations-enabled-description"
                  aria-label={t("soul.profiles.behavior.automations")}
                  checked={automationsEnabled}
                  disabled={readOnly}
                  id="profile-automations-enabled"
                  onCheckedChange={(automationsEnabled) => {
                    if (readOnly) {
                      return;
                    }

                    void updateMutation
                      .mutateAsync({
                        input: { automationsEnabled },
                        profileId: profile.id,
                      })
                      .then(() => toast(t("soul.profiles.saved")))
                      .catch((error) => toast(formatError(error)));
                  }}
                  size="sm"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </section>
      {profile.isSuper ? (
        <section
          aria-labelledby="profile-behavior-groups"
          className="flex flex-col gap-2"
        >
          <h3 className="type-label" id="profile-behavior-groups">
            {t("soul.profiles.behavior.groups")}
          </h3>
          <Card className="w-full overflow-hidden shadow-none">
            <CardContent className="p-0">
              <div className="flex items-center justify-between gap-3 p-3 sm:px-4 sm:py-3">
                <label
                  className="flex min-w-0 items-center gap-3 text-balance font-medium text-foreground text-sm"
                  htmlFor="profile-groups-enabled"
                >
                  <SettingIcon checked={groupsEnabled}>
                    <UserGroupIcon size={18} />
                  </SettingIcon>
                  <span className="min-w-0">
                    <span className="block">
                      {t("soul.profiles.behavior.createGroups")}
                    </span>
                    <span
                      className="mt-1 block text-pretty font-normal text-muted-foreground text-xs"
                      id="profile-groups-enabled-description"
                    >
                      {t("soul.profiles.behavior.createGroupsDescription")}
                    </span>
                  </span>
                </label>
                <div className="flex shrink-0 items-center gap-2">
                  {updateMutation.isPending ? <Spinner /> : null}
                  <Switch
                    aria-describedby="profile-groups-enabled-description"
                    aria-label={t("soul.profiles.behavior.createGroups")}
                    checked={groupsEnabled}
                    disabled={readOnly}
                    id="profile-groups-enabled"
                    onCheckedChange={(groupsEnabled) => {
                      if (readOnly) {
                        return;
                      }

                      void updateMutation
                        .mutateAsync({
                          input: { groupsEnabled },
                          profileId: profile.id,
                        })
                        .then(() => toast(t("soul.profiles.saved")))
                        .catch((error) => toast(formatError(error)));
                    }}
                    size="sm"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      ) : null}
      <section
        aria-labelledby="profile-behavior-skills"
        className="flex flex-col gap-2"
      >
        <h3 className="type-label" id="profile-behavior-skills">
          {t("soul.profiles.behavior.skillLearning")}
        </h3>
        <Card className="w-full overflow-hidden shadow-none">
          <CardContent className="divide-y divide-border p-0">
            <div className="p-3 sm:px-4 sm:py-3">
              <ProfileSkillsWriteApprovalField
                disabled={readOnly}
                profile={profile}
              />
            </div>
            <div className="p-3 sm:px-4 sm:py-3">
              <ProfileSkillsPostTurnReviewField
                disabled={readOnly}
                profile={profile}
              />
            </div>
            <div className="p-3 sm:px-4 sm:py-3">
              <ProfileSkillsCuratorConsolidateField
                disabled={readOnly}
                profile={profile}
              />
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
