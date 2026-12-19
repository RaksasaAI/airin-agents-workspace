import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@airin/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@airin/ui/tooltip";
import { cn } from "@airin/ui/utils";
import {
  BookOpen01Icon,
  Building03Icon,
  ComputerIcon,
  Logout03Icon,
  MoonIcon,
  Settings01Icon,
  SparklesIcon,
  Sun01Icon,
  UserIcon,
} from "hugeicons-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { UserContextEditorDialog } from "@/components/UserContextCard";
import { UserProfileDialog } from "@/components/user-profile-dialog";
import { useAppContext } from "@/context/use-app-context";
import { useAuth } from "@/context/use-auth";
import { useLocale } from "@/context/use-locale";
import { useTheme } from "@/context/use-theme";
import { useUiMode } from "@/context/use-ui-mode";
import { useAirinVersionQuery } from "@/hooks/use-app-queries";
import type { MessageKey } from "@/lib/i18n";
import { canAccessOrganizationPage, PAGE_PATHS } from "@/lib/navigation";
import type { Theme } from "@/lib/theme";
import type { UiMode } from "@/lib/ui-mode";

const THEME_OPTIONS: {
  id: Theme;
  label: MessageKey;
  icon: typeof Sun01Icon;
}[] = [
  { icon: Sun01Icon, id: "light", label: "shell2.theme.light" },
  { icon: MoonIcon, id: "dark", label: "shell2.theme.dark" },
  { icon: ComputerIcon, id: "system", label: "shell2.theme.system" },
];

function accountInitials(name: string) {
  const words = name.split(/\s+/).filter(Boolean);

  const letters =
    words.length > 1
      ? `${words[0][0]}${words[1][0]}`
      : (words[0] ?? "?").slice(0, 2);

  return letters.toUpperCase();
}

export function SidebarUserMenu({
  menuSide = "top",
}: {
  /** Where the account menu opens; footer uses `top`. */
  menuSide?: "top" | "right" | "bottom" | "left";
} = {}) {
  const { user, activeOrg, logout, refreshSession } = useAuth();
  const { health } = useAppContext();
  const { theme, setTheme } = useTheme();
  const { uiMode, setUiMode } = useUiMode();
  const { t } = useLocale();

  const uiModeOptions: { id: UiMode; label: string }[] = [
    { id: "owner", label: t("mode.owner") },
    { id: "advanced", label: t("mode.advanced") },
  ];

  const [profileOpen, setProfileOpen] = useState(false);
  const [personalisationOpen, setPersonalisationOpen] = useState(false);
  const version = health?.version?.trim();

  const canCheckUpdates =
    user?.isPlatformAdmin === true && health?.updateCheckEnabled === true;

  const updateAvailable =
    useAirinVersionQuery(canCheckUpdates).data?.updateAvailable === true;

  if (!user) {
    return null;
  }

  const displayName = user.name?.trim() || user.email;

  const initial = (
    user.name?.trim()?.[0] ??
    user.email[0] ??
    "?"
  ).toUpperCase();

  const initials = accountInitials(displayName);

  const trigger = (
    <button
      aria-label={t("shell2.userMenu.accountMenu")}
      className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-sidebar-accent/55 hover:text-foreground"
      type="button"
    >
      <span className="flex size-7 items-center justify-center rounded-full bg-muted font-semibold text-2xs text-foreground">
        {initial}
      </span>
    </button>
  );

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <span className="inline-flex">
              <DropdownMenu>
                <DropdownMenuTrigger render={trigger} />
                <DropdownMenuContent
                  align="end"
                  className="w-64 gap-0 overflow-hidden p-0"
                  side={menuSide}
                  sideOffset={8}
                >
                  <div className="flex items-center gap-2.5 px-3.5 py-3">
                    <span
                      aria-hidden="true"
                      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground text-xs"
                    >
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground text-sm">
                        {displayName}
                      </p>
                      <p className="truncate text-muted-foreground text-xs">
                        {user.email}
                      </p>
                    </div>
                  </div>

                  <div className="h-px bg-border" />

                  <div className="p-1">
                    <DropdownMenuItem
                      className="px-2.5 py-1.5"
                      onClick={() => {
                        setProfileOpen(true);
                      }}
                    >
                      <UserIcon className="size-4 text-muted-foreground" />
                      {t("shell2.userMenu.profile")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="px-2.5 py-1.5"
                      onClick={() => {
                        setPersonalisationOpen(true);
                      }}
                    >
                      <SparklesIcon className="size-4 text-muted-foreground" />
                      {t("shell2.userMenu.personalisation")}
                    </DropdownMenuItem>
                    {canAccessOrganizationPage(
                      user.isPlatformAdmin === true,
                      activeOrg?.role
                    ) && (
                      <DropdownMenuItem
                        className="px-2.5 py-1.5"
                        render={<Link to={PAGE_PATHS.organization} />}
                      >
                        <Building03Icon
                          aria-hidden="true"
                          className="size-4 text-muted-foreground"
                        />
                        {t("owner.organization")}
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      className="px-2.5 py-1.5"
                      render={<Link to={PAGE_PATHS.guide} />}
                    >
                      <BookOpen01Icon
                        aria-hidden="true"
                        className="size-4 text-muted-foreground"
                      />
                      {t("owner.guide")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="px-2.5 py-1.5"
                      render={<Link to={PAGE_PATHS.settings} />}
                    >
                      <Settings01Icon
                        aria-hidden="true"
                        className="size-4 text-muted-foreground"
                      />
                      {t("owner.settings")}
                    </DropdownMenuItem>
                  </div>

                  <div className="h-px bg-border" />

                  <div className="flex items-center justify-between gap-3 px-3.5 py-2">
                    <span className="text-muted-foreground text-sm">
                      {t("shell2.userMenu.mode")}
                    </span>
                    <div
                      aria-label={t("shell2.userMenu.interfaceMode")}
                      className="flex gap-0.5 rounded-md bg-muted p-0.5"
                      role="group"
                    >
                      {uiModeOptions.map((option) => {
                        const selected = uiMode === option.id;

                        return (
                          <button
                            aria-label={option.label}
                            aria-pressed={selected}
                            className={cn(
                              "rounded-sm px-2 py-1 text-muted-foreground text-xs transition-colors hover:text-foreground",
                              selected &&
                                "bg-background text-foreground shadow-sm"
                            )}
                            key={option.id}
                            onClick={() => {
                              setUiMode(option.id);
                            }}
                            type="button"
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 px-3.5 py-2">
                    <span className="text-muted-foreground text-sm">
                      {t("shell2.userMenu.theme")}
                    </span>
                    <div
                      aria-label={t("shell2.userMenu.colorTheme")}
                      className="flex gap-0.5 rounded-md bg-muted p-0.5"
                      role="group"
                    >
                      {THEME_OPTIONS.map((option) => {
                        const Icon = option.icon;
                        const selected = theme === option.id;

                        return (
                          <button
                            aria-label={t(option.label)}
                            aria-pressed={selected}
                            className={cn(
                              "rounded-sm px-2 py-1 text-muted-foreground transition-colors hover:text-foreground",
                              selected &&
                                "bg-background text-foreground shadow-sm"
                            )}
                            key={option.id}
                            onClick={() => {
                              setTheme(option.id);
                            }}
                            type="button"
                          >
                            <Icon
                              aria-hidden="true"
                              className="size-3.5"
                              strokeWidth={1.75}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="h-px bg-border" />

                  <div className="p-1">
                    <DropdownMenuItem
                      className="px-2.5 py-1.5"
                      onClick={() => {
                        void logout();
                      }}
                      variant="destructive"
                    >
                      <Logout03Icon className="size-4" />
                      {t("shell2.userMenu.logout")}
                    </DropdownMenuItem>
                  </div>

                  {version ? (
                    <>
                      <div className="h-px bg-border" />
                      {canCheckUpdates ? (
                        <DropdownMenuItem
                          className="rounded-none px-3.5 py-2 font-mono text-2xs text-muted-foreground tabular-nums"
                          render={<Link to={PAGE_PATHS.settings} />}
                        >
                          Airin {version}
                          {updateAvailable ? (
                            <span className="text-primary">
                              {" "}
                              · {t("shell2.userMenu.updateAvailable")}
                            </span>
                          ) : null}
                        </DropdownMenuItem>
                      ) : (
                        <p className="px-3.5 py-2 font-mono text-2xs text-muted-foreground tabular-nums">
                          Airin {version}
                        </p>
                      )}
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </span>
          }
        />
        <TooltipContent side="right" sideOffset={8}>
          {displayName}
        </TooltipContent>
      </Tooltip>

      <UserProfileDialog
        email={user.email}
        name={user.name ?? ""}
        onOpenChange={setProfileOpen}
        onSaved={({ passwordChanged }) => {
          if (passwordChanged) {
            // Server revoked all sessions and cleared cookies; drop local auth
            // so AuthGuard sends the user to login with the new password.
            void logout();

            return;
          }

          void refreshSession();
        }}
        open={profileOpen}
        phone={user.phone ?? ""}
      />

      <UserContextEditorDialog
        onOpenChange={setPersonalisationOpen}
        open={personalisationOpen}
      />
    </>
  );
}
