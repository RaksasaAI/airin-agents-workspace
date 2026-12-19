import { Button } from "@airin/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@airin/ui/tooltip";
import { cn } from "@airin/ui/utils";
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Home01Icon,
  Notebook01Icon,
} from "hugeicons-react";
import type { ElementType } from "react";
import { Link, useLocation } from "react-router-dom";
import { GroupRecents } from "@/components/agent-groups/group-recents";
import { OrgSwitcher } from "@/components/OrgSwitcher";
import { SidebarNotifications } from "@/components/SidebarNotifications";
import { RecentChats } from "@/components/SidebarRecentChats";
import { SidebarUserMenu } from "@/components/SidebarUserMenu";
import { useAuth } from "@/context/use-auth";
import { useLocale } from "@/context/use-locale";
import { useUiMode } from "@/context/use-ui-mode";
import { usePrefetchAppData } from "@/hooks/use-app-queries";
import { useAutomationUnreadTotal } from "@/hooks/use-automations";
import { useOrgPlugins } from "@/hooks/use-plugins";
import {
  usePinnedPlugins,
  useSidebarCollapsed,
} from "@/hooks/use-sidebar-collapsed";
import { chatProfileIdFromPath } from "@/lib/chat-history";
import { type MessageKey, t as translate } from "@/lib/i18n";
import {
  enabledPluginNavEntries,
  groupPath,
  groupRouteFromPath,
  type NavItem,
  navHrefForPage,
  PAGE_PATHS,
  pageIdFromPath,
  pathForPage,
  pluginIcon,
  pluginIdFromPath,
  SIDEBAR_PAGE_IDS,
  sidebarPageId,
  visibleNavGroups,
} from "@/lib/navigation";
import type { UiMode } from "@/lib/ui-mode";

export function AppSidebar({
  variant = "shell",
}: {
  /** `drawer` is the copy inside the mobile navigation drawer, where
   * collapsing is pointless because the panel is dismissed instead. */
  variant?: "drawer" | "shell";
}) {
  const location = useLocation();
  const page = sidebarPageId(pageIdFromPath(location.pathname) ?? "chat");
  const groupRoute = groupRouteFromPath(location.pathname);
  const { user, activeOrg } = useAuth();
  const { setUiMode } = useUiMode();
  const { t } = useLocale();
  const prefetchAppData = usePrefetchAppData();
  const { data: automationUnreadTotal = 0 } = useAutomationUnreadTotal();

  const { collapsed: shellCollapsed, toggle } = useSidebarCollapsed({
    shortcut: variant === "shell",
  });

  const collapsed = variant === "shell" && shellCollapsed;

  const items = visibleNavGroups({
    isPlatformAdmin: user?.isPlatformAdmin === true,
    orgRole: activeOrg?.role,
  })
    .flatMap((group) => group.items)
    .filter((item) => SIDEBAR_PAGE_IDS.includes(item.id));

  const { data: orgPlugins = [] } = useOrgPlugins();
  const { pinned } = usePinnedPlugins();
  const pinnedIds = new Set(pinned);

  // Built from the enabled list, so a pin hides while its plugin is off.
  const pinnedPlugins = enabledPluginNavEntries(orgPlugins).filter((entry) =>
    pinnedIds.has(entry.pluginId)
  );

  const activePluginId = pluginIdFromPath(location.pathname);

  const onPinnedPlugin = pinnedPlugins.some(
    (entry) => entry.pluginId === activePluginId
  );

  return (
    <aside
      aria-label={t("shell.sidebar.mainNav")}
      className={cn(
        "sidebar-shell flex h-full shrink-0 flex-col overflow-hidden border-border/50 border-r",
        variant === "drawer" && "w-full border-r-0"
      )}
      data-collapsed={collapsed || undefined}
    >
      <SidebarHeader
        collapsed={collapsed}
        collapsible={variant === "shell"}
        onToggle={toggle}
      />
      <nav className="flex min-h-0 flex-1 flex-col">
        <div className="sidebar-nav-group-items shrink-0">
          {items.map((item) => (
            <SidebarNavButton
              active={
                item.id === "customize"
                  ? !onPinnedPlugin &&
                    (page === "customize" || !SIDEBAR_PAGE_IDS.includes(page))
                  : item.id === "chat"
                    ? groupRoute
                      ? !groupRoute.sessionId
                      : page === "chat" &&
                        !chatProfileIdFromPath(location.pathname)
                    : item.id === "groups"
                      ? location.pathname === PAGE_PATHS.groups
                      : item.id === page
              }
              badge={
                item.id === "automations" ? automationUnreadTotal : undefined
              }
              collapsed={collapsed}
              icon={item.icon}
              item={item}
              key={item.id}
              onPrefetch={
                item.id === "automations" ? prefetchAppData : undefined
              }
              to={
                item.id === "chat" && groupRoute
                  ? groupPath(groupRoute.groupId)
                  : navHrefForPage(
                      item.id,
                      chatProfileIdFromPath(location.pathname)
                    )
              }
            />
          ))}
          {pinnedPlugins.map((entry) => (
            <SidebarNavButton
              active={entry.pluginId === activePluginId}
              collapsed={collapsed}
              icon={pluginIcon(entry.pluginId)}
              item={{
                description: entry.label,
                icon: pluginIcon(entry.pluginId),
                id: "plugins",
                label: entry.label,
              }}
              key={entry.pluginId}
              to={entry.href}
            />
          ))}
        </div>
        {collapsed ? null : groupRoute ? (
          <GroupRecents groupId={groupRoute.groupId} key={groupRoute.groupId} />
        ) : (
          <RecentChats />
        )}
      </nav>
      <SidebarNotifications collapsed={collapsed} />
      <AppSidebarFooter
        collapsed={collapsed}
        orgName={activeOrg?.name}
        pathname={location.pathname}
        setUiMode={setUiMode}
        t={t}
      />
    </aside>
  );
}

function AppSidebarFooter({
  collapsed,
  orgName,
  pathname,
  setUiMode,
  t,
}: {
  collapsed: boolean;
  orgName: string | undefined;
  pathname: string;
  setUiMode: (mode: UiMode) => void;
  t: (key: MessageKey) => string;
}) {
  const vaultActive = pathname.startsWith(PAGE_PATHS.vault);

  return (
    <div
      className={cn(
        "shrink-0 border-border/50 border-t",
        collapsed
          ? "flex flex-col items-center gap-1 px-1 py-2"
          : "px-2 pt-2 pb-3"
      )}
    >
      {collapsed ? (
        <>
          <Tooltip>
            <TooltipTrigger
              render={
                <Link
                  aria-label={t("owner.vault")}
                  className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-background/70 hover:text-foreground"
                  to={pathForPage("vault")}
                />
              }
            >
              <Notebook01Icon aria-hidden="true" className="size-4" />
            </TooltipTrigger>
            <TooltipContent side="right">{t("owner.vault")}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  aria-label={t("mode.owner")}
                  className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-background/70 hover:text-foreground"
                  onClick={() => setUiMode("owner")}
                  type="button"
                />
              }
            >
              <Home01Icon aria-hidden="true" className="size-4" />
            </TooltipTrigger>
            <TooltipContent side="right">{t("mode.owner")}</TooltipContent>
          </Tooltip>
          <SidebarUserMenu />
        </>
      ) : (
        <>
          <Link
            aria-current={vaultActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
              vaultActive
                ? "bg-background font-medium text-foreground shadow-sm"
                : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
            )}
            to={pathForPage("vault")}
          >
            <Notebook01Icon aria-hidden="true" className="size-4 shrink-0" />
            {t("owner.vault")}
          </Link>
          <button
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-muted-foreground text-sm transition-colors hover:bg-background/70 hover:text-foreground"
            onClick={() => setUiMode("owner")}
            type="button"
          >
            <Home01Icon aria-hidden="true" className="size-4 shrink-0" />
            {t("mode.owner")}
          </button>
          <div className="mt-2 flex items-center justify-between gap-2 px-2">
            <p className="truncate text-muted-foreground text-xs">
              {orgName ?? t("owner.organization")}
            </p>
            <SidebarUserMenu />
          </div>
        </>
      )}
    </div>
  );
}

function SidebarHeader({
  collapsed,
  collapsible,
  onToggle,
}: {
  collapsed: boolean;
  collapsible: boolean;
  onToggle: () => void;
}) {
  if (collapsed) {
    return (
      <div className="app-shell-header">
        <CollapsedOrgExpandControl onExpand={onToggle} />
      </div>
    );
  }

  return (
    <div className="app-shell-header">
      <div className="flex min-w-0 flex-1">
        <OrgSwitcher collapsed={false} />
      </div>
      {collapsible ? <SidebarCollapseButton onToggle={onToggle} /> : null}
    </div>
  );
}

function CollapsedOrgExpandControl({ onExpand }: { onExpand: () => void }) {
  return (
    <div className="flex flex-col items-center gap-1 self-center">
      <OrgSwitcher collapsed />
      <Button
        aria-label={translate("shell.sidebar.expand")}
        className="size-9 shrink-0 rounded-md p-0 text-muted-foreground hover:bg-sidebar-accent/55 hover:text-foreground"
        onClick={onExpand}
        title={translate("shell.sidebar.expand")}
        type="button"
        variant="ghost"
      >
        <ArrowRight01Icon className="size-4" strokeWidth={1.75} />
      </Button>
    </div>
  );
}

function unreadRunsLabel(label: string, count: number): string {
  return translate(
    count === 1
      ? "shell.sidebar.unreadRunsOne"
      : "shell.sidebar.unreadRunsOther",
    { count, label }
  );
}

function SidebarCollapseButton({ onToggle }: { onToggle: () => void }) {
  return (
    <Button
      aria-expanded
      aria-label={translate("shell.sidebar.collapse")}
      className="shrink-0 self-center text-muted-foreground hover:text-foreground"
      onClick={onToggle}
      size="icon-sm"
      title={translate("shell.sidebar.collapse")}
      type="button"
      variant="ghost"
    >
      <ArrowLeft01Icon className="size-4" strokeWidth={1.75} />
    </Button>
  );
}

function SidebarNavButton({
  item,
  icon,
  active,
  collapsed,
  to,
  onPrefetch,
  badge,
  className,
}: {
  item: NavItem;
  icon: ElementType;
  active: boolean;
  collapsed: boolean;
  to: string;
  onPrefetch?: () => void;
  badge?: number;
  className?: string;
}) {
  const link = (
    <SidebarNavLink
      active={active}
      badge={badge}
      className={className}
      collapsed={collapsed}
      icon={icon}
      item={item}
      onPrefetch={onPrefetch}
      to={to}
    />
  );

  if (!collapsed) {
    return link;
  }

  return (
    <Tooltip>
      <TooltipTrigger render={link} />
      <TooltipContent side="right" sideOffset={8}>
        {badge && badge > 0
          ? translate("shell.sidebar.unreadTooltip", {
              count: badge,
              label: item.label,
            })
          : item.label}
      </TooltipContent>
    </Tooltip>
  );
}

function SidebarNavLink({
  item,
  icon: Icon,
  active,
  collapsed,
  to,
  onPrefetch,
  badge,
  className,
}: {
  item: NavItem;
  icon: ElementType;
  active: boolean;
  collapsed: boolean;
  to: string;
  onPrefetch?: () => void;
  badge?: number;
  className?: string;
}) {
  const showBadge = Boolean(badge && badge > 0);
  const badgeLabel = badge && badge > 99 ? "99+" : String(badge ?? "");

  return (
    <Link
      aria-current={active ? "page" : undefined}
      aria-label={
        showBadge ? unreadRunsLabel(item.label, badge ?? 0) : item.label
      }
      className={cn(
        "sidebar-nav-link",
        collapsed && "sidebar-nav-link--collapsed",
        className
      )}
      data-active={active || undefined}
      onFocus={onPrefetch}
      onMouseEnter={onPrefetch}
      title={collapsed ? undefined : item.description}
      to={to}
    >
      <span className="relative shrink-0">
        <Icon
          aria-hidden="true"
          className="sidebar-nav-icon"
          strokeWidth={1.75}
        />
        {showBadge && collapsed ? (
          <span
            aria-hidden
            className="absolute top-0 right-0 inline-flex h-[18px] min-w-[18px] translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-sidebar bg-primary px-1.5 font-bold text-2xs text-primary-foreground tabular-nums leading-none shadow-sm"
          >
            {badgeLabel}
          </span>
        ) : null}
      </span>
      <span className="sidebar-nav-label truncate">{item.label}</span>
      {showBadge && !collapsed ? (
        <span
          aria-hidden
          className="sidebar-nav-label ml-auto inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-primary px-1 font-medium text-[10px] text-primary-foreground tabular-nums leading-none"
        >
          {badgeLabel}
        </span>
      ) : null}
    </Link>
  );
}
