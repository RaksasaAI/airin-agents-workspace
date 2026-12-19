import { Button } from "@airin/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@airin/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@airin/ui/tooltip";
import { cn } from "@airin/ui/utils";
import {
  ArrowDown01Icon,
  Csv02Icon,
  Download04Icon,
  File01Icon,
  Globe02Icon,
  Image01Icon,
  LinkSquare02Icon,
  Video01Icon,
  ViewIcon,
  Xls02Icon,
} from "hugeicons-react";
import { InlineArtifactImageFrame } from "@/components/chat/inline-artifact-image-frame";
import { useArtifactAttachmentPreviewPanel } from "@/components/chat/use-artifact-attachment-preview-panel";
import { isXlsxFile } from "@/lib/artifact-spreadsheet";
import {
  buildArtifactContentUrl,
  type ChatArtifactRef,
  isImageArtifactMimeType,
} from "@/lib/chat-artifacts";
import { client } from "@/lib/client";
import { type MessageKey, t } from "@/lib/i18n";
import { formatBytes } from "@/lib/knowledge-base-files";

interface ArtifactAttachmentPreviewProps {
  artifact: ChatArtifactRef;
  className?: string;
  id: string;
  profileId: string;
  /** Renders a lazy inline thumbnail above the file actions (chat turns). */
  showInlineImagePreview?: boolean;
  /** `overlay` makes the containing file card the preview target. */
  variant?: "chip" | "icon" | "overlay";
}

export function ArtifactAttachmentPreview({
  profileId,
  id,
  artifact,
  className,
  showInlineImagePreview = false,
  variant = "chip",
}: ArtifactAttachmentPreviewProps) {
  const effectiveProfileId = artifact.ownerProfileId ?? profileId;

  const { isImage, isVideo, openPanel } = useArtifactAttachmentPreviewPanel({
    artifact,
    id,
    // Preview, download, share and save all go through this id.
    profileId: effectiveProfileId,
  });

  if (variant === "overlay") {
    return (
      <button
        aria-label={t("chat.fileCard.viewFile", {
          filename: artifact.filename,
        })}
        className={cn(
          "absolute inset-0 cursor-pointer rounded-[inherit] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
          className
        )}
        onClick={openPanel}
        type="button"
      />
    );
  }

  if (variant === "icon") {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              aria-label={t("chat.fileCard.view")}
              className={className}
              onClick={openPanel}
              size="icon-sm"
              title={t("chat.fileCard.view")}
              type="button"
              variant="outline"
            >
              <ViewIcon aria-hidden className="size-3.5" />
            </Button>
          }
        />
        <TooltipContent side="top" sideOffset={8}>
          {t("chat.fileCard.view")}
        </TooltipContent>
      </Tooltip>
    );
  }

  const showInline =
    showInlineImagePreview &&
    (isImage || isImageArtifactMimeType(artifact.mimeType)) &&
    !isVideo;

  const fileCard = (
    <FilePreviewCard
      artifact={artifact}
      className={className}
      isImage={isImage}
      isVideo={isVideo}
      onDownload={() => {
        const link = document.createElement("a");
        link.href = `${client.baseUrl}${buildArtifactContentUrl(effectiveProfileId, artifact.path)}`;
        link.download = artifact.filename;
        document.body.append(link);
        link.click();
        link.remove();
      }}
      onOpen={openPanel}
    />
  );

  if (!showInline) {
    return fileCard;
  }

  return (
    <div
      className={cn("flex w-full min-w-0 max-w-full flex-col gap-2", className)}
    >
      <InlineArtifactImageFrame
        artifact={artifact}
        onOpen={openPanel}
        profileId={effectiveProfileId}
      />
      {fileCard}
    </div>
  );
}

const FILE_TYPE_LABEL_KEYS = new Map<string, MessageKey>([
  ["Archive", "chat.fileCard.typeArchive"],
  ["File", "chat.fileCard.typeFile"],
  ["Image", "chat.fileCard.typeImage"],
  ["Text", "chat.fileCard.typeText"],
  ["Video", "chat.fileCard.typeVideo"],
  ["Website", "chat.fileCard.typeWebsite"],
]);

/** The shown (translated) text for a file card's type label. */
function fileTypeDisplayLabel(label: string): string {
  const key = FILE_TYPE_LABEL_KEYS.get(label);

  return key ? t(key) : label;
}

/** The label, icon and icon color a file card shows for one file. */
function fileCardKind(
  artifact: ChatArtifactRef,
  isImage: boolean,
  isVideo: boolean
) {
  const excel = isXlsxFile(artifact.filename, artifact.mimeType);
  const extension = artifact.filename.split(".").pop()?.toLowerCase() ?? "";

  const fileTypes = new Map<string, string>([
    ["csv", "CSV"],
    ["doc", "Word"],
    ["docx", "Word"],
    ["htm", "Website"],
    ["html", "Website"],
    ["json", "JSON"],
    ["markdown", "Markdown"],
    ["md", "Markdown"],
    ["pdf", "PDF"],
    ["ppt", "PowerPoint"],
    ["pptx", "PowerPoint"],
    ["tsv", "TSV"],
    ["txt", "Text"],
    ["zip", "Archive"],
  ]);

  const label = excel
    ? "Excel"
    : isImage
      ? "Image"
      : isVideo
        ? "Video"
        : (fileTypes.get(extension) ??
          (extension === artifact.filename.toLowerCase()
            ? "File"
            : extension.toUpperCase()));

  const Icon =
    new Map([
      ["Image", Image01Icon],
      ["Video", Video01Icon],
      ["Website", Globe02Icon],
    ]).get(label) ?? File01Icon;

  const iconColor =
    new Map([
      ["Excel", "text-emerald-600 dark:text-emerald-400"],
      ["Website", "text-sky-500"],
    ]).get(label) ?? "text-muted-foreground";

  return { excel, extension, Icon, iconColor, label };
}

export function FilePreviewCard({
  artifact,
  className,
  isImage,
  isVideo,
  onOpen,
  onDownload,
}: {
  artifact: ChatArtifactRef;
  className?: string;
  isImage: boolean;
  isVideo: boolean;
  onOpen: () => void;
  onDownload: () => void;
}) {
  const { Icon, iconColor, label } = fileCardKind(artifact, isImage, isVideo);

  return (
    <div
      className={cn(
        "flex w-full min-w-0 max-w-full items-center gap-3 rounded-xl border border-border bg-muted/50 p-3 transition-colors hover:bg-muted/70 sm:gap-4 sm:p-4",
        className
      )}
    >
      <button
        aria-label={t("chat.fileCard.previewFile", {
          filename: artifact.filename,
        })}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-4"
        onClick={onOpen}
        type="button"
      >
        <span
          className={cn(
            "flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-background",
            iconColor
          )}
        >
          <Icon aria-hidden className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className="block truncate font-medium text-foreground text-sm"
            title={artifact.filename}
          >
            {artifact.filename}
          </span>
          <span className="mt-1 block text-muted-foreground text-xs">
            {fileTypeDisplayLabel(label)}
            {artifact.sizeBytes > 0
              ? ` · ${formatBytes(artifact.sizeBytes)}`
              : ""}
          </span>
        </span>
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={t("chat.fileCard.openInFile", {
                filename: artifact.filename,
              })}
              className="min-h-11 shrink-0 gap-1.5 sm:gap-2"
              size="sm"
              variant="outline"
            />
          }
        >
          {t("chat.fileCard.openIn")}{" "}
          <ArrowDown01Icon aria-hidden className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onOpen}>
            <ViewIcon aria-hidden className="size-4" />
            {t("chat.fileCard.preview")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onDownload}>
            <Download04Icon aria-hidden className="size-4" />
            {t("chat.artifactPanel.download")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** A small card with one open button, for files the user sent. */
export function CompactFileCard({
  artifact,
  className,
  isImage,
  isVideo,
  onOpen,
}: {
  artifact: ChatArtifactRef;
  className?: string;
  isImage: boolean;
  isVideo: boolean;
  onOpen: () => void;
}) {
  const { excel, extension, Icon, iconColor, label } = fileCardKind(
    artifact,
    isImage,
    isVideo
  );

  const sheet = excel || label === "CSV" || label === "TSV";
  const FileIcon = label === "CSV" ? Csv02Icon : sheet ? Xls02Icon : Icon;
  const { filename } = artifact;

  return (
    <div
      className={cn(
        "flex w-full min-w-0 max-w-full items-center gap-3 rounded-2xl border border-border bg-background py-2 pr-1 pl-2 dark:bg-secondary",
        className
      )}
    >
      <button
        aria-label={t("chat.fileCard.previewFile", { filename })}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={onOpen}
        type="button"
      >
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl",
            sheet
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
              : cn("bg-muted", iconColor)
          )}
        >
          <FileIcon aria-hidden className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className="block truncate font-medium text-foreground text-sm"
            title={filename}
          >
            {filename}
          </span>
          <span className="block text-muted-foreground text-xs">
            {sheet && extension
              ? t("chat.fileCard.spreadsheetExt", {
                  ext: extension.toUpperCase(),
                })
              : fileTypeDisplayLabel(label)}
          </span>
        </span>
      </button>
      <Button
        aria-label={t("chat.fileCard.openFile", { filename })}
        className="size-11 shrink-0 text-muted-foreground"
        onClick={onOpen}
        size="icon"
        variant="ghost"
      >
        <LinkSquare02Icon aria-hidden className="size-4.5" />
      </Button>
    </div>
  );
}
