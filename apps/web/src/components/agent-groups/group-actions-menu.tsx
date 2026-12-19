import { Button } from "@airin/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@airin/ui/dropdown-menu";
import {
  BrainIcon,
  Folder01Icon,
  MoreHorizontalIcon,
  PencilEdit02Icon,
} from "hugeicons-react";
import { useSearchParams } from "react-router-dom";
import { withPanel } from "@/lib/agent-group-panels";
import { t } from "@/lib/i18n";

/** Edit group, and the group's shared folder or memory in the side panel, behind one menu. */
export function GroupActionsMenu({ onEdit }: { onEdit: () => void }) {
  const [, setSearchParams] = useSearchParams();

  const openPanel = (panel: "files" | "memory") =>
    setSearchParams((current) => withPanel(current, panel, "1"), {
      replace: true,
    });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={t("soul.groups.actions.label")}
            size="icon-sm"
            type="button"
            variant="ghost"
          />
        }
      >
        <MoreHorizontalIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={onEdit}>
          <PencilEdit02Icon aria-hidden />
          {t("soul.groups.actions.edit")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => openPanel("files")}>
          <Folder01Icon aria-hidden />
          {t("soul.groups.actions.files")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => openPanel("memory")}>
          <BrainIcon aria-hidden />
          {t("soul.groups.actions.memory")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
