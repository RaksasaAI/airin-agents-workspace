import type { ProfileSummary } from "@airin/core";
import type { AgentGroup } from "@airin/core/agent-groups";
import { DropdownMenuItem } from "@airin/ui/dropdown-menu";
import {
  Delete02Icon,
  PencilEdit02Icon,
  PinIcon,
  PinOffIcon,
  PlusSignSquareIcon,
} from "hugeicons-react";
import type { NavigateFunction } from "react-router-dom";
import type { ProfileRailItemData } from "@/components/profile-rail-item";
import { t } from "@/lib/i18n";
import { profilePath } from "@/lib/navigation";

export function ProfileRailItemMenu({
  canEditAgent,
  item,
  navigate,
  onNavigate,
  openGroup,
  pinned,
  setDeletingGroup,
  setEditingGroup,
  togglePin,
}: {
  canEditAgent: (profile: ProfileSummary) => boolean;
  item: ProfileRailItemData;
  navigate: NavigateFunction;
  onNavigate?: () => void;
  openGroup: (groupId: string) => void;
  pinned: boolean;
  setDeletingGroup: (group: AgentGroup | null) => void;
  setEditingGroup: (group: AgentGroup | null) => void;
  togglePin: (args: { itemId: string; pinned: boolean }) => void;
}) {
  return (
    <>
      <DropdownMenuItem
        onClick={() => togglePin({ itemId: item.id, pinned: !pinned })}
      >
        {pinned ? <PinOffIcon /> : <PinIcon />}
        {pinned
          ? t("shell2.profileRailMenu.unpin")
          : t("shell2.profileRailMenu.pinToTop")}
      </DropdownMenuItem>
      {item.kind === "group" ? (
        <>
          <DropdownMenuItem onClick={() => openGroup(item.id)}>
            <PlusSignSquareIcon />
            {t("owner.newChat")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setEditingGroup(item.group)}>
            <PencilEdit02Icon />
            {t("shell2.profileRailMenu.editGroup")}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => setDeletingGroup(item.group)}
            variant="destructive"
          >
            <Delete02Icon />
            {t("shell2.profileRailMenu.deleteGroup")}
          </DropdownMenuItem>
        </>
      ) : canEditAgent(item.profile) ? (
        <DropdownMenuItem
          onClick={() => {
            onNavigate?.();
            navigate(profilePath(item.id));
          }}
        >
          <PencilEdit02Icon />
          {t("shell2.profileRailMenu.editAgent")}
        </DropdownMenuItem>
      ) : null}
    </>
  );
}
