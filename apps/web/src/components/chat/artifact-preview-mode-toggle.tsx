import { Button } from "@airin/ui/button";
import { cn } from "@airin/ui/utils";
import { CodeSquareIcon, ViewIcon } from "hugeicons-react";
import { type MessageKey, t } from "@/lib/i18n";

export type ArtifactPreviewMode = "preview" | "source";

const MODES: {
  Icon: typeof ViewIcon;
  label: MessageKey;
  value: ArtifactPreviewMode;
}[] = [
  { Icon: ViewIcon, label: "chat.fileCard.preview", value: "preview" },
  { Icon: CodeSquareIcon, label: "chat.previewMode.code", value: "source" },
];

export function ArtifactPreviewModeToggle({
  mode,
  onChange,
}: {
  mode: ArtifactPreviewMode;
  onChange: (mode: ArtifactPreviewMode) => void;
}) {
  return (
    <div
      aria-label={t("chat.previewMode.label")}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-muted p-0.5"
      role="group"
    >
      {/* Text labels need room; narrow panels (no @lg container) get icons. */}
      {MODES.map(({ Icon, label, value }) => (
        <Button
          aria-label={t(label)}
          aria-pressed={mode === value}
          className={cn(
            "rounded-md @lg:px-3 px-1.5 font-medium",
            mode === value
              ? "bg-background text-foreground shadow-sm hover:bg-background"
              : "text-muted-foreground"
          )}
          key={value}
          onClick={() => onChange(value)}
          size="xs"
          type="button"
          variant="ghost"
        >
          <Icon aria-hidden className="@lg:hidden size-3.5" />
          <span className="@lg:inline hidden">{t(label)}</span>
        </Button>
      ))}
    </div>
  );
}
