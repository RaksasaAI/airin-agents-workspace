import { Button } from "@airin/ui/button";
import { Notification01Icon } from "hugeicons-react";
import { useEffect, useState } from "react";
import {
  REPLY_READY_AWAY,
  readMissedReply,
  useWebPush,
  webPushSupported,
} from "@/hooks/use-web-push";
import { t } from "@/lib/i18n";

const DISMISSED_KEY = "airin.webPushPrompt.dismissed";

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * One-time offer to turn on reply notifications for this device. It waits
 * until a reply finishes while the user is away, when the offer is useful.
 */
export function WebPushPrompt() {
  const { busy, enabled, error, setPush } = useWebPush();
  const [dismissed, setDismissed] = useState(readDismissed);
  const [missedReply, setMissedReply] = useState(readMissedReply);

  useEffect(() => {
    const onAway = () => setMissedReply(true);
    window.addEventListener(REPLY_READY_AWAY, onAway);

    return () => window.removeEventListener(REPLY_READY_AWAY, onAway);
  }, []);

  if (
    !(webPushSupported && missedReply) ||
    dismissed ||
    enabled !== false ||
    Notification.permission === "denied"
  ) {
    return null;
  }

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Private mode: it asks again next visit, which is the safe side.
    }

    setDismissed(true);
  };

  return (
    <div
      aria-label={t("shell2.webPush.label")}
      className="pointer-events-auto fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-50 flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-lg sm:inset-x-auto sm:right-4 sm:w-80"
      id="web-push-prompt"
      role="status"
    >
      <div className="flex gap-3">
        <Notification01Icon
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-primary"
        />
        <div className="min-w-0">
          <p className="font-medium text-foreground text-sm">
            {t("shell2.webPush.question")}
          </p>
          {error ? (
            <p className="mt-1 text-destructive text-xs leading-snug">
              {error}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button
          disabled={busy}
          onClick={dismiss}
          size="sm"
          type="button"
          variant="ghost"
        >
          {t("shell2.webPush.noThanks")}
        </Button>
        <Button
          disabled={busy}
          onClick={() => {
            setPush(true).catch(() => undefined);
          }}
          size="sm"
          type="button"
        >
          {t("shell2.webPush.turnOn")}
        </Button>
      </div>
    </div>
  );
}
