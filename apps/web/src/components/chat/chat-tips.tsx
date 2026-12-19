import { cn } from "@airin/ui/utils";
import { AlertCircleIcon, BulbIcon } from "hugeicons-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { type MessageKey, t } from "@/lib/i18n";

const TIPS: readonly MessageKey[] = [
  "chat.tips.airinProfile",
  "chat.tips.slashSkill",
  "chat.tips.switchProfiles",
];

const TIP_INTERVAL_MS = 10_000;

export function ChatComposerNotice({
  children,
  className,
  role,
}: {
  children: React.ReactNode;
  className?: string;
  role?: React.AriaRole;
}) {
  return (
    <div className="-mb-3 px-4">
      <div
        className={cn(
          "relative overflow-hidden rounded-t-xl border-border border-x border-t bg-card px-3 pt-1.5 pb-4.5",
          className
        )}
        role={role}
      >
        {children}
      </div>
    </div>
  );
}

export function ChatComposerError({ message }: { message: string }) {
  // Server errors are English ("…in Settings"); errors written here follow
  // the app language. Link whichever word the message holds.
  const settingsLabel =
    [t("owner.settings"), "Settings"].find((label) =>
      message.includes(label)
    ) ?? "Settings";

  const [before, after] = message.split(settingsLabel);

  return (
    <ChatComposerNotice role="alert">
      <div className="flex items-start gap-2 text-muted-foreground text-xs sm:items-center">
        <AlertCircleIcon
          aria-hidden
          className="mt-0.5 size-3 shrink-0 text-destructive/80 sm:mt-0"
        />
        <div className="relative min-w-0 flex-1 sm:min-h-4">
          <span className="block text-destructive/90 leading-relaxed">
            {after === undefined ? (
              message
            ) : (
              <>
                {before}
                <Link
                  className="font-medium underline underline-offset-2 hover:text-destructive"
                  to="/settings/preferences"
                >
                  {settingsLabel}
                </Link>
                {after}
              </>
            )}
          </span>
        </div>
      </div>
    </ChatComposerNotice>
  );
}

export function ChatTips({ className }: { className?: string }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((current) => (current + 1) % TIPS.length);
    }, TIP_INTERVAL_MS);

    return () => clearInterval(id);
  }, []);

  return (
    <ChatComposerNotice className={className}>
      <div className="flex items-center gap-2 text-muted-foreground text-xs">
        <BulbIcon aria-hidden className="size-3 shrink-0 text-primary/80" />
        <div className="relative min-h-4 flex-1 overflow-hidden">
          <span
            aria-live="polite"
            className="chat-tip-slide-up block truncate"
            key={index}
          >
            {t(TIPS[index] ?? "chat.tips.airinProfile")}
          </span>
        </div>
      </div>
    </ChatComposerNotice>
  );
}
