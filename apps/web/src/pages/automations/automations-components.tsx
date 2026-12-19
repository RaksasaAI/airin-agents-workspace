import type {
  AutomationDelivery,
  AutomationRunRecord,
  AutomationRunStatus,
  AutomationToolLimit,
  AutomationTrigger,
  ProfileSummary,
  StoredAutomation,
} from "@airin/core/contract";
import { MAX_SESSION_SEARCH_LENGTH } from "@airin/core/contract";
import { Button } from "@airin/ui/button";
import { Checkbox } from "@airin/ui/checkbox";
import { Command, CommandItem, CommandList } from "@airin/ui/command";
import { DialogOverlay, DialogTitle } from "@airin/ui/dialog";
import { Input } from "@airin/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTrigger,
} from "@airin/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@airin/ui/select";
import { Spinner } from "@airin/ui/spinner";
import { Switch } from "@airin/ui/switch";
import { Textarea } from "@airin/ui/textarea";
import { cn } from "@airin/ui/utils";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  ArrowDown01Icon,
  Cancel01Icon,
  CancelCircleIcon,
  CheckmarkCircle01Icon,
  Copy01Icon,
  Delete02Icon,
  Loading03Icon,
  Search01Icon,
  TestTube01Icon,
} from "hugeicons-react";
import { type ReactNode, useContext, useMemo, useState } from "react";
import { ChatMessageList } from "@/components/chat/chat-message-list";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { SaveRegressionCaseDialog } from "@/components/regression-cases";
import { TimezoneSelect } from "@/components/TimezoneSelect";
import { AuthContext } from "@/context/auth-context-shared";
import { ChatAttachmentPanelProvider } from "@/context/chat-attachment-panel-context";
import { useChatAttachmentPanel } from "@/context/use-chat-attachment-panel";
import { useAutomationRunTranscriptQuery } from "@/hooks/use-automations";
import { useUserTimezone } from "@/hooks/use-timezones";
import {
  formatFutureRelativeTime,
  formatSessionRelativeTime,
  formatSessionTimestamp,
} from "@/lib/chat-history";
import { formatError } from "@/lib/client";
import { type MessageKey, t } from "@/lib/i18n";
import { canAccessIntegrationsPage } from "@/lib/navigation";
import {
  automationRunMessages,
  formatRunDuration,
  HOURLY_INTERVALS,
  previewAutomationSchedule,
  readSchedulePreset,
  runPreviewText,
  schedulePresetTrigger,
  summarizeAutomationListMeta,
} from "@/pages/automations/automations-page.shared";

export function AutomationListItem({
  automation,
  selected,
  unreadCount,
  busy,
  running,
  onSelect,
  onDelete,
}: {
  automation: StoredAutomation;
  selected: boolean;
  unreadCount: number;
  busy: boolean;
  running: boolean;
  onSelect: () => void;
  onDelete: (automation: StoredAutomation) => void;
}) {
  return (
    <div
      className={cn(
        "group flex w-full items-start gap-2 transition-colors",
        selected
          ? "bg-muted dark:bg-muted/50"
          : "focus-within:bg-muted/25 hover:bg-muted/25"
      )}
    >
      <button
        aria-current={selected ? "true" : undefined}
        className="flex min-w-0 flex-1 items-start gap-3 px-3 py-3 text-left focus-visible:outline-none"
        onClick={onSelect}
        type="button"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            {unreadCount > 0 ? (
              <span
                aria-label={t(
                  unreadCount === 1
                    ? "studio.automations.unreadRunsOne"
                    : "studio.automations.unreadRunsOther",
                  { count: unreadCount }
                )}
                className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-primary px-1 font-medium text-[10px] text-primary-foreground tabular-nums leading-none"
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            ) : null}
            <p className="truncate font-medium text-foreground text-sm">
              {automation.name}
            </p>
          </div>
          <p className="truncate text-muted-foreground text-xs">
            {summarizeAutomationListMeta(automation)}
          </p>
          <div className="flex items-center gap-2">
            {running ? (
              <Spinner aria-hidden className="size-3 text-primary" />
            ) : (
              <AutomationStateDot enabled={automation.enabled} />
            )}
            <p className="text-2xs text-muted-foreground">
              {running
                ? t("studio.automations.running")
                : automation.nextRunAt
                  ? t("studio.automations.nextAt", {
                      time: formatFutureRelativeTime(automation.nextRunAt),
                    })
                  : automation.lastRunAt
                    ? t("studio.automations.lastAt", {
                        time: formatSessionRelativeTime(automation.lastRunAt),
                      })
                    : t("studio.automations.noRunsYet")}
            </p>
          </div>
        </div>
      </button>

      <Button
        aria-label={t("studio.automations.deleteName", {
          name: automation.name,
        })}
        className="mt-2 mr-2 shrink-0 text-destructive opacity-0 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
        disabled={busy}
        onClick={() => onDelete(automation)}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <Delete02Icon aria-hidden className="size-3.5" />
      </Button>
    </div>
  );
}

export function AutomationListSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label={t("studio.automations.loadingAutomations")}
      className="min-h-[12rem] space-y-2 px-2 pb-2"
    >
      {Array.from({ length: 5 }).map((_, index) => (
        <div
          className="flex items-start gap-3 rounded-md px-3 py-3"
          key={index}
        >
          <div className="mt-0.5 size-4 shrink-0 animate-pulse rounded bg-muted/50" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-2/3 animate-pulse rounded bg-muted/50" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-muted/40" />
            <div className="h-3 w-14 animate-pulse rounded bg-muted/35" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AutomationSearch({
  value,
  disabled,
  onChange,
  onClear,
}: {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onClear: () => void;
}) {
  return (
    <div className="relative">
      {value ? (
        <button
          aria-label={t("studio.automations.clearSearch")}
          className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground"
          onClick={onClear}
          type="button"
        >
          <Cancel01Icon aria-hidden className="size-4" />
        </button>
      ) : (
        <Search01Icon
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
      )}
      <Input
        aria-label={t("studio.automations.searchAutomations")}
        className="border-border/60 bg-white pr-8 pl-2 shadow-none focus-visible:border-border/60 focus-visible:ring-0"
        disabled={disabled}
        maxLength={MAX_SESSION_SEARCH_LENGTH}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            onClear();
          }
        }}
        placeholder={t("studio.automations.searchAutomations")}
        value={value}
      />
    </div>
  );
}

const TIME_OPTIONS = Array.from({ length: 96 }, (_, index) => {
  const hour = Math.floor(index / 4);
  const minute = String((index % 4) * 15).padStart(2, "0");

  return {
    label: `${hour % 12 || 12}:${minute}${hour < 12 ? "am" : "pm"}`,
    value: `${String(hour).padStart(2, "0")}:${minute}`,
  };
});

function hoursLabel(hours: string) {
  return hours === "1"
    ? t("studio.automations.hourOne")
    : t("studio.automations.hoursOther", { hours });
}

const WEEKDAYS: MessageKey[] = [
  "studio.automations.sunday",
  "studio.automations.monday",
  "studio.automations.tuesday",
  "studio.automations.wednesday",
  "studio.automations.thursday",
  "studio.automations.friday",
  "studio.automations.saturday",
];

function weekdayLabel(weekday: string): string {
  return t(WEEKDAYS[Number(weekday)] ?? "studio.automations.sunday");
}

/** Text under "How often?" for a one-off run or a raw cron schedule. */
function customScheduleText(trigger: AutomationTrigger): string {
  if (trigger.type === "runAt") {
    return t("studio.automations.onceAt", { at: trigger.at });
  }

  return t("studio.automations.customScheduleCron", {
    cron: trigger.type === "schedule" ? trigger.cron : "",
  });
}

/** What the chosen agent has, by the ids a tool limit stores. */
export type AutomationToolOptions = {
  [Key in keyof AutomationToolLimit]: Array<{ id: string; label: string }>;
};

export function AutomationEditorForm({
  automation,
  busy,
  onChange,
  profiles,
  savedTrigger,
  toolOptions,
}: {
  automation: StoredAutomation;
  busy: boolean;
  onChange: (patch: Partial<StoredAutomation>) => void;
  profiles: ProfileSummary[];
  savedTrigger?: AutomationTrigger;
  toolOptions?: AutomationToolOptions;
}) {
  const scheduleTrigger =
    automation.trigger.type === "schedule" ? automation.trigger : null;

  return (
    <div className="grid gap-6">
      <Field label={t("studio.automations.fieldName")}>
        <Input
          aria-label={t("studio.automations.fieldName")}
          className="h-auto rounded-none border-transparent px-0 py-1 font-semibold text-xl shadow-none md:text-xl"
          data-field="name"
          disabled={busy}
          onChange={(event) => onChange({ name: event.target.value })}
          value={automation.name}
        />
      </Field>
      <Field label={t("studio.automations.fieldAssistant")}>
        <Select
          disabled={busy}
          onValueChange={(value) => {
            const profileId = String(value);

            if (profileId) {
              onChange({ profileId });
            }
          }}
          value={automation.profileId}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder={t("studio.automations.selectProfile")}>
              {
                profiles.find((profile) => profile.id === automation.profileId)
                  ?.name
              }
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
      </Field>
      <Field label={t("studio.automations.whatShouldItDo")}>
        <Textarea
          aria-label={t("studio.automations.whatShouldItDo")}
          className="min-h-24 resize-y rounded-xl p-3 text-sm leading-relaxed"
          disabled={busy}
          onChange={(event) => onChange({ prompt: event.target.value })}
          value={automation.prompt}
        />
      </Field>
      <AutomationScheduleFields
        automation={automation}
        busy={busy}
        onChange={onChange}
        savedTrigger={savedTrigger}
      />
      <DeliverySettingsFields
        busy={busy}
        delivery={automation.delivery}
        onChange={(delivery) => onChange({ delivery })}
      />
      {toolOptions ? (
        <ToolLimitFields
          busy={busy}
          limit={automation.toolLimit}
          onChange={(toolLimit) => onChange({ toolLimit })}
          options={toolOptions}
        />
      ) : null}
      <details className="group border-border border-t pt-3">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold sm:min-h-10 [&::-webkit-details-marker]:hidden">
          {t("studio.automations.moreOptions")}
          <ArrowDown01Icon
            aria-hidden
            className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="grid gap-4 pt-3">
          <Field label={t("studio.automations.notes")}>
            <Input
              disabled={busy}
              onChange={(event) =>
                onChange({ description: event.target.value })
              }
              value={automation.description}
            />
          </Field>

          {scheduleTrigger ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("studio.automations.advancedSchedule")}>
                <Input
                  disabled={busy}
                  onChange={(event) =>
                    onChange({
                      trigger: {
                        cron: event.target.value,
                        timezone: scheduleTrigger.timezone,
                        type: "schedule",
                      },
                    })
                  }
                  value={scheduleTrigger.cron}
                />
              </Field>
              <Field label={t("studio.automations.timezone")}>
                <TimezoneSelect
                  allowAccountDefault
                  disabled={busy}
                  onValueChange={(timezone) =>
                    onChange({
                      trigger: {
                        cron: scheduleTrigger.cron,
                        timezone,
                        type: "schedule",
                      },
                    })
                  }
                  value={scheduleTrigger.timezone}
                />
              </Field>
            </div>
          ) : null}
          <div>
            {automation.delivery ? (
              <Field label={t("studio.automations.notifyOn")}>
                <Select
                  disabled={busy}
                  onValueChange={(value) => {
                    const notifyValues: NonNullable<
                      AutomationDelivery["notifyOn"]
                    >[] = ["success", "failure", "both"];

                    const notifyOn = notifyValues.find(
                      (notifyValue) => notifyValue === String(value)
                    );

                    if (notifyOn && automation.delivery) {
                      onChange({
                        delivery: { ...automation.delivery, notifyOn },
                      });
                    }
                  }}
                  value={automation.delivery.notifyOn ?? "success"}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="success">
                      {t("studio.automations.successfulRuns")}
                    </SelectItem>
                    <SelectItem value="failure">
                      {t("studio.automations.failedRuns")}
                    </SelectItem>
                    <SelectItem value="both">
                      {t("studio.automations.successAndFailure")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            ) : null}
          </div>
        </div>
      </details>
    </div>
  );
}

function AutomationScheduleFields({
  automation,
  busy,
  onChange,
  savedTrigger,
}: {
  automation: StoredAutomation;
  busy: boolean;
  onChange: (patch: Partial<StoredAutomation>) => void;
  savedTrigger?: AutomationTrigger;
}) {
  const scheduleTrigger =
    automation.trigger.type === "schedule" ? automation.trigger : null;

  const preset = readSchedulePreset(automation.trigger);

  const frequency =
    automation.trigger.type === "manual" ||
    automation.trigger.type === "webhook"
      ? automation.trigger.type
      : (preset?.frequency ?? "custom");

  return (
    <>
      <fieldset className="min-w-0 space-y-2">
        <legend className="mb-2 font-semibold text-sm">
          {t("studio.automations.howOften")}
        </legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["manual", "studio.automations.freqManual"],
              ["hourly", "studio.automations.freqHourly"],
              ["daily", "studio.automations.freqDaily"],
              ["weekdays", "studio.automations.freqWeekdays"],
              ["weekly", "studio.automations.freqWeekly"],
              ["monthly", "studio.automations.freqMonthly"],
              ["webhook", "studio.automations.freqWebhook"],
            ] as const
          ).map(([value, label]) => (
            <Button
              aria-pressed={frequency === value}
              className="h-auto min-h-9 rounded-full px-3 py-1 aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:text-foreground aria-pressed:ring-1 aria-pressed:ring-primary sm:min-h-8"
              disabled={busy}
              key={value}
              onClick={() =>
                onChange({
                  trigger: schedulePresetTrigger(value, automation.trigger),
                })
              }
              type="button"
              variant="outline"
            >
              {t(label)}
            </Button>
          ))}
        </div>
        {preset?.frequency === "weekly" && scheduleTrigger ? (
          <Field label={t("studio.automations.onDay")}>
            <Select
              disabled={busy}
              onValueChange={(value) =>
                onChange({
                  trigger: {
                    ...scheduleTrigger,
                    cron: `${preset.minute} ${preset.hour} * * ${value}`,
                  },
                })
              }
              value={preset.weekday}
            >
              <SelectTrigger className="w-full">
                <SelectValue>{weekdayLabel(preset.weekday)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {WEEKDAYS.map((day, index) => (
                  <SelectItem key={day} value={String(index)}>
                    {t(day)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : null}
        {preset?.frequency === "hourly" && scheduleTrigger ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("studio.automations.every")}>
              <Select
                disabled={busy}
                onValueChange={(value) =>
                  onChange({
                    trigger: {
                      ...scheduleTrigger,
                      cron: `${preset.minute} ${value === "1" ? "*" : `*/${value}`} * * *`,
                    },
                  })
                }
                value={preset.everyHours}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{hoursLabel(preset.everyHours)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {HOURLY_INTERVALS.map((hours) => (
                    <SelectItem key={hours} value={hours}>
                      {hoursLabel(hours)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t("studio.automations.atMinute")}>
              <Select
                disabled={busy}
                onValueChange={(value) =>
                  onChange({
                    trigger: {
                      ...scheduleTrigger,
                      cron: `${value} ${preset.hour} * * *`,
                    },
                  })
                }
                value={preset.minute}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>:{preset.minute.padStart(2, "0")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 60 }, (_, index) => (
                    <SelectItem key={index} value={String(index)}>
                      :{String(index).padStart(2, "0")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
        ) : null}
        {preset?.frequency === "monthly" && scheduleTrigger ? (
          <Field label={t("studio.automations.dayOfMonth")}>
            <Select
              disabled={busy}
              onValueChange={(value) =>
                onChange({
                  trigger: {
                    ...scheduleTrigger,
                    cron: `${preset.minute} ${preset.hour} ${value} * *`,
                  },
                })
              }
              value={preset.day}
            >
              <SelectTrigger className="w-full">
                <SelectValue>{preset.day}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 31 }, (_, index) => (
                  <SelectItem key={index + 1} value={String(index + 1)}>
                    {index + 1}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : null}
        {savedTrigger?.type === "webhook" &&
        automation.trigger.type !== "webhook" ? (
          <p
            className="text-pretty text-amber-700 text-xs dark:text-amber-400"
            role="alert"
          >
            {t("studio.automations.webhookSecretWarning")}
          </p>
        ) : null}
        {frequency === "custom" ? (
          <p className="text-muted-foreground text-sm">
            {customScheduleText(automation.trigger)}
          </p>
        ) : null}
      </fieldset>
      <AutomationTimeFields
        automation={automation}
        busy={busy}
        onChange={onChange}
      />
      <AutomationNextRun automation={automation} />
    </>
  );
}

function AutomationNextRun({ automation }: { automation: StoredAutomation }) {
  const { data: userTimezone, isError } = useUserTimezone();

  if (
    automation.trigger.type === "manual" ||
    automation.trigger.type === "webhook"
  ) {
    return null;
  }

  const timezone = automation.trigger.timezone ?? userTimezone;
  let label = t("studio.automations.turnedOffLabel");

  if (automation.enabled) {
    label = isError
      ? t("studio.automations.timezoneUnavailable")
      : t("studio.automations.loadingTimezone");

    if (timezone) {
      label =
        previewAutomationSchedule(automation.trigger, timezone) ??
        t("studio.automations.noUpcomingRun");
    }
  }

  return (
    <p
      aria-live="polite"
      className="rounded-lg bg-muted/40 px-3 py-2 text-muted-foreground text-sm"
    >
      {t("studio.automations.nextRunLabel")}{" "}
      <span className="font-semibold text-foreground">{label}</span>
    </p>
  );
}

function AutomationTimeFields({
  automation,
  busy,
  onChange,
}: {
  automation: StoredAutomation;
  busy: boolean;
  onChange: (patch: Partial<StoredAutomation>) => void;
}) {
  const preset = readSchedulePreset(automation.trigger);

  const scheduleTrigger =
    automation.trigger.type === "schedule" ? automation.trigger : null;

  const [pickingTime, setPickingTime] = useState(false);

  const timeValue = preset
    ? `${preset.hour.padStart(2, "0")}:${preset.minute.padStart(2, "0")}`
    : "";

  const customTime = preset && !["07:00", "12:00", "18:00"].includes(timeValue);

  function changeTime(value: string) {
    if (!(value && preset && scheduleTrigger)) {
      return;
    }

    const [hour, minute] = value.split(":");

    onChange({
      trigger: {
        ...scheduleTrigger,
        cron: `${Number(minute)} ${Number(hour)} ${preset.day} * ${preset.weekday}`,
      },
    });
  }

  return (
    <>
      {preset && preset.frequency !== "hourly" ? (
        <fieldset className="min-w-0">
          <legend className="mb-2 font-semibold text-sm">
            {t("studio.automations.whatTime")}
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                [
                  "07:00",
                  "studio.automations.morning",
                  "studio.automations.morningTime",
                ],
                [
                  "12:00",
                  "studio.automations.midday",
                  "studio.automations.middayTime",
                ],
                [
                  "18:00",
                  "studio.automations.evening",
                  "studio.automations.eveningTime",
                ],
              ] as const
            ).map(([value, label, time]) => (
              <Button
                aria-label={t(label)}
                aria-pressed={!customTime && timeValue === value}
                className="h-auto min-h-11 flex-col items-start gap-0 rounded-lg px-3 py-1.5 text-left aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:text-foreground aria-pressed:ring-1 aria-pressed:ring-primary"
                disabled={busy}
                key={value}
                onClick={() => {
                  setPickingTime(false);
                  changeTime(value);
                }}
                type="button"
                variant="outline"
              >
                <span>{t(label)}</span>
                <span className="font-normal text-muted-foreground text-xs">
                  {t(time)}
                </span>
              </Button>
            ))}
            <Popover onOpenChange={setPickingTime} open={pickingTime}>
              <PopoverTrigger
                render={
                  <Button
                    aria-label={t("studio.automations.pickTime")}
                    aria-pressed={Boolean(customTime)}
                    className="h-auto min-h-11 flex-col items-start gap-0 rounded-lg border-dashed px-3 py-1.5 text-left aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:ring-1 aria-pressed:ring-primary"
                    disabled={busy}
                    type="button"
                    variant="outline"
                  />
                }
              >
                <span>{t("studio.automations.pickTime")}</span>
                <span className="font-normal text-muted-foreground text-xs">
                  {customTime ? timeValue : t("studio.automations.anyTime")}
                </span>
              </PopoverTrigger>
              <PopoverContent align="end" className="min-w-48 rounded-2xl p-4">
                <PopoverHeader title={t("studio.automations.pickTime")} />
                <Input
                  aria-label={t("studio.automations.runTime")}
                  className="h-11 rounded-xl tabular-nums"
                  disabled={busy}
                  onChange={(event) => changeTime(event.target.value)}
                  type="time"
                  value={timeValue}
                />
                <Command
                  aria-label={t("studio.automations.timeOptions")}
                  className="mt-3 h-auto rounded-none! p-0"
                  defaultValue={timeValue}
                  shouldFilter={false}
                  tabIndex={0}
                >
                  <CommandList
                    aria-label={t("studio.automations.timeOptions")}
                    className="max-h-60"
                  >
                    {TIME_OPTIONS.map((option) => (
                      <CommandItem
                        className="min-h-10 rounded-none px-3 tabular-nums"
                        data-checked={option.value === timeValue}
                        disabled={busy}
                        key={option.value}
                        onSelect={() => {
                          changeTime(option.value);
                          setPickingTime(false);
                        }}
                        value={option.value}
                      >
                        {option.label}
                      </CommandItem>
                    ))}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
        </fieldset>
      ) : null}
    </>
  );
}

export function AutomationPanelPlaceholder({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
      {children}
    </div>
  );
}

export function AutomationDetailSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label={t("studio.automations.loadingAutomation")}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="mb-5 flex shrink-0 flex-col gap-4 sm:flex-row sm:justify-between">
        <div className="flex-1 space-y-2">
          <div className="h-5 w-48 animate-pulse rounded bg-muted/50" />
          <div className="h-10 animate-pulse rounded bg-muted/40" />
          <div className="h-3 w-64 animate-pulse rounded bg-muted/35" />
        </div>
        <div className="hidden h-9 gap-2 lg:flex">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              className="h-7 w-20 animate-pulse rounded-md bg-muted/40"
              key={index}
            />
          ))}
        </div>
      </div>
      <div className="mb-5 h-9 animate-pulse rounded-md bg-muted/30 lg:hidden" />
      <div className="flex min-h-0 flex-1 flex-col border-border border-t pt-5">
        <div className="mb-4 h-10 shrink-0">
          <div className="h-4 w-28 animate-pulse rounded bg-muted/50" />
          <div className="mt-2 h-3 w-20 animate-pulse rounded bg-muted/35" />
        </div>
        <ListSkeleton rows={3} />
      </div>
    </div>
  );
}

const AUTOMATION_IDEAS: MessageKey[] = [
  "studio.automations.idea1",
  "studio.automations.idea2",
  "studio.automations.idea3",
  "studio.automations.idea4",
];

export function AutomationExample({
  onUse,
}: {
  onUse: (draft: string) => void;
}) {
  const [text, setText] = useState("");
  const task = text.trim();

  return (
    <form
      className="flex w-full max-w-3xl flex-col gap-5 text-left"
      onSubmit={(event) => {
        event.preventDefault();

        if (task) {
          onUse(`Create an automation. ${task}`);
        }
      }}
    >
      <label
        className="text-center font-semibold text-2xl text-foreground"
        htmlFor="automation-idea"
      >
        {t("studio.automations.whatHelp")}
      </label>
      <Textarea
        className="min-h-28 px-4 py-3 text-base"
        id="automation-idea"
        onChange={(event) => setText(event.target.value)}
        placeholder={t("studio.automations.ideaPlaceholder")}
        value={text}
      />
      <div className="flex flex-col gap-2">
        <p className="font-medium text-muted-foreground text-sm">
          {t("studio.automations.orTapIdea")}
        </p>
        {AUTOMATION_IDEAS.map((idea) => (
          <button
            className="rounded-lg border border-border bg-muted/30 px-4 py-3 text-left text-foreground text-sm transition-colors hover:bg-muted"
            key={idea}
            onClick={() => setText(t(idea))}
            type="button"
          >
            {t(idea)}
          </button>
        ))}
      </div>
      <Button disabled={!task} size="lg" type="submit">
        {t("studio.automations.continue")}
      </Button>
    </form>
  );
}

function RunHistoryRow({
  run,
  maxDurationMs,
  onSelect,
}: {
  run: AutomationRunRecord;
  maxDurationMs: number;
  onSelect: (runId: string) => void;
}) {
  const durationMs = runDurationMs(run);

  return (
    <li className="flex min-w-0 items-center gap-2 py-3">
      <DialogPrimitive.Trigger
        aria-label={t("studio.automations.openRunFrom", {
          time: formatSessionTimestamp(run.startedAt),
        })}
        className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
        onClick={() => onSelect(run.id)}
        title={`${runStatusLabel(run.status)} · ${formatSessionTimestamp(run.startedAt)}`}
      >
        {run.status === "running" ? (
          <RunStatusIcon status={run.status} />
        ) : (
          <span
            aria-label={runStatusLabel(run.status)}
            className={cn(
              "size-2 shrink-0 rounded-full",
              run.status === "failed"
                ? "bg-destructive"
                : "bg-emerald-600 dark:bg-emerald-400"
            )}
            role="img"
          />
        )}
        {run.read === false ? (
          <span
            aria-label={t("studio.automations.unread")}
            className="size-1.5 shrink-0 rounded-full bg-primary"
          />
        ) : null}
        {run.source === "webhook" ? (
          <span className="shrink-0 rounded bg-muted px-1.5 text-muted-foreground text-xs">
            {t("studio.automations.runWebhook")}
          </span>
        ) : null}
        <span
          className={cn(
            "line-clamp-1 min-w-0 flex-1 text-sm",
            run.status === "failed" ? "text-destructive" : "text-foreground/80"
          )}
        >
          {runPreviewText(run) || runStatusLabel(run.status)}
          {run.deliveryStatus === "failed"
            ? ` · ${t("studio.automations.deliveryFailed")}`
            : ""}
        </span>
        <span className="hidden w-16 shrink-0 text-muted-foreground text-xs sm:block">
          {formatSessionRelativeTime(run.startedAt)}
        </span>
        <span
          aria-hidden
          className="relative hidden h-1.5 w-24 shrink-0 rounded-full bg-muted sm:block"
        >
          <span
            className={cn(
              "absolute inset-y-0 left-0 rounded-full",
              run.status === "failed"
                ? "bg-destructive/40"
                : "bg-muted-foreground/40"
            )}
            style={{
              width: `${Math.max(3, Math.round((durationMs / maxDurationMs) * 100))}%`,
            }}
          />
        </span>
        <span className="w-16 shrink-0 whitespace-nowrap text-right text-muted-foreground text-xs tabular-nums">
          {formatRunDuration(run.startedAt, run.completedAt) ?? ""}
        </span>
      </DialogPrimitive.Trigger>
    </li>
  );
}

function RunStatusBar({
  runs,
  completedCount,
  failedCount,
}: {
  runs: AutomationRunRecord[];
  completedCount: number;
  failedCount: number;
}) {
  return (
    <div
      aria-label={t("studio.automations.completedFailed", {
        completed: completedCount,
        failed: failedCount,
      })}
      className="flex gap-1"
      role="img"
    >
      {runs.map((run) => (
        <span
          className={cn(
            "h-2 min-w-0 flex-1 rounded-full",
            run.status === "failed"
              ? "bg-destructive"
              : run.status === "completed"
                ? "bg-emerald-600 dark:bg-emerald-400"
                : "bg-muted-foreground/40"
          )}
          key={run.id}
        />
      ))}
    </div>
  );
}

function RunDetailPopup({
  selectedRun,
  busy,
  running,
  profileId,
  onRerun,
}: {
  selectedRun: AutomationRunRecord | undefined;
  busy: boolean;
  running: boolean;
  profileId: string;
  onRerun: () => void;
}) {
  // Tied to the run it came from, so switching runs closes it
  const [caseRunId, setCaseRunId] = useState<string | null>(null);

  // Read without useAuth: the drawer also renders where no auth provider is mounted.
  const orgRole = useContext(AuthContext)?.activeOrg?.role;

  const canSaveCase =
    canAccessIntegrationsPage(orgRole) &&
    selectedRun?.status === "completed" &&
    Boolean(selectedRun.output?.trim());

  return (
    <DialogPrimitive.Popup className="fixed inset-y-0 right-0 z-50 flex w-full max-w-3xl translate-x-0 flex-col border-border border-l bg-background shadow-xl outline-none transition-transform duration-200 ease-out has-[[data-slot=attachment-detail-panel]]:max-w-full data-[ending-style]:translate-x-full data-[starting-style]:translate-x-full motion-reduce:transition-none md:has-[[data-slot=attachment-detail-panel]:not([data-fullscreen])]:w-fit">
      <div className="flex shrink-0 items-center gap-3 border-border border-b px-4 py-3">
        {selectedRun ? <RunStatusIcon status={selectedRun.status} /> : null}
        <DialogTitle className="min-w-0 flex-1 truncate text-sm">
          {selectedRun
            ? `${runStatusLabel(selectedRun.status)} · ${formatSessionTimestamp(selectedRun.startedAt)}`
            : t("studio.automations.runConversation")}
        </DialogTitle>
        {selectedRun ? (
          <CopyRunIdButton key={selectedRun.id} runId={selectedRun.id} />
        ) : null}
        {canSaveCase ? (
          <Button
            aria-label={t("studio.automations.saveTestCase")}
            onClick={() => setCaseRunId(selectedRun?.id ?? null)}
            size="icon-sm"
            title={t("studio.automations.saveTestCase")}
            type="button"
            variant="ghost"
          >
            <TestTube01Icon aria-hidden className="size-4" />
          </Button>
        ) : null}
        {selectedRun?.status === "failed" ? (
          <Button
            disabled={busy || running}
            onClick={onRerun}
            size="sm"
            variant="ghost"
          >
            {t("studio.automations.runAgain")}
          </Button>
        ) : null}
        <DialogPrimitive.Close
          render={
            <Button
              aria-label={t("studio.automations.closeRunConversation")}
              size="icon-sm"
              variant="ghost"
            />
          }
        >
          <Cancel01Icon aria-hidden className="size-4" />
        </DialogPrimitive.Close>
      </div>
      {selectedRun ? (
        <RunDetailBody profileId={profileId} run={selectedRun} />
      ) : null}
      {canSaveCase && selectedRun ? (
        <SaveRegressionCaseDialog
          expectedResult={selectedRun.output ?? ""}
          onOpenChange={(open) => setCaseRunId(open ? selectedRun.id : null)}
          open={caseRunId === selectedRun.id}
          profileId={profileId}
          source={{
            automationId: selectedRun.automationId,
            sourceId: selectedRun.id,
            sourceType: "automation_run",
          }}
        />
      ) : null}
    </DialogPrimitive.Popup>
  );
}

function CopyRunIdButton({ runId }: { runId: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <Button
      aria-label={
        copied
          ? t("studio.automations.copiedRunId")
          : t("studio.automations.copyRunId")
      }
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(runId);
          setCopied(true);
        } catch {
          // Clipboard may be unavailable outside a secure context.
        }
      }}
      size="icon-sm"
      type="button"
      variant="ghost"
    >
      {copied ? (
        <CheckmarkCircle01Icon aria-hidden className="size-4" />
      ) : (
        <Copy01Icon aria-hidden className="size-4" />
      )}
    </Button>
  );
}

function RunDetailBody({
  run,
  profileId,
}: {
  run: AutomationRunRecord;
  profileId: string;
}) {
  // The run list leaves out a finished run's transcript.
  const needsTranscript = run.status !== "running" && !run.progress?.length;

  const transcript = useAutomationRunTranscriptQuery(
    run.automationId,
    run.id,
    needsTranscript
  );

  return (
    <>
      {run.deliveryError ? (
        <p className="px-4 py-2 text-destructive text-sm" role="alert">
          {run.deliveryError}
        </p>
      ) : null}
      {needsTranscript && transcript.error ? (
        <p className="px-4 py-2 text-destructive text-sm" role="alert">
          {formatError(transcript.error)}
        </p>
      ) : null}
      <ChatAttachmentPanelProvider key={run.id}>
        <RunConversation
          loading={needsTranscript && transcript.isPending}
          profileId={profileId}
          run={run}
          saved={needsTranscript ? transcript.data : undefined}
        />
      </ChatAttachmentPanelProvider>
    </>
  );
}

/**
 * An open file panel sits beside a 24rem conversation, the room the panel
 * column leaves for it, and the drawer grows to fit both.
 */
function RunConversation({
  run,
  saved,
  loading,
  profileId,
}: {
  run: AutomationRunRecord;
  /** The saved run with its transcript, once loaded. */
  saved: AutomationRunRecord | undefined;
  loading: boolean;
  profileId: string;
}) {
  const { isFullscreen, isOpen } = useChatAttachmentPanel();
  // A run that finishes while open keeps its streamed transcript on screen.
  const [streamed, setStreamed] = useState(run.progress);

  if (run.progress?.length && run.progress !== streamed) {
    setStreamed(run.progress);
  }

  // Until the saved transcript loads, or if it fails, show what is in hand.
  const shownRun =
    saved ?? (run.progress?.length ? run : { ...run, progress: streamed });

  return (
    <ChatMessageList
      actionsDisabled
      className={cn(
        "min-h-0",
        isFullscreen
          ? "pointer-events-none w-0 flex-none overflow-hidden opacity-0"
          : isOpen
            ? "w-96 flex-none"
            : "flex-1",
        isOpen &&
          "max-md:pointer-events-none max-md:w-0 max-md:flex-none max-md:overflow-hidden max-md:opacity-0"
      )}
      emptyMessage={
        run.status === "running"
          ? t("studio.automations.waitingOutput")
          : loading
            ? t("studio.automations.loading")
            : t("studio.automations.noOutput")
      }
      messages={automationRunMessages(shownRun)}
      profileId={profileId}
      readOnly
      streamActive={run.status === "running"}
      turnStartedAt={run.startedAt}
    />
  );
}

function RunPagination({
  currentPage,
  pageCount,
  pageSize,
  pageStart,
  total,
  onPageChange,
}: {
  currentPage: number;
  pageCount: number;
  pageSize: number;
  pageStart: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  if (pageCount <= 1) {
    return null;
  }

  return (
    <nav
      aria-label={t("studio.automations.runHistoryPages")}
      className="flex items-center justify-between text-muted-foreground text-xs"
    >
      <span className="tabular-nums">
        {t("studio.automations.pageRange", {
          end: pageStart + pageSize,
          start: pageStart + 1,
          total,
        })}
      </span>
      <div className="flex gap-1">
        <Button
          disabled={currentPage === 0}
          onClick={() => onPageChange(currentPage - 1)}
          size="sm"
          variant="ghost"
        >
          {t("studio.automations.previous")}
        </Button>
        <Button
          disabled={currentPage >= pageCount - 1}
          onClick={() => onPageChange(currentPage + 1)}
          size="sm"
          variant="ghost"
        >
          {t("studio.automations.next")}
        </Button>
      </div>
    </nav>
  );
}

export function RunHistoryList({
  runs,
  busy,
  running,
  profileId,
  onRerun,
}: {
  runs: AutomationRunRecord[];
  busy: boolean;
  running: boolean;
  profileId: string;
  onRerun: () => void;
}) {
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const selectedRun = runs.find((run) => run.id === selectedRunId);
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(runs.length / RUN_PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const pageStart = currentPage * RUN_PAGE_SIZE;

  const pageRuns = useMemo(
    () => runs.slice(pageStart, pageStart + RUN_PAGE_SIZE),
    [runs, pageStart]
  );

  const completedCount = runs.filter(
    (run) => run.status === "completed"
  ).length;

  const failedCount = runs.filter((run) => run.status === "failed").length;
  const maxDurationMs = Math.max(1, ...runs.map(runDurationMs));

  return (
    <DialogPrimitive.Root
      onOpenChange={setOpen}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) {
          setSelectedRunId(null);
        }
      }}
      open={open && Boolean(selectedRun)}
    >
      <div className="space-y-4">
        <RunStatusBar
          completedCount={completedCount}
          failedCount={failedCount}
          runs={runs}
        />
        <div className="flex gap-4 text-muted-foreground text-xs">
          <span>
            {t("studio.automations.completedCount", { count: completedCount })}
          </span>
          {failedCount > 0 ? (
            <span className="text-destructive">
              {t("studio.automations.failedCount", { count: failedCount })}
            </span>
          ) : null}
        </div>
        <ul className="divide-y divide-border">
          {pageRuns.map((run) => (
            <RunHistoryRow
              key={run.id}
              maxDurationMs={maxDurationMs}
              onSelect={setSelectedRunId}
              run={run}
            />
          ))}
        </ul>
        <RunPagination
          currentPage={currentPage}
          onPageChange={setPage}
          pageCount={pageCount}
          pageSize={pageRuns.length}
          pageStart={pageStart}
          total={runs.length}
        />
      </div>
      <DialogPrimitive.Portal>
        <DialogOverlay className="transition-opacity duration-200 ease-out data-closed:animate-none data-open:animate-none data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none" />
        <RunDetailPopup
          busy={busy}
          onRerun={onRerun}
          profileId={profileId}
          running={running}
          selectedRun={selectedRun}
        />
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function runStatusLabel(status: AutomationRunStatus): string {
  return status === "completed"
    ? t("studio.automations.statusCompleted")
    : status === "failed"
      ? t("studio.automations.statusFailed")
      : t("studio.automations.statusRunning");
}

const RUN_PAGE_SIZE = 15;

function runDurationMs(run: AutomationRunRecord) {
  if (!run.completedAt) {
    return 0;
  }

  const ms = Date.parse(run.completedAt) - Date.parse(run.startedAt);

  return Number.isFinite(ms) ? Math.max(0, ms) : 0;
}

function RunStatusIcon({ status }: { status: AutomationRunStatus }) {
  const className = "size-4 shrink-0";

  if (status === "completed") {
    return (
      <CheckmarkCircle01Icon
        aria-hidden
        className={cn(className, "text-emerald-600 dark:text-emerald-400")}
      />
    );
  }

  if (status === "failed") {
    return (
      <CancelCircleIcon
        aria-hidden
        className={cn(className, "text-destructive")}
      />
    );
  }

  return (
    <Loading03Icon
      aria-hidden
      className={cn(className, "animate-spin text-muted-foreground")}
    />
  );
}

const TOOL_LIMIT_GROUPS: Array<{
  key: keyof AutomationToolLimit;
  label: MessageKey;
}> = [
  { key: "toolIds", label: "studio.automations.groupTools" },
  { key: "mcpServerIds", label: "studio.automations.groupMcp" },
  { key: "composioToolkits", label: "studio.automations.groupConnectors" },
];

function ToolLimitFields({
  busy,
  limit,
  onChange,
  options,
}: {
  busy: boolean;
  limit?: AutomationToolLimit;
  onChange: (limit: AutomationToolLimit | undefined) => void;
  options: AutomationToolOptions;
}) {
  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="mb-2 font-semibold text-sm">
        {t("studio.automations.toolsItMayUse")}
      </legend>
      <label className="flex min-h-10 items-center gap-2 text-sm">
        <Switch
          aria-label={t("studio.automations.useAllTools")}
          checked={!limit}
          disabled={busy}
          onCheckedChange={(all) =>
            // Start a new limit with everything picked, so the user unticks.
            onChange(
              all
                ? undefined
                : {
                    composioToolkits: options.composioToolkits.map(
                      (item) => item.id
                    ),
                    mcpServerIds: options.mcpServerIds.map((item) => item.id),
                    toolIds: options.toolIds.map((item) => item.id),
                  }
            )
          }
        />
        {t("studio.automations.allTools")}
      </label>
      {limit
        ? TOOL_LIMIT_GROUPS.map(({ key, label }) =>
            options[key].length > 0 ? (
              <div className="grid gap-1.5" key={key}>
                <span className="font-medium text-muted-foreground text-xs">
                  {t(label)}
                </span>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {options[key].map((item) => (
                    <label
                      className="flex min-h-9 items-center gap-2 text-sm"
                      key={item.id}
                    >
                      <Checkbox
                        checked={limit[key].includes(item.id)}
                        disabled={busy}
                        onCheckedChange={(checked) =>
                          onChange({
                            ...limit,
                            [key]: checked
                              ? [...limit[key], item.id]
                              : limit[key].filter((id) => id !== item.id),
                          })
                        }
                      />
                      {item.label}
                    </label>
                  ))}
                </div>
              </div>
            ) : null
          )
        : null}
    </fieldset>
  );
}

function DeliverySettingsFields({
  delivery,
  busy,
  onChange,
}: {
  delivery?: AutomationDelivery;
  busy: boolean;
  onChange: (delivery: AutomationDelivery | undefined) => void;
}) {
  const channel = delivery?.channel ?? "none";

  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-2 font-semibold text-sm">
        {t("studio.automations.sendResultOn")}
      </legend>
      <div className="flex flex-wrap gap-2">
        {(["none", "telegram", "whatsapp", "email", "discord"] as const).map(
          (value) => (
            <Button
              aria-pressed={channel === value}
              className="h-auto min-h-9 rounded-full px-3 py-1 aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:text-foreground aria-pressed:ring-1 aria-pressed:ring-primary sm:min-h-8"
              disabled={busy}
              key={value}
              onClick={() => {
                if (value === channel) {
                  return;
                }

                if (value === "none") {
                  onChange(undefined);

                  return;
                }

                const nextDelivery: AutomationDelivery = { channel: value };

                if (value === "email" && delivery?.to) {
                  nextDelivery.to = delivery.to;
                }

                if (value === "discord" && delivery?.channelId) {
                  nextDelivery.channelId = delivery.channelId;
                }

                if (delivery?.notifyOn) {
                  nextDelivery.notifyOn = delivery.notifyOn;
                }

                onChange(nextDelivery);
              }}
              type="button"
              variant="outline"
            >
              {
                {
                  discord: "Discord",
                  email: t("studio.automations.email"),
                  none: t("studio.automations.nowhere"),
                  telegram: "Telegram",
                  whatsapp: "WhatsApp",
                }[value]
              }
            </Button>
          )
        )}
      </div>
      <p className="text-muted-foreground text-xs">
        {t("studio.automations.resultsStay")}
      </p>

      {delivery?.channel === "discord" ? (
        <Field
          hint={t("studio.automations.discordHint")}
          label={t("studio.automations.discordChannelId")}
        >
          <Input
            className="tabular-nums"
            disabled={busy}
            onChange={(event) => {
              const raw = event.target.value.trim();

              const channelId =
                /discord(?:app)?\.com\/channels\/[^/]+\/(\d{17,20})/i.exec(
                  raw
                )?.[1] ?? raw;

              const next = { ...delivery };

              if (channelId) {
                next.channelId = channelId;
              } else {
                delete next.channelId;
              }

              onChange(next);
            }}
            placeholder={t("studio.automations.discordPlaceholder")}
            value={delivery.channelId ?? ""}
          />
        </Field>
      ) : null}

      {delivery?.channel === "email" ? (
        <Field label={t("studio.automations.emailRecipient")}>
          <Input
            disabled={busy}
            onChange={(event) =>
              onChange({
                ...delivery,
                to: event.target.value,
              })
            }
            placeholder="you@example.com"
            type="email"
            value={delivery.to ?? ""}
          />
        </Field>
      ) : null}
    </fieldset>
  );
}

function AutomationStateDot({ enabled }: { enabled: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-2 rounded-full",
        enabled ? "bg-emerald-500" : "bg-muted-foreground/50"
      )}
    />
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block font-medium text-sm">{label}</span>
      {children}
      {hint ? (
        <p className="mt-1.5 text-pretty text-muted-foreground text-xs leading-relaxed">
          {hint}
        </p>
      ) : null}
    </label>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label={t("studio.automations.loadingShort")}
      className="space-y-2"
    >
      {Array.from({ length: rows }).map((_, index) => (
        <div
          className="h-10 animate-pulse rounded-md bg-muted/40"
          key={index}
        />
      ))}
    </div>
  );
}
