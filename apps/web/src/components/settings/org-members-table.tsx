import type { OrgMemberSummary } from "@airin/core/contract";
import { Button } from "@airin/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@airin/ui/dropdown-menu";
import { Spinner } from "@airin/ui/spinner";
import {
  Delete02Icon,
  Edit03Icon,
  MoreHorizontalIcon,
  UserBlock01Icon,
  UserCheck01Icon,
} from "hugeicons-react";
import { intlLocale, t } from "@/lib/i18n";

const CELL = "py-3 align-middle";

/** One formatter per locale: the dashboard language can change at runtime. */
const joinedFormats = new Map<string, Intl.DateTimeFormat>();

function joinedFormat(locale: string): Intl.DateTimeFormat {
  const cached = joinedFormats.get(locale);

  if (cached) {
    return cached;
  }

  const format = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  joinedFormats.set(locale, format);

  return format;
}

function formatJoined(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? ""
    : joinedFormat(intlLocale()).format(date);
}

export function OrgMembersTable({
  members,
  currentUserEmail,
  isLoading,
  updatePending,
  removePending,
  disablePending = false,
  onEdit,
  onRemove,
  onToggleDisabled,
}: {
  members: OrgMemberSummary[];
  currentUserEmail?: string;
  isLoading: boolean;
  updatePending: boolean;
  removePending: boolean;
  disablePending?: boolean;
  /** Without both handlers the table is read-only and has no actions column. */
  onEdit?: (member: OrgMemberSummary) => void;
  onRemove?: (member: OrgMemberSummary) => void;
  /** Platform admins only: disabling an account is install-wide. */
  onToggleDisabled?: (member: OrgMemberSummary) => void;
}) {
  const editable = Boolean(onEdit && onRemove);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 px-4 py-2 text-muted-foreground text-sm">
        <Spinner />
        {t("admin.members.table.loading")}
      </div>
    );
  }

  if (members.length === 0) {
    return (
      <p className="px-4 py-2 text-muted-foreground text-sm">
        {t("admin.members.table.empty")}
      </p>
    );
  }

  return (
    <table
      aria-label={t("admin.members.table.label")}
      className="w-full table-fixed text-sm"
    >
      <thead>
        <tr className="border-border border-b bg-muted/30 text-left text-muted-foreground text-xs">
          <th className="px-4 py-2 font-medium">
            {t("admin.members.table.name")}
          </th>
          <th className="w-20 px-2 py-2 font-medium sm:w-28">
            {t("admin.members.table.role")}
          </th>
          <th className="w-28 px-2 py-2 font-medium sm:w-36">
            {t("admin.members.table.joined")}
          </th>
          {editable ? (
            <th className="w-12 px-2 py-2.5">
              <span className="sr-only">
                {t("admin.members.table.actions")}
              </span>
            </th>
          ) : null}
        </tr>
      </thead>
      <tbody className="divide-y divide-border border-border border-t">
        {members.map((member) => {
          const isSelf = member.email === currentUserEmail;
          const displayName = member.name?.trim() || member.email;

          return (
            <tr key={member.userId}>
              <td className={`${CELL} px-4`}>
                <p className="truncate text-foreground">
                  {displayName}
                  {isSelf ? (
                    <span className="ml-1.5 text-muted-foreground">
                      {t("admin.members.table.you")}
                    </span>
                  ) : null}
                  {member.disabledAt ? (
                    <span className="ml-1.5 rounded-full bg-muted px-2 py-0.5 text-muted-foreground text-xs">
                      {t("admin.common.disabled")}
                    </span>
                  ) : null}
                </p>
                {member.name ? (
                  <p className="truncate text-muted-foreground">
                    {member.email}
                  </p>
                ) : null}
              </td>
              <td className={`${CELL} px-2 capitalize`}>
                {member.role === "admin"
                  ? t("admin.members.role.admin")
                  : t("admin.members.role.member")}
              </td>
              <td className={`${CELL} px-2 text-muted-foreground`}>
                {formatJoined(member.createdAt)}
              </td>
              {editable ? (
                <td className={`${CELL} px-2 text-right`}>
                  {isSelf ? null : (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            aria-label={t("admin.members.table.actionsFor", {
                              name: displayName,
                            })}
                            className="text-muted-foreground"
                            size="icon-sm"
                            type="button"
                            variant="ghost"
                          />
                        }
                      >
                        <MoreHorizontalIcon aria-hidden className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          aria-label={t("admin.members.table.editName", {
                            name: displayName,
                          })}
                          disabled={updatePending}
                          onClick={() => onEdit?.(member)}
                        >
                          <Edit03Icon aria-hidden />
                          {t("admin.common.edit")}
                        </DropdownMenuItem>
                        {onToggleDisabled ? (
                          <DropdownMenuItem
                            aria-label={t(
                              member.disabledAt
                                ? "admin.members.table.enableName"
                                : "admin.members.table.disableName",
                              { name: displayName }
                            )}
                            disabled={disablePending}
                            onClick={() => onToggleDisabled(member)}
                          >
                            {member.disabledAt ? (
                              <UserCheck01Icon aria-hidden />
                            ) : (
                              <UserBlock01Icon aria-hidden />
                            )}
                            {member.disabledAt
                              ? t("admin.members.table.enable")
                              : t("admin.members.table.disable")}
                          </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuItem
                          aria-label={t("admin.members.table.removeName", {
                            name: displayName,
                          })}
                          disabled={removePending}
                          onClick={() => onRemove?.(member)}
                          variant="destructive"
                        >
                          <Delete02Icon aria-hidden />
                          {t("admin.common.remove")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </td>
              ) : null}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
