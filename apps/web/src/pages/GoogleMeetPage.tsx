import { AirinApiError } from "@airin/core/api-error";
import {
  formatTranscript,
  type MeetActionInput,
  type MeetActionResults,
  type MeetExtensionKey,
  type MeetImportProgress,
  type Meeting,
  type MeetSessionAction,
  type MeetOverview as Overview,
  type TranscriptSegment,
} from "@airin/core/google-meet";
import {
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Switch,
} from "@airin/ui";
import { buttonVariants } from "@airin/ui/button-variants";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircleIcon,
  ArrowRight01Icon,
  Copy01Icon,
  Delete02Icon,
  Download01Icon,
  Mic01Icon,
  Search01Icon,
  Settings01Icon,
  StopIcon,
  Tick02Icon,
  Upload01Icon,
  Video01Icon,
} from "hugeicons-react";
import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { SettingsPicker } from "@/components/settings/settings-model-select";
import { useAuth } from "@/context/use-auth";
import {
  useCreateProviderMutation,
  useSaveTranscriptionSettings,
} from "@/hooks/use-app-queries";
import { isAllowedComposioRedirectUrl } from "@/hooks/use-composio";
import { client, formatError } from "@/lib/client";
import { intlLocale, type MessageKey, t } from "@/lib/i18n";
import {
  encodeModelSelection,
  TRANSCRIPTION_MODEL_OPTIONS,
} from "@/lib/models";
import {
  type OpenRouterModelRow,
  openRouterModelsQueryOptions,
} from "@/lib/openrouter-models";

type MeetCall = <Action extends MeetSessionAction>(
  action: Action,
  input?: MeetActionInput,
  signal?: AbortSignal
) => Promise<MeetActionResults[Action]>;

type Recording = MeetActionResults["recordings"]["recordings"][number];

function meetingStatus(meeting: Meeting) {
  if (
    ["queued", "joining", "recording", "transcribing"].includes(meeting.state)
  ) {
    if ((meeting.pendingSeconds ?? 0) > 30) {
      return t("pages.googleMeet.status.catchingUp");
    }

    if (meeting.state === "recording") {
      return meeting.stopRequested
        ? t("pages.googleMeet.status.stopping")
        : t("pages.googleMeet.status.recordingTranscribing");
    }

    return meeting.stopRequested
      ? t("pages.googleMeet.status.stopping")
      : meeting.state === "transcribing"
        ? t("pages.googleMeet.status.finishing")
        : t("pages.googleMeet.status.connecting");
  }

  if (meeting.state === "failed") {
    return meeting.transcriptFile
      ? t("pages.googleMeet.status.partial")
      : t("pages.googleMeet.status.failed");
  }

  return meeting.transcriptFile
    ? t("pages.googleMeet.status.ready")
    : t("pages.googleMeet.status.noSpeech");
}

function isActive(meeting: Meeting) {
  return ["queued", "joining", "recording", "transcribing"].includes(
    meeting.state
  );
}

function statusTone(meeting: Meeting) {
  if (meeting.state === "failed") {
    return meeting.transcriptFile ? "warning" : "danger";
  }

  return meeting.transcriptFile ? "success" : "muted";
}

function formatElapsed(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  const pad = (value: number) => String(value).padStart(2, "0");

  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${pad(minutes % 60)}:${pad(seconds % 60)}`
    : `${pad(minutes)}:${pad(seconds % 60)}`;
}

function meetingLength(meeting: Meeting) {
  if (meeting.sourceName) {
    return t("pages.googleMeet.length.uploaded");
  }

  const minutes = Math.round((meeting.updatedAt - meeting.createdAt) / 60_000);

  return minutes < 1
    ? t("pages.googleMeet.length.underMinute")
    : t("pages.googleMeet.length.minutes", { minutes });
}

function useTranscriptSegments(
  call: MeetCall,
  signal: AbortSignal,
  meetingId: string
) {
  const [segments, setSegments] = React.useState<TranscriptSegment[]>([]);
  const [error, setError] = React.useState("");
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    let cursor = 0;
    let running = false;

    function refresh() {
      if (!alive || running || signal.aborted) {
        return;
      }

      running = true;
      void call("transcript", {
        after: cursor,
        meetingId,
      })
        .then((result) => {
          if (alive && !signal.aborted) {
            cursor = result.nextCursor;
            setSegments((previous) => {
              const seen = new Set(previous.map((segment) => segment.id));

              return [
                ...previous,
                ...result.segments.filter((segment) => !seen.has(segment.id)),
              ];
            });
            setError("");
            setLoaded(true);
          }
        })
        .catch((reason) => {
          if (alive && !signal.aborted) {
            setError(formatError(reason));
          }
        })
        .finally(() => {
          running = false;
        });
    }

    void refresh();
    const timer = setInterval(() => void refresh(), 2000);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [meetingId, call, signal]);

  return { error, loaded, segments };
}

function Settings({
  close,
  enabled: initialEnabled,
  call,
}: {
  close(): void;
  enabled: boolean;
  call: MeetCall;
}) {
  const [enabled, setEnabled] = React.useState(initialEnabled);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      await call("configure", { enabled });
      close();
    } catch (reason) {
      setError(formatError(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
      open
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("pages.googleMeet.settings.title")}</DialogTitle>
          <DialogDescription>
            {t("pages.googleMeet.settings.description")}
          </DialogDescription>
        </DialogHeader>
        <form className="meet-form" onSubmit={save}>
          <label className="meet-enable" htmlFor="meet-enabled">
            <img alt="" height={32} src="/icons/google-meet.png" width={32} />
            <span className="meet-enable-copy">
              {t("pages.googleMeet.settings.enable")}
            </span>
            <Switch
              checked={enabled}
              disabled={busy}
              id="meet-enabled"
              onCheckedChange={setEnabled}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <DialogFooter>
            <Button
              disabled={busy}
              onClick={close}
              type="button"
              variant="outline"
            >
              {t("pages.googleMeet.cancel")}
            </Button>
            <Button disabled={busy} type="submit">
              {busy
                ? t("pages.googleMeet.settings.saving")
                : t("pages.googleMeet.settings.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Transcript({
  meeting,
  close,
  call,
  signal,
  onDelete,
}: {
  meeting: Meeting;
  close(): void;
  call: MeetCall;
  signal: AbortSignal;
  onDelete(meeting: Meeting): void;
}) {
  const { error, loaded, segments } = useTranscriptSegments(
    call,
    signal,
    meeting.id
  );

  const text = formatTranscript(segments, Boolean(meeting.sourceName));
  const [copyStatus, setCopyStatus] = React.useState("");
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => heading.current?.focus(), []);

  function download() {
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" })
    );

    const link = document.createElement("a");
    link.href = url;
    link.download = meeting.sourceName
      ? `${meeting.sourceName.replace(/\.[^.]+$/, "")}.txt`
      : `meeting-${new Date(meeting.createdAt).toISOString().slice(0, 10)}-${meeting.url.split("/").pop()}.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="meet-detail">
      <div>
        <Button onClick={close} size="sm" variant="ghost">
          {t("pages.googleMeet.transcript.back")}
        </Button>
      </div>
      <div className="meet-detail-heading">
        <div className="meet-meta">
          <h2 ref={heading} tabIndex={-1}>
            {meeting.title ||
              meeting.sourceName ||
              t("pages.googleMeet.transcript.defaultTitle")}
          </h2>
          <span className="meet-status">
            {new Date(meeting.createdAt).toLocaleString(intlLocale(), {
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
              month: "long",
              year: "numeric",
            })}
          </span>
          {meeting.state !== "finished" && (
            <span className="meet-status" role="status">
              {meetingStatus(meeting)}
            </span>
          )}
        </div>
        <div className="meet-row">
          <Button
            aria-label={t("pages.googleMeet.transcript.copy")}
            disabled={!text}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                setCopyStatus(t("pages.googleMeet.transcript.copied"));
              } catch {
                setCopyStatus(t("pages.googleMeet.transcript.copyFailed"));
              }
            }}
            size="icon"
            title={t("pages.googleMeet.transcript.copy")}
            variant="ghost"
          >
            <Copy01Icon aria-hidden="true" size={16} />
          </Button>
          <Button
            aria-label={t("pages.googleMeet.transcript.download")}
            disabled={!text}
            onClick={download}
            size="icon"
            title={t("pages.googleMeet.transcript.download")}
            variant="ghost"
          >
            <Download01Icon aria-hidden="true" size={16} />
          </Button>
          {!isActive(meeting) && (
            <Button
              aria-label={t("pages.googleMeet.deleteMeeting")}
              className="meet-delete"
              onClick={() => onDelete(meeting)}
              size="icon"
              title={t("pages.googleMeet.deleteMeeting")}
              variant="ghost"
            >
              <Delete02Icon aria-hidden="true" size={16} />
            </Button>
          )}
        </div>
      </div>
      {copyStatus && (
        <span className="meet-status" role="status">
          {copyStatus}
        </span>
      )}
      {error && <p role="alert">{error}</p>}
      {text ? (
        <Card className="meet-card meet-document">
          <div className="meet-document-text">
            {meeting.sourceName
              ? text
              : segments.map((segment) => (
                  <p key={segment.id}>
                    <strong>
                      {segment.speakerName ||
                        t("pages.googleMeet.unknownSpeaker")}
                    </strong>
                    {"\n"}
                    {segment.text}
                  </p>
                ))}
          </div>
        </Card>
      ) : (
        <Card className="meet-card">
          <p className="meet-empty" role="status">
            {loaded
              ? isActive(meeting)
                ? t("pages.googleMeet.transcript.waiting")
                : t("pages.googleMeet.transcript.noSpeech")
              : t("pages.googleMeet.transcript.loading")}
          </p>
        </Card>
      )}
    </section>
  );
}

function LiveMeeting({
  meeting,
  busy,
  call,
  signal,
  onStop,
  onOpen,
}: {
  meeting: Meeting;
  busy: boolean;
  call: MeetCall;
  signal: AbortSignal;
  onStop(meetingId: string): void;
  onOpen(meeting: Meeting): void;
}) {
  const { segments } = useTranscriptSegments(call, signal, meeting.id);
  const [now, setNow] = React.useState(Date.now);

  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);

    return () => clearInterval(timer);
  }, []);

  const label =
    meeting.state === "recording" && !meeting.stopRequested
      ? t("pages.googleMeet.live.recording", {
          elapsed: formatElapsed(now - meeting.createdAt),
        })
      : meetingStatus(meeting);

  return (
    <Card className="meet-card">
      <div className="meet-live-heading">
        <div className="meet-meta">
          <span className="meet-live-status" role="status">
            <span aria-hidden="true" className="meet-live-dot" />
            {label}
          </span>
          <h2 className="meet-live-title">
            {meeting.title || t("pages.googleMeet.untitled")}
          </h2>
          <span className="meet-status">{meeting.url}</span>
        </div>
        <div className="meet-row">
          <Button onClick={() => onOpen(meeting)}>
            {t("pages.googleMeet.live.open")}
          </Button>
          <Button
            disabled={
              busy ||
              !!meeting.stopRequested ||
              meeting.state === "transcribing"
            }
            onClick={() => onStop(meeting.id)}
            variant="outline"
          >
            <StopIcon aria-hidden="true" size={14} />
            {t("pages.googleMeet.live.stop")}
          </Button>
        </div>
      </div>
      <div className="meet-live-preview">
        {segments.slice(-2).map((segment) => (
          <p key={segment.id}>
            <strong>
              {segment.speakerName || t("pages.googleMeet.unknownSpeaker")}
            </strong>{" "}
            {segment.text}
          </p>
        ))}
        <span className="meet-status meet-listening">
          <Mic01Icon aria-hidden="true" size={14} />
          {t("pages.googleMeet.live.listening")}
        </span>
        {meeting.error && <p role="alert">{meeting.error}</p>}
      </div>
    </Card>
  );
}

function MeetingRow({
  meeting,
  onOpen,
}: {
  meeting: Meeting;
  onOpen(meeting: Meeting): void;
}) {
  return (
    <li>
      <button
        className="meet-meeting"
        onClick={() => onOpen(meeting)}
        type="button"
      >
        <span className="meet-meta">
          <span className="meet-meeting-title">
            {meeting.title ||
              meeting.sourceName ||
              t("pages.googleMeet.untitled")}
          </span>
          <span className="meet-status">
            {new Date(meeting.createdAt).toLocaleString(intlLocale(), {
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
              month: "short",
            })}
            {" · "}
            {meetingLength(meeting)}
          </span>
        </span>
        <span className="meet-badge" data-tone={statusTone(meeting)}>
          {meetingStatus(meeting)}
        </span>
        <ArrowRight01Icon
          aria-hidden="true"
          className="meet-chevron"
          size={16}
        />
      </button>
      {meeting.error && <p role="alert">{meeting.error}</p>}
    </li>
  );
}

function MeetingHistory({
  meetings,
  onOpen,
}: {
  meetings: Meeting[];
  onOpen(meeting: Meeting): void;
}) {
  const [query, setQuery] = React.useState("");
  const search = query.trim().toLowerCase();

  const history = meetings.filter(
    (meeting) =>
      !isActive(meeting) &&
      (meeting.title || meeting.sourceName || t("pages.googleMeet.untitled"))
        .toLowerCase()
        .includes(search)
  );

  return (
    <Card className="meet-card">
      <div className="meet-card-heading">
        <h2>{t("pages.googleMeet.history.title")}</h2>
        <label className="meet-search">
          <Search01Icon aria-hidden="true" size={14} />
          <input
            aria-label={t("pages.googleMeet.history.search")}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("pages.googleMeet.history.search")}
            type="search"
            value={query}
          />
        </label>
      </div>
      {history.length ? (
        <ul className="meet-list">
          {history.map((meeting) => (
            <MeetingRow key={meeting.id} meeting={meeting} onOpen={onOpen} />
          ))}
        </ul>
      ) : (
        <p className="meet-empty">
          {search
            ? t("pages.googleMeet.history.noMatch")
            : t("pages.googleMeet.history.empty")}
        </p>
      )}
    </Card>
  );
}

function ConnectionStatus({
  overview,
  connected,
}: {
  overview: Overview | null;
  connected: boolean;
}) {
  if (!overview) {
    return null;
  }

  if (overview.configured && overview.enabled && connected) {
    return (
      <span className="meet-connection" data-tone="success" role="status">
        {t("pages.googleMeet.connection.connected")}
      </span>
    );
  }

  let message = t("pages.googleMeet.connection.notConnected");
  let tone = "muted";

  if (!overview.configured) {
    message = t("pages.googleMeet.connection.needsProvider");
    tone = "warning";
  } else if (!overview.enabled) {
    message = t("pages.googleMeet.connection.disabled");
  }

  return (
    <span className="meet-connection" data-tone={tone} role="status">
      {message}
    </span>
  );
}

// Drive names Meet recordings "<event title> (<date> <zone>) - Recording".
// Instant meetings have no event, so Google uses the meeting code instead.
function recordingLabel(recording: {
  date?: string;
  name: string;
  size: number;
}) {
  const match =
    /^(.*?)\s*\((\d{4}-\d{2}-\d{2})[ T]?(\d{2}:\d{2})?[^)]*\)(?:\s*[-–]\s*Recording)?(?:\.\w+)?$/i.exec(
      recording.name
    );

  const base = match?.[1]?.trim() || recording.name;
  const code = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(base);

  const timestamp = Date.parse(
    recording.date || (match ? `${match[2]}T${match[3] ?? "00:00"}` : "")
  );

  const date = Number.isNaN(timestamp) ? null : new Date(timestamp);

  return {
    day: date ? String(date.getDate()) : "",
    details: [
      date?.toLocaleTimeString(intlLocale(), {
        hour: "numeric",
        minute: "2-digit",
      }),
      code ? base : null,
      `${Math.ceil(recording.size / 1024 / 1024)} MB`,
    ]
      .filter(Boolean)
      .join(" · "),
    month: date
      ? date.toLocaleDateString(intlLocale(), { month: "short" }).toUpperCase()
      : "",
    title: code ? t("pages.googleMeet.recording.instant") : base,
  };
}

function RecordingTile({
  recording,
}: {
  recording: MeetActionResults["recordings"]["recordings"][number];
}) {
  const label = recordingLabel(recording);

  return (
    <>
      <span aria-hidden="true" className="meet-date-tile">
        {label.month ? (
          <>
            <span>{label.month}</span>
            <strong>{label.day}</strong>
          </>
        ) : (
          <Video01Icon size={18} />
        )}
      </span>
      <span className="meet-meta">
        <strong>{label.title}</strong>
        <span className="meet-status">{label.details}</span>
      </span>
    </>
  );
}

const IMPORT_STEPS: readonly { label: MessageKey; step: string }[] = [
  { label: "pages.googleMeet.import.stepDownload", step: "download" },
  { label: "pages.googleMeet.import.stepExtract", step: "extract" },
  { label: "pages.googleMeet.import.stepTranscribe", step: "transcribe" },
  { label: "pages.googleMeet.import.stepSave", step: "save" },
];

// A measured fraction when the server reports one, otherwise null for a
// sliding bar, so a long phase never looks frozen.
function stepProgress(progress: MeetImportProgress | null) {
  const megabytes = (bytes: number) => Math.round(bytes / 1024 / 1024);

  if (progress?.step === "download" && progress.totalBytes && progress.bytes) {
    return {
      detail: t("pages.googleMeet.import.downloadDetail", {
        done: megabytes(progress.bytes),
        total: megabytes(progress.totalBytes),
      }),
      fraction: Math.min(progress.bytes / progress.totalBytes, 1),
    };
  }

  if (progress?.step === "transcribe" && progress.parts && progress.part) {
    return {
      detail:
        progress.parts > 1
          ? t("pages.googleMeet.import.partDetail", {
              part: progress.part,
              parts: progress.parts,
            })
          : "",
      fraction:
        progress.parts > 1 ? (progress.part - 1) / progress.parts : null,
    };
  }

  return {
    detail:
      progress && progress.step !== "download"
        ? ""
        : t("pages.googleMeet.import.preparing"),
    fraction: null,
  };
}

function ImportSteps({ progress }: { progress: MeetImportProgress | null }) {
  const current = IMPORT_STEPS.findIndex(
    ({ step }) => step === (progress?.step ?? "download")
  );

  const active = stepProgress(progress);

  return (
    <ol
      aria-label={t("pages.googleMeet.import.steps")}
      className="meet-import-steps"
    >
      {IMPORT_STEPS.map(({ label, step }, index) => {
        const state =
          index < current ? "done" : index === current ? "active" : "pending";

        return (
          <li data-state={state} key={step}>
            <span className="meet-import-step">
              <span aria-hidden="true" className="meet-step-mark">
                {state === "done" && <Tick02Icon size={14} />}
              </span>
              <span className={state === "active" ? "meet-shimmer" : undefined}>
                {t(label)}
              </span>
              {state === "active" && active.detail && (
                <span className="meet-status">{active.detail}</span>
              )}
            </span>
            {state === "active" && (
              <span
                aria-label={t(label)}
                aria-valuemax={100}
                aria-valuemin={0}
                aria-valuenow={
                  active.fraction === null
                    ? undefined
                    : Math.round(active.fraction * 100)
                }
                className="meet-step-progress"
                data-indeterminate={active.fraction === null || undefined}
                role="progressbar"
              >
                <span
                  style={
                    active.fraction === null
                      ? undefined
                      : { width: `${Math.max(active.fraction * 100, 2)}%` }
                  }
                />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function readUploadContent(file: File) {
  const markdown = /\.(md|markdown)$/i.test(file.name);

  if (!(markdown || /\.(mp3|mp4|mpeg|mpga|m4a|wav|webm)$/i.test(file.name))) {
    throw new Error(t("pages.googleMeet.upload.unsupported"));
  }

  if (!file.size || file.size > (markdown ? 1 : 7) * 1024 * 1024) {
    throw new Error(
      t("pages.googleMeet.upload.tooLarge", { size: markdown ? 1 : 7 })
    );
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]!);
    reader.onerror = () =>
      reject(new Error(t("pages.googleMeet.upload.readFailed")));
    reader.readAsDataURL(file);
  });
}

function RecordingSources({
  result,
  isPlatformAdmin,
  connecting,
  onConnect,
}: {
  result: MeetActionResults["recordings"] | null;
  isPlatformAdmin: boolean;
  connecting: string;
  onConnect(slug: string): void;
}) {
  if (!result?.composioConfigured) {
    return result ? (
      <p>
        {isPlatformAdmin ? (
          <>
            {t("pages.googleMeet.sources.adminBefore")}
            <a href="/connectors">{t("pages.googleMeet.sources.connectors")}</a>
            {t("pages.googleMeet.sources.adminAfter")}
          </>
        ) : (
          t("pages.googleMeet.sources.member")
        )}
      </p>
    ) : null;
  }

  if (result.gmailConnected && result.driveConnected) {
    return null;
  }

  const connections = [
    {
      connected: result.gmailConnected,
      logo: "gmail",
      name: "Gmail",
      slug: "gmail",
    },
    {
      connected: result.driveConnected,
      logo: "google-drive",
      name: "Google Drive",
      slug: "googledrive",
    },
  ];

  return (
    <ul className="meet-connections">
      {connections.map(({ connected, logo, name, slug }) => (
        <li key={name}>
          <span className="meet-tile-icon">
            <img alt="" height={20} src={`/icons/${logo}.svg`} width={20} />
          </span>
          <span className="meet-meta">
            <strong>{name}</strong>
            <span
              className="meet-connection"
              data-tone={connected ? "success" : "muted"}
            >
              {connected
                ? t("pages.googleMeet.sources.connected")
                : t("pages.googleMeet.sources.notConnected")}
            </span>
          </span>
          {!connected && (
            <Button
              disabled={!!connecting}
              onClick={() => onConnect(slug)}
              size="sm"
              type="button"
            >
              {connecting === slug
                ? t("pages.googleMeet.status.connecting")
                : t("pages.googleMeet.sources.connect")}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

function RecordingChoices({
  importing,
  picked,
  progress,
  ready,
  recordings,
  onSelect,
}: {
  importing: boolean;
  picked: Recording | undefined;
  progress: MeetImportProgress | null;
  ready: boolean;
  recordings: Recording[];
  onSelect(key: string): void;
}) {
  if (importing && picked) {
    return (
      <div className="meet-import">
        <div className="meet-import-recording">
          <RecordingTile recording={picked} />
        </div>
        <ImportSteps progress={progress} />
      </div>
    );
  }

  if (!(ready && !importing)) {
    return null;
  }

  if (recordings.length === 0) {
    return <p>{t("pages.googleMeet.recordings.none")}</p>;
  }

  return (
    <fieldset className="meet-recordings">
      <legend className="sr-only">
        {t("pages.googleMeet.recordings.legend")}
      </legend>
      {recordings.map((recording) => {
        const key = `${recording.messageId}:${recording.fileId}`;

        return (
          <label key={key}>
            <input
              checked={recording === picked}
              name="recording"
              onChange={() => onSelect(key)}
              type="radio"
            />
            <RecordingTile recording={recording} />
            <span aria-hidden="true" className="meet-check">
              <Tick02Icon size={14} />
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

function RecordingPicker({ close, call }: { close(): void; call: MeetCall }) {
  const [result, setResult] = React.useState<
    MeetActionResults["recordings"] | null
  >(null);

  const [error, setError] = React.useState("");
  const [importing, setImporting] = React.useState(false);

  const [progress, setProgress] = React.useState<MeetImportProgress | null>(
    null
  );

  const importAbort = React.useRef<AbortController | null>(null);

  const [selected, setSelected] = React.useState("");
  const [connecting, setConnecting] = React.useState("");
  const { user } = useAuth();
  React.useEffect(() => {
    let mounted = true;
    call("recordings").then(
      (value) => {
        if (mounted) {
          // SAFETY: The surrounding code checked this value before the assertion.
          setResult(value as NonNullable<typeof result>);
        }
      },
      (reason) => {
        if (mounted) {
          setError(formatError(reason));
        }
      }
    );

    return () => {
      mounted = false;
    };
  }, [call]);

  React.useEffect(() => {
    if (!importing) {
      return;
    }

    const timer = setInterval(() => {
      call("import-progress").then(
        (value) => setProgress(value.progress),
        () => undefined
      );
    }, 1000);

    return () => clearInterval(timer);
  }, [call, importing]);

  React.useEffect(() => () => importAbort.current?.abort(), []);

  async function importRecording(recording: Recording) {
    const abort = new AbortController();
    importAbort.current = abort;
    setImporting(true);
    setProgress(null);
    setError("");

    try {
      await call(
        "import-recording",
        { fileId: recording.fileId, messageId: recording.messageId },
        abort.signal
      );
      close();
    } catch (reason) {
      if (!abort.signal.aborted) {
        setError(formatError(reason));
      }
    } finally {
      importAbort.current = null;
      setImporting(false);
    }
  }

  async function connect(toolkitSlug: string) {
    setConnecting(toolkitSlug);
    setError("");

    try {
      const { redirectUrl } =
        await client.connectMeetRecordingSource(toolkitSlug);

      if (!(redirectUrl && isAllowedComposioRedirectUrl(redirectUrl))) {
        throw new Error(t("pages.googleMeet.recordings.blockedRedirect"));
      }

      window.location.href = redirectUrl;
    } catch (reason) {
      setError(formatError(reason));
      setConnecting("");
    }
  }

  const recordings = result?.recordings ?? [];

  const recordingKey = (recording: Recording) =>
    `${recording.messageId}:${recording.fileId}`;

  const picked =
    recordings.find((recording) => recordingKey(recording) === selected) ??
    recordings[0];

  const ready = Boolean(result?.gmailConnected && result.driveConnected);
  const loading = !(result || error);

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!(open || importing)) {
          close();
        }
      }}
      open
    >
      <DialogContent className="sm:max-w-xl">
        {loading && <span aria-hidden="true" className="meet-loading-bar" />}
        <DialogHeader>
          <DialogTitle>
            {importing
              ? t("pages.googleMeet.recordings.importingTitle")
              : t("pages.googleMeet.importRecording")}
          </DialogTitle>
          {loading && (
            <p className="meet-status meet-shimmer" role="status">
              {t("pages.googleMeet.recordings.finding")}
            </p>
          )}
        </DialogHeader>
        {error && <p role="alert">{error}</p>}
        {loading && (
          <div aria-hidden="true" className="meet-recordings-placeholder">
            {["48%", "40%", "54%"].map((width) => (
              <span key={width}>
                <span className="meet-date-tile" />
                <span>
                  <span style={{ width }} />
                  <span style={{ width: "30%" }} />
                </span>
              </span>
            ))}
          </div>
        )}
        <RecordingSources
          connecting={connecting}
          isPlatformAdmin={user?.isPlatformAdmin === true}
          onConnect={(slug) => void connect(slug)}
          result={result}
        />
        <RecordingChoices
          importing={importing}
          onSelect={setSelected}
          picked={picked}
          progress={progress}
          ready={ready}
          recordings={recordings}
        />
        <DialogFooter className="meet-import-footer">
          {importing && (
            <p className="meet-status" role="status">
              {t("pages.googleMeet.recordings.keepOpen")}
            </p>
          )}
          <Button
            onClick={() => (importing ? importAbort.current?.abort() : close())}
            type="button"
            variant="outline"
          >
            {importing
              ? t("pages.googleMeet.recordings.cancelImport")
              : t("pages.googleMeet.cancel")}
          </Button>
          {ready && recordings.length > 0 && !importing && (
            <Button
              disabled={!picked}
              onClick={() => picked && void importRecording(picked)}
              type="button"
            >
              {t("pages.googleMeet.recordings.import")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MeetingDeleteDialog({
  call,
  meeting,
  onClose,
  onDeleted,
}: {
  call: MeetCall;
  meeting: Meeting | null;
  onClose(): void;
  onDeleted(id: string): void;
}) {
  if (!meeting) {
    return null;
  }

  return (
    <ConfirmDialog
      confirmLabel={t("pages.googleMeet.deleteMeeting")}
      description={t("pages.googleMeet.delete.description", {
        date: new Date(meeting.createdAt).toLocaleString(intlLocale()),
      })}
      onClose={onClose}
      onConfirm={async () => {
        await call("delete", { meetingId: meeting.id });
        onDeleted(meeting.id);
      }}
      title={t("pages.googleMeet.delete.title")}
    />
  );
}

const TRANSCRIPTION_PROVIDERS = [
  { label: "OpenAI", model: "whisper-1", type: "openai" },
  { label: "OpenRouter", model: "google/gemini-2.5-flash", type: "openrouter" },
  { label: "Self-hosted", model: "", type: "openai_compatible" },
] as const;

type TranscriptionProvider = (typeof TRANSCRIPTION_PROVIDERS)[number];

const KEY_URLS: Partial<Record<TranscriptionProvider["type"], string>> = {
  openai: "https://platform.openai.com/api-keys",
  openrouter: "https://openrouter.ai/keys",
};

type ModelOption = { id: string; name: string };

// Router entries may send audio to a text-only model, and batch copies
// answer later, so neither can transcribe on request.
function isOpenRouterTranscriber(row: OpenRouterModelRow) {
  return (
    row.audio &&
    !row.deprecated &&
    !row.id.startsWith("openrouter/") &&
    !row.id.endsWith(":batch")
  );
}

function ModelSelect({
  disabled,
  models,
  onChange,
  placeholder,
  value,
}: {
  disabled: boolean;
  models: readonly ModelOption[];
  onChange: (model: string) => void;
  placeholder: string;
  value: string;
}) {
  const selected = models.find((model) => model.id === value);

  return (
    <div className="meet-provider-field">
      <span>{t("pages.googleMeet.model")}</span>
      <SettingsPicker
        ariaLabel={t("pages.googleMeet.model")}
        disabled={disabled || models.length === 0}
        emptyLabel={t("pages.googleMeet.model.empty")}
        onValueChange={onChange}
        options={models.map((model) => ({
          label: model.name,
          value: model.id,
        }))}
        searchPlaceholder={t("pages.googleMeet.model.search")}
        triggerLabel={selected?.name ?? placeholder}
        value={value}
      />
    </div>
  );
}

function providerLabel(type: string) {
  if (type === "openai_compatible") {
    return t("pages.googleMeet.provider.selfHosted");
  }

  return (
    TRANSCRIPTION_PROVIDERS.find((provider) => provider.type === type)?.label ??
    type
  );
}

// OpenAI lists the allowed transcription models; OpenRouter loads the audio
// models from its catalog. Self-hosted model names are typed, not listed.
function useTranscriptionModels(
  type: TranscriptionProvider["type"],
  model: string
) {
  const openRouter = type === "openrouter";

  const catalog = useQuery({
    ...openRouterModelsQueryOptions,
    enabled: openRouter,
  });

  const models: readonly ModelOption[] = openRouter
    ? (catalog.data ?? []).filter(isOpenRouterTranscriber)
    : TRANSCRIPTION_MODEL_OPTIONS;

  // Keep the default when the list has it, else the first model.
  const selectedModel =
    type === "openai_compatible" || models.some(({ id }) => id === model)
      ? model
      : (models[0]?.id ?? "");

  return {
    catalogError:
      openRouter && catalog.error ? formatError(catalog.error) : null,
    loading: openRouter && catalog.isLoading,
    models,
    selectedModel,
  };
}

// Connects a provider for uploads and imports: checks the key, adds the
// provider and makes it the workspace transcription model.
function TranscriptionSetup({
  onCancel,
  onSaved,
}: {
  onCancel?: () => void;
  onSaved: () => Promise<void>;
}) {
  const [provider, setProvider] = React.useState<TranscriptionProvider>(
    TRANSCRIPTION_PROVIDERS[0]
  );

  const [apiKey, setApiKey] = React.useState("");
  const [baseUrl, setBaseUrl] = React.useState("");
  const [model, setModel] = React.useState<string>(provider.model);
  const [testing, setTesting] = React.useState(false);
  const [error, setError] = React.useState("");
  const createProvider = useCreateProviderMutation();
  const saveTranscription = useSaveTranscriptionSettings();
  const custom = provider.type === "openai_compatible";
  const keyUrl = KEY_URLS[provider.type];

  const { catalogError, loading, models, selectedModel } =
    useTranscriptionModels(provider.type, model);

  const saving = React.useRef(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();

    if (saving.current) {
      return;
    }

    saving.current = true;
    setTesting(true);
    setError("");

    try {
      const { status } = await client.checkProviderKey({
        apiKey: apiKey.trim(),
        baseUrl: custom ? baseUrl.trim() : undefined,
        type: provider.type,
      });

      if (status === "rejected" || status === "needs-key") {
        setError(
          t("pages.googleMeet.provider.rejected", {
            provider: providerLabel(provider.type),
          })
        );

        return;
      }

      if (status === "unreachable") {
        setError(
          t("pages.googleMeet.provider.unreachable", {
            provider: custom
              ? t("pages.googleMeet.provider.thisUrl")
              : providerLabel(provider.type),
          })
        );

        return;
      }

      const created = await createProvider.mutateAsync({
        apiKey: apiKey.trim() || undefined,
        baseUrl: custom ? baseUrl.trim() : undefined,
        // Self-hosted providers have no default name or model list.
        customModels: custom ? [{ id: selectedModel.trim() }] : undefined,
        label: custom ? "Self-hosted transcription" : undefined,
        type: provider.type,
      });

      await saveTranscription.mutateAsync(
        encodeModelSelection(created.provider.id, selectedModel.trim())
      );
      await onSaved();
    } catch (reason) {
      setError(formatError(reason));
    } finally {
      saving.current = false;
      setTesting(false);
    }
  }

  return (
    <section
      aria-label={t("pages.googleMeet.provider.section")}
      className="meet-provider"
    >
      <h2>{t("pages.googleMeet.provider.heading")}</h2>
      <div
        aria-label={t("pages.googleMeet.provider.tabs")}
        className="meet-provider-tabs"
        role="tablist"
      >
        {TRANSCRIPTION_PROVIDERS.map((option) => (
          <button
            aria-selected={option.type === provider.type}
            disabled={testing}
            key={option.type}
            onClick={() => {
              setProvider(option);
              setModel(option.model);
              setApiKey("");
              setError("");
            }}
            role="tab"
            type="button"
          >
            {providerLabel(option.type)}
          </button>
        ))}
      </div>
      <form className="meet-form" onSubmit={save}>
        {custom && (
          <label>
            {t("pages.googleMeet.provider.baseUrl")}
            <Input
              disabled={testing}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder="http://localhost:8000/v1"
              required
              type="url"
              value={baseUrl}
            />
          </label>
        )}
        <div className="meet-provider-fields">
          {custom ? (
            <label>
              {t("pages.googleMeet.model")}
              <Input
                disabled={testing}
                onChange={(event) => setModel(event.target.value)}
                placeholder="whisper-1"
                required
                value={model}
              />
            </label>
          ) : (
            <ModelSelect
              disabled={testing}
              models={models}
              onChange={setModel}
              placeholder={
                loading
                  ? t("pages.googleMeet.provider.loadingModels")
                  : t("pages.googleMeet.provider.noModels")
              }
              value={selectedModel}
            />
          )}
          <label>
            {custom
              ? t("pages.googleMeet.provider.apiKeyOptional")
              : t("pages.googleMeet.provider.apiKey")}
            <Input
              aria-invalid={error ? true : undefined}
              autoComplete="off"
              disabled={testing}
              onChange={(event) => {
                setApiKey(event.target.value);
                setError("");
              }}
              placeholder={provider.type === "openrouter" ? "sk-or-…" : "sk-…"}
              required={!custom}
              type="password"
              value={apiKey}
            />
          </label>
        </div>
        {catalogError && (
          <p className="meet-provider-error" role="alert">
            <AlertCircleIcon aria-hidden="true" size={16} />
            {catalogError}
          </p>
        )}
        {error && (
          <p className="meet-provider-error" role="alert">
            <AlertCircleIcon aria-hidden="true" size={16} />
            {error}
          </p>
        )}
        <div className="meet-provider-actions">
          {keyUrl && (
            <a href={keyUrl} rel="noreferrer" target="_blank">
              {t("pages.googleMeet.provider.getKey")}
            </a>
          )}
          {onCancel && (
            <Button
              disabled={testing}
              onClick={onCancel}
              type="button"
              variant="outline"
            >
              {t("pages.googleMeet.cancel")}
            </Button>
          )}
          <Button
            aria-busy={testing}
            disabled={testing || !selectedModel.trim()}
            type="submit"
          >
            {testing
              ? t("pages.googleMeet.provider.testing")
              : t("pages.googleMeet.provider.saveTest")}
          </Button>
        </div>
      </form>
    </section>
  );
}

function TranscriptionConnected({
  onChange,
  overview,
}: {
  onChange?: () => void;
  overview: Overview;
}) {
  // Installs set up before the provider picker transcribe with OpenAI Whisper.
  const transcription = overview.transcription ?? {
    model: "whisper-1",
    type: "openai",
  };

  return (
    <section
      aria-label={t("pages.googleMeet.provider.section")}
      className="meet-provider-row"
    >
      <div className="meet-setup-copy">
        <strong>{providerLabel(transcription.type)}</strong>
        <span className="meet-provider-model">{transcription.model}</span>
      </div>
      {onChange && (
        <Button onClick={onChange} variant="outline">
          {t("pages.googleMeet.change")}
        </Button>
      )}
    </section>
  );
}

function LiveCaptureSetup({ liveReady }: { liveReady: boolean }) {
  return (
    <section
      aria-label={t("pages.googleMeet.live.setupSection")}
      className="meet-setup"
    >
      <span aria-hidden="true" className="meet-setup-icon">
        <Mic01Icon size={18} />
      </span>
      <div className="meet-setup-copy">
        <strong>{t("pages.googleMeet.live.setupTitle")}</strong>
        <span>
          {liveReady
            ? t("pages.googleMeet.live.setupReady")
            : t("pages.googleMeet.live.setupNeedsKey")}
        </span>
      </div>
      <a
        className={buttonVariants({ variant: "outline" })}
        download
        href="/google-meet-extension.zip"
      >
        <Download01Icon aria-hidden="true" size={16} />
        {t("pages.googleMeet.live.downloadExtension")}
      </a>
    </section>
  );
}

// Same alphabet as the server's pairing codes: no 0/O, 1/I/L or U.
const PAIR_CODE =
  /^([23456789ABCDEFGHJKMNPQRSTVWXYZ]{3})-?([23456789ABCDEFGHJKMNPQRSTVWXYZ]{3})$/;

function parsePairCode(value: string) {
  const match = PAIR_CODE.exec(value.trim().toUpperCase());

  return match ? `${match[1]}-${match[2]}` : null;
}

// The Meet extension opens ?pair=<code> so a member can approve it.
function ExtensionApproval({
  call,
  enabled,
  onApproved,
}: {
  call: MeetCall;
  enabled: boolean;
  onApproved(): void;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [value, setValue] = React.useState(() => searchParams.get("pair"));
  const code = value === null ? null : parsePairCode(value);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [approved, setApproved] = React.useState(false);

  async function approve() {
    if (!(code && enabled)) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await call("approve-extension", { code });
      setApproved(true);
      dropPairParam();
      onApproved();
    } catch (reason) {
      // A 400 is a wrong, used or expired code. Never show raw server text.
      setError(
        reason instanceof AirinApiError && reason.status === 400
          ? t("pages.googleMeet.pair.badCode")
          : t("pages.googleMeet.pair.failed")
      );
    } finally {
      setBusy(false);
    }
  }

  function dropPairParam() {
    setSearchParams(
      (params) => {
        params.delete("pair");

        return params;
      },
      { replace: true }
    );
  }

  function close() {
    setValue(null);
    dropPairParam();
  }

  if (value === null) {
    return null;
  }

  let blocked = "";

  if (!code) {
    blocked = t("pages.googleMeet.pair.invalid");
  } else if (!enabled) {
    blocked = t("pages.googleMeet.pair.disabled");
  }

  return (
    <section
      aria-label={t("pages.googleMeet.pair.title")}
      className="meet-setup"
    >
      <span aria-hidden="true" className="meet-setup-icon">
        <Tick02Icon size={18} />
      </span>
      <div className="meet-setup-copy">
        <strong>{t("pages.googleMeet.pair.title")}</strong>
        {code && <span className="meet-provider-model">{code}</span>}
        {approved && (
          <span role="status">{t("pages.googleMeet.pair.connected")}</span>
        )}
        {(error || blocked) && <p role="alert">{error || blocked}</p>}
      </div>
      {approved ? (
        <Button onClick={close} variant="outline">
          {t("pages.googleMeet.pair.done")}
        </Button>
      ) : (
        <div className="meet-row">
          <Button disabled={busy} onClick={close} variant="outline">
            {t("pages.googleMeet.cancel")}
          </Button>
          <Button
            disabled={busy || Boolean(blocked)}
            onClick={() => void approve()}
          >
            {busy
              ? t("pages.googleMeet.pair.approving")
              : t("pages.googleMeet.pair.approve")}
          </Button>
        </div>
      )}
    </section>
  );
}

function formatDay(time: number) {
  return new Date(time).toLocaleDateString(intlLocale(), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function ExtensionKeys({
  call,
  enabled,
  onLoaded,
  signal,
}: {
  call: MeetCall;
  enabled: boolean;
  onLoaded(count: number): void;
  signal: AbortSignal;
}) {
  const [keys, setKeys] = React.useState<MeetExtensionKey[] | null>(null);
  const [error, setError] = React.useState("");
  const [removing, setRemoving] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      const result = await call("extension-keys");

      if (!signal.aborted) {
        setKeys(result.keys);
        setError("");
        onLoaded(result.keys.length);
      }
    } catch (reason) {
      if (!signal.aborted) {
        setError(formatError(reason));
      }
    }
  }, [call, onLoaded, signal]);

  React.useEffect(() => {
    if (enabled) {
      void load();
    }
  }, [enabled, load]);

  async function remove(keyId: string) {
    setRemoving(keyId);
    setError("");

    try {
      await call("revoke-extension", { keyId });
      await load();
    } catch (reason) {
      if (!signal.aborted) {
        setError(formatError(reason));
      }
    } finally {
      setRemoving(null);
    }
  }

  if (!enabled) {
    return null;
  }

  return (
    <Card className="meet-card">
      <div className="meet-card-heading">
        <h2>{t("pages.googleMeet.keys.title")}</h2>
      </div>
      {error && (
        <p className="meet-empty" role="alert">
          {error}
        </p>
      )}
      {keys?.length ? (
        <ul className="meet-list">
          {keys.map((key) => (
            <li className="meet-key" key={key.id}>
              <span className="meet-meta">
                <span className="meet-meeting-title">{key.label}</span>
                <span className="meet-status">
                  {t("pages.googleMeet.keys.added", {
                    date: formatDay(key.createdAt),
                  })}
                  {" · "}
                  {key.lastUsedAt
                    ? t("pages.googleMeet.keys.lastUsed", {
                        date: formatDay(key.lastUsedAt),
                      })
                    : t("pages.googleMeet.keys.notUsed")}
                </span>
              </span>
              <Button
                disabled={removing !== null}
                onClick={() => void remove(key.id)}
                size="sm"
                variant="outline"
              >
                {removing === key.id
                  ? t("pages.googleMeet.keys.removing")
                  : t("pages.googleMeet.keys.remove")}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="meet-empty">
          {keys
            ? t("pages.googleMeet.keys.empty")
            : t("pages.googleMeet.loading")}
        </p>
      )}
    </Card>
  );
}

// Admins connect or change the provider; members only see what is set.
function TranscriptionPanel({
  onSaved,
  overview,
}: {
  onSaved: () => Promise<void>;
  overview: Overview;
}) {
  const [changing, setChanging] = React.useState(false);

  if (overview.transcriptionError && !changing) {
    return (
      <div className="meet-provider-row">
        <p className="meet-provider-error" role="alert">
          <AlertCircleIcon aria-hidden="true" size={16} />
          {overview.transcriptionError}
        </p>
        {overview.canConfigure && (
          <Button onClick={() => setChanging(true)} variant="outline">
            {t("pages.googleMeet.change")}
          </Button>
        )}
      </div>
    );
  }

  if (overview.canConfigure && (changing || !overview.configured)) {
    return (
      <TranscriptionSetup
        onCancel={overview.configured ? () => setChanging(false) : undefined}
        onSaved={async () => {
          await onSaved();
          setChanging(false);
        }}
      />
    );
  }

  if (!overview.configured) {
    return (
      <p className="meet-status">{t("pages.googleMeet.panel.askAdmin")}</p>
    );
  }

  return (
    <TranscriptionConnected
      onChange={overview.canConfigure ? () => setChanging(true) : undefined}
      overview={overview}
    />
  );
}

function MeetPage({ call, signal }: { call: MeetCall; signal: AbortSignal }) {
  const [overview, setOverview] = React.useState<Overview | null>(null);
  const [error, setError] = React.useState("");
  // A paired browser holds a live Meet key; the page reads them, not the tab.
  const [browserCount, setBrowserCount] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [settings, setSettings] = React.useState(false);
  const [deleting, setDeleting] = React.useState<Meeting | null>(null);
  const [selected, setSelected] = React.useState<Meeting | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  // Composio OAuth returns here with ?import=recording to resume the import.
  const [recordingPicker, setRecordingPicker] = React.useState(
    () => searchParams.get("import") === "recording"
  );

  // Bumped after an approval so the browser list reloads.
  const [keysVersion, setKeysVersion] = React.useState(0);

  // Extension v0.2 sends its actions through this page. Answer each with an
  // update message and run nothing.
  React.useEffect(() => {
    function refuse(event: MessageEvent) {
      const data: unknown = event.data;

      if (
        event.source !== window ||
        event.origin !== window.location.origin ||
        !(data instanceof Object) ||
        !("type" in data) ||
        data.type !== "AIRIN_MEET_ACTION" ||
        !("id" in data)
      ) {
        return;
      }

      window.postMessage(
        {
          error: "Update the Airin Meet extension to v0.3.",
          id: String(data.id),
          type: "AIRIN_MEET_RESULT",
        },
        window.location.origin
      );
    }

    window.addEventListener("message", refuse);

    return () => window.removeEventListener("message", refuse);
  }, []);

  React.useEffect(() => {
    if (searchParams.has("import")) {
      setSearchParams(
        (params) => {
          params.delete("import");

          return params;
        },
        { replace: true }
      );
    }
  }, [searchParams, setSearchParams]);
  const uploadInput = React.useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setUploading(true);
    setError("");

    try {
      const content = await readUploadContent(file);

      await call("upload", { content, filename: file.name });
      setOverview(await call("meetings"));
    } catch (reason) {
      setError(formatError(reason));
    } finally {
      setUploading(false);
    }
  }

  React.useEffect(() => {
    let alive = true;
    let running = false;

    function refresh() {
      if (!alive || running || signal.aborted) {
        return;
      }

      running = true;
      void call("meetings")
        .then((result) => {
          if (alive && !signal.aborted) {
            setOverview(result);
          }
        })
        .catch((reason) => {
          if (alive && !signal.aborted) {
            setError(formatError(reason));
          }
        })
        .finally(() => {
          running = false;
        });
    }

    void refresh();
    const timer = setInterval(() => void refresh(), 3000);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [call, signal]);

  async function action(name: MeetSessionAction, input: MeetActionInput) {
    setBusy(true);
    setError("");

    try {
      await call(name, input);
      setOverview(await call("meetings"));
    } catch (reason) {
      setError(formatError(reason));
    } finally {
      setBusy(false);
    }
  }

  const meetings = overview?.meetings ?? [];
  const live = meetings.filter(isActive);

  const deleteDialog = (
    <MeetingDeleteDialog
      call={call}
      meeting={deleting}
      onClose={() => setDeleting(null)}
      onDeleted={(id) => {
        setSelected(null);
        setOverview((previous) =>
          previous
            ? {
                ...previous,
                meetings: previous.meetings.filter(
                  (meeting) => meeting.id !== id
                ),
              }
            : previous
        );
      }}
    />
  );

  if (selected) {
    return (
      <section className="meet-page">
        <Transcript
          call={call}
          close={() => setSelected(null)}
          key={selected.id}
          meeting={
            meetings.find((meeting) => meeting.id === selected.id) ?? selected
          }
          onDelete={setDeleting}
          signal={signal}
        />
        {deleteDialog}
      </section>
    );
  }

  return (
    <section className="meet-page">
      <header className="meet-header">
        <div className="meet-row">
          <h1>Google Meet</h1>
          <ConnectionStatus connected={browserCount > 0} overview={overview} />
        </div>
        <div className="meet-row">
          <input
            accept=".md,.markdown,.mp3,.mp4,.mpeg,.mpga,.m4a,.wav,.webm"
            aria-label={t("pages.googleMeet.page.upload")}
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";

              if (file) {
                void upload(file);
              }
            }}
            ref={uploadInput}
            type="file"
          />
          <Button
            disabled={uploading}
            onClick={() => uploadInput.current?.click()}
            title={t("pages.googleMeet.page.uploadHint")}
            variant="outline"
          >
            <Upload01Icon aria-hidden="true" size={16} />
            {uploading
              ? t("pages.googleMeet.page.importing")
              : t("pages.googleMeet.page.uploadFile")}
          </Button>
          <Button
            disabled={!(overview?.enabled && overview.configured)}
            onClick={() => setRecordingPicker(true)}
          >
            <Video01Icon aria-hidden="true" size={16} />
            {t("pages.googleMeet.importRecording")}
          </Button>
          {overview?.canConfigure && (
            <Button
              aria-label={t("pages.googleMeet.page.settings")}
              onClick={() => setSettings(true)}
              size="icon"
              title={t("pages.googleMeet.page.settings")}
              variant="outline"
            >
              <Settings01Icon aria-hidden="true" size={16} />
            </Button>
          )}
        </div>
      </header>
      {overview && (
        <TranscriptionPanel
          onSaved={async () => setOverview(await call("meetings"))}
          overview={overview}
        />
      )}
      {overview && (
        <>
          <ExtensionApproval
            call={call}
            enabled={overview.enabled}
            onApproved={() => setKeysVersion((value) => value + 1)}
          />
          {browserCount === 0 && (
            <LiveCaptureSetup liveReady={overview.liveReady} />
          )}
          <ExtensionKeys
            call={call}
            enabled={overview.enabled}
            key={keysVersion}
            onLoaded={setBrowserCount}
            signal={signal}
          />
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {live.map((meeting) => (
        <LiveMeeting
          busy={busy}
          call={call}
          key={meeting.id}
          meeting={meeting}
          onOpen={setSelected}
          onStop={(meetingId) => void action("leave", { meetingId })}
          signal={signal}
        />
      ))}
      {overview ? (
        <MeetingHistory meetings={meetings} onOpen={setSelected} />
      ) : (
        <p>{t("pages.googleMeet.loading")}</p>
      )}
      {deleteDialog}
      {recordingPicker && (
        <RecordingPicker call={call} close={() => setRecordingPicker(false)} />
      )}
      {settings && (
        <Settings
          call={call}
          close={() => setSettings(false)}
          enabled={overview?.enabled !== false}
        />
      )}
    </section>
  );
}

export function GoogleMeetPage() {
  const { activeOrg } = useAuth();

  if (!activeOrg) {
    return <p role="alert">{t("pages.googleMeet.page.memberRequired")}</p>;
  }

  return <OrganizationMeetPage key={activeOrg.id} orgId={activeOrg.id} />;
}

function OrganizationMeetPage({ orgId }: { orgId: string }) {
  const [scope, setScope] = React.useState<{
    call: MeetCall;
    signal: AbortSignal;
  } | null>(null);

  React.useEffect(() => {
    const abort = new AbortController();
    setScope({
      call: async <Action extends MeetSessionAction>(
        action: Action,
        input?: MeetActionInput,
        signal?: AbortSignal
      ): Promise<MeetActionResults[Action]> => {
        abort.signal.throwIfAborted();

        const result = await client.invokeGoogleMeet(
          action,
          input,
          orgId,
          signal ? AbortSignal.any([abort.signal, signal]) : abort.signal
        );

        abort.signal.throwIfAborted();

        return result;
      },
      signal: abort.signal,
    });

    return () => abort.abort();
  }, [orgId]);

  return scope ? <MeetPage {...scope} /> : null;
}
