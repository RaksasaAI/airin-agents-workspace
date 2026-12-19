import type {
  ProfileSummary,
  SoulFileStatus,
  SoulStackFiles,
} from "@airin/core/contract";
import { Button } from "@airin/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@airin/ui/select";
import { Spinner } from "@airin/ui/spinner";
import { cn } from "@airin/ui/utils";
import { ArrowRight01Icon, RefreshIcon } from "hugeicons-react";
import type { ReactNode } from "react";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { SOUL_FILES } from "@/components/soul-tools/soul-files";
import { t } from "@/lib/i18n";

const sectionClass = "rounded-md border border-border bg-card";

export function SoulTabPanel({
  embedded,
  selectedProfile,
  status,
  onOpenFile,
}: {
  embedded: boolean;
  selectedProfile: ProfileSummary | null;
  status: { directory: string; files: SoulFileStatus } | null;
  onOpenFile: (fileKey: keyof SoulStackFiles) => void;
}) {
  return (
    <div className={embedded ? undefined : "min-w-0 p-4 sm:p-5"}>
      {embedded ? null : (
        <div className="mb-5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="type-section-title">
              {selectedProfile?.name ?? t("soul.soulTab.profilePrompt")}
            </h2>
            {selectedProfile?.soulActive ? (
              <span className="scope-badge scope-badge-active">
                {t("soul.soulTab.active")}
              </span>
            ) : null}
          </div>
          <p className="font-medium text-foreground/80 text-sm">
            {t("soul.soulTab.agentPrompt")}
          </p>
          {status ? (
            <p
              className="type-code mt-2 truncate text-muted-foreground"
              title={status.directory}
            >
              {status.directory}
            </p>
          ) : null}
        </div>
      )}

      {embedded ? null : (
        <p className="mb-4 text-muted-foreground text-xs lg:hidden">
          {t("soul.soulTab.tapFile")}
        </p>
      )}

      <ul
        className={
          embedded
            ? "grid gap-2.5 sm:grid-cols-2 [&>li]:overflow-hidden [&>li]:rounded-xl [&>li]:bg-muted/60"
            : "divide-y divide-border overflow-hidden rounded-xl border border-border bg-card"
        }
      >
        {SOUL_FILES.map((file) => (
          <FileStatusListItem
            description={file.description}
            key={file.key}
            label={file.label}
            onClick={() => onOpenFile(file.key)}
            present={status?.files[file.key] ?? false}
          />
        ))}
      </ul>

      {embedded ? null : (
        <div className="type-body mt-5 rounded-md border border-border bg-muted/40 p-3 text-xs lg:hidden dark:bg-muted/30">
          <p className="font-medium text-foreground">
            {t("soul.soulTab.howItWorks")}
          </p>
          <p className="mt-2">{t("soul.soulTab.howItWorksBody")}</p>
        </div>
      )}
    </div>
  );
}

export function SoulTabShell({
  profiles,
  profileId,
  busy,
  refreshing,
  panel,
  onProfileSelect,
  onRefresh,
}: {
  profiles: ProfileSummary[];
  profileId: string | null;
  busy: boolean;
  refreshing: boolean;
  panel: ReactNode;
  onProfileSelect: (profileId: string) => void;
  onRefresh: () => void;
}) {
  return (
    <section className={cn(sectionClass, "overflow-hidden")}>
      <div className="flex flex-wrap items-center gap-3 border-border border-b p-4 lg:hidden">
        <Select
          disabled={busy || refreshing || !profileId}
          onValueChange={(value) => {
            if (value) {
              onProfileSelect(String(value));
            }
          }}
          value={profileId ?? undefined}
        >
          <SelectTrigger
            aria-label={t("soul.soulTab.profile")}
            className="min-w-0 flex-1"
          >
            <SelectValue
              placeholder={t("soul.soulTab.selectProfilePlaceholder")}
            >
              {profiles.find((profile) => profile.id === profileId)?.name}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {profiles.map((profile) => (
              <SelectItem key={profile.id} value={profile.id}>
                <span className="flex items-center gap-2">
                  <ProfileAvatar profile={profile} size="sm" />
                  <span>{profile.name}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            aria-label={t("soul.soulTab.refresh")}
            disabled={busy || refreshing}
            onClick={onRefresh}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            {refreshing ? (
              <Spinner className="size-4" />
            ) : (
              <RefreshIcon aria-hidden className="size-4" />
            )}
          </Button>
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="hidden border-border border-b p-4 lg:block lg:border-r lg:border-b-0">
          <div className="mb-4">
            <h2 className="type-section-title">{t("soul.soulTab.profiles")}</h2>
            <p className="type-body mt-1 text-xs">
              {t("soul.soulTab.profilesHint")}
            </p>
          </div>

          <div className="max-h-[min(40vh,320px)] space-y-2 overflow-y-auto pr-1 lg:max-h-none">
            {profiles.map((profile) => (
              <ScopeButton
                active={profile.id === profileId}
                activeLabel={
                  profile.soulActive ? t("soul.soulTab.active") : undefined
                }
                key={profile.id}
                leading={<ProfileAvatar profile={profile} size="sm" />}
                onClick={() => onProfileSelect(profile.id)}
                subtitle={
                  profile.soulActive
                    ? t("soul.soulTab.soulActive")
                    : t("soul.soulTab.soulInactive")
                }
                title={profile.name}
              />
            ))}
          </div>
        </aside>

        {panel}
      </div>
    </section>
  );
}

function ScopeButton({
  active,
  title,
  subtitle,
  activeLabel,
  leading,
  onClick,
}: {
  active: boolean;
  title: string;
  subtitle: string;
  activeLabel?: string;
  leading?: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      className="scope-item"
      data-active={active || undefined}
      onClick={onClick}
      type="button"
    >
      <div className="flex items-start gap-3">
        {leading}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p
              className={cn(
                "truncate font-medium text-sm",
                active ? "text-primary" : "text-foreground"
              )}
            >
              {title}
            </p>
            {activeLabel ? (
              <span className="scope-badge scope-badge-active">
                {activeLabel}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 truncate text-muted-foreground text-xs">
            {subtitle}
          </p>
        </div>
      </div>
    </button>
  );
}

function FileStatusListItem({
  label,
  description,
  present,
  onClick,
}: {
  label: string;
  description: string;
  present: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        className={cn(
          "group flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[inherit] px-4 py-3 text-left transition",
          "hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
        )}
        onClick={onClick}
        type="button"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-foreground text-sm">
            {label}
          </p>
          <p className="mt-0.5 truncate text-muted-foreground text-xs">
            {description}
          </p>
        </div>

        {!present && (
          <span className="inline-flex shrink-0 items-center rounded-full bg-background px-2.5 py-0.5 font-medium text-muted-foreground text-xs">
            {t("soul.soulTab.missing")}
          </span>
        )}

        <ArrowRight01Icon
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition group-hover:text-muted-foreground"
        />
      </button>
    </li>
  );
}

export function SoulTabPageState({
  message,
  embedded = false,
}: {
  message: string;
  embedded?: boolean;
}) {
  return (
    <div
      className={cn(
        embedded
          ? "flex min-h-48 flex-col items-center justify-center gap-3 text-muted-foreground text-sm"
          : cn(
              sectionClass,
              "flex min-h-64 flex-col items-center justify-center gap-3 p-8 text-muted-foreground text-sm"
            )
      )}
    >
      <Spinner className="size-5" />
      {message}
    </div>
  );
}
