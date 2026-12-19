import type { ArtifactPreviewMode } from "@/components/chat/artifact-preview-mode-toggle";
import { clampAttachmentPanelWidth } from "@/components/chat/attachment-panel-width";
import { isXlsxFile } from "@/lib/artifact-spreadsheet";
import {
  artifactCodeLanguage,
  isDelimitedSpreadsheetFile,
  isDocxFile,
  isHtmlArtifactMimeType,
  isImageArtifactMimeType,
  isLegacyDocFile,
  isMarkdownArtifactMimeType,
  isVideoArtifactMimeType,
} from "@/lib/chat-artifacts";
import { t } from "@/lib/i18n";
import { formatBytes } from "@/lib/knowledge-base-files";

/** HTML artifacts and plugin pages are full layouts; give them room. */
export const WIDE_ARTIFACT_PANEL_WIDTH = 768;

const NARROW_ARTIFACT_PANEL_WIDTH = 448;

/** Videos (often portrait reels) leave chat usable on tablet; avoid the 768 wide default. */
const VIDEO_ARTIFACT_PANEL_WIDTH = 420;

export function artifactPanelDefaultWidth(
  filename: string,
  mimeType: string
): number {
  const isHtml = isHtmlArtifactMimeType(mimeType);
  const isImage = isImageArtifactMimeType(mimeType);
  const isVideo = isVideoArtifactMimeType(mimeType);

  const isWordDocument =
    isDocxFile(filename, mimeType) || isLegacyDocFile(filename, mimeType);

  const isMarkdown = isMarkdownArtifactMimeType(mimeType) || isWordDocument;

  const isSpreadsheet =
    isDelimitedSpreadsheetFile(filename, mimeType) ||
    isXlsxFile(filename, mimeType);

  const language = artifactCodeLanguage(filename);

  const baseWidth = isVideo
    ? VIDEO_ARTIFACT_PANEL_WIDTH
    : isHtml || isImage || isMarkdown || isSpreadsheet || language
      ? WIDE_ARTIFACT_PANEL_WIDTH
      : NARROW_ARTIFACT_PANEL_WIDTH;

  return clampAttachmentPanelWidth(baseWidth);
}

export function artifactCanTogglePreviewSource({
  isHtml,
  isMarkdown,
  isSpreadsheet = false,
}: {
  isHtml: boolean;
  isMarkdown: boolean;
  isSpreadsheet?: boolean;
}): boolean {
  return isHtml || isMarkdown || isSpreadsheet;
}

function artifactPanelHeadingName(filename: string): string {
  const slash = filename.lastIndexOf("/");
  const base = slash >= 0 ? filename.slice(slash + 1) : filename;
  const dot = base.lastIndexOf(".");

  if (dot <= 0) {
    return base;
  }

  return base.slice(0, dot);
}

function artifactPanelTypeLabel({
  filename,
  mimeType,
}: {
  filename: string;
  mimeType: string;
}): string {
  if (isHtmlArtifactMimeType(mimeType)) {
    return "HTML";
  }

  if (
    isMarkdownArtifactMimeType(mimeType) ||
    isDocxFile(filename, mimeType) ||
    isLegacyDocFile(filename, mimeType)
  ) {
    return "Markdown";
  }

  if (isDelimitedSpreadsheetFile(filename, mimeType)) {
    return filename.toLowerCase().endsWith(".tsv") ? "TSV" : "CSV";
  }

  const language = artifactCodeLanguage(filename);

  if (language) {
    return language.toUpperCase();
  }

  const subtype = mimeType.split("/")[1]?.trim();

  return subtype ? subtype.toUpperCase() : "FILE";
}

export function artifactPanelHeaderMeta({
  filename,
  mimeType,
  sizeBytes = 0,
  streaming = false,
  showPreviewToggle,
}: {
  filename: string;
  mimeType: string;
  sizeBytes?: number;
  streaming?: boolean;
  showPreviewToggle: boolean;
}) {
  if (showPreviewToggle) {
    return {
      subtitle: null,
      title: artifactPanelHeadingName(filename),
      typeLabel: artifactPanelTypeLabel({ filename, mimeType }),
    };
  }

  return {
    subtitle: artifactPanelSubtitle({ mimeType, sizeBytes, streaming }),
    title: filename,
    typeLabel: null,
  };
}

export function artifactPanelBodyClassName({
  isHtml,
  isImage,
  isVideo = false,
  isMarkdown,
  isSpreadsheet = false,
  previewMode = "preview",
}: {
  isHtml: boolean;
  isImage: boolean;
  isVideo?: boolean;
  isMarkdown: boolean;
  isSpreadsheet?: boolean;
  previewMode?: ArtifactPreviewMode;
}): string | undefined {
  if (isHtml || isImage || isVideo || isSpreadsheet) {
    return "flex flex-col overflow-hidden p-0";
  }

  if (!isMarkdown || previewMode === "source") {
    return "flex flex-col overflow-hidden p-0";
  }

  return "artifact-preview-panel";
}

function artifactPanelSubtitle({
  mimeType,
  sizeBytes = 0,
  streaming = false,
}: {
  mimeType: string;
  sizeBytes?: number;
  streaming?: boolean;
}): string {
  const parts = [mimeType];

  if (streaming) {
    parts.push(t("chat.artifactPanel.writing"));
  } else if (sizeBytes > 0) {
    parts.push(formatBytes(sizeBytes));
  }

  return parts.join(" · ");
}

export function downloadActionLabel(mimeType: string): string {
  if (isHtmlArtifactMimeType(mimeType)) {
    return t("chat.artifactPanel.downloadHtml");
  }

  if (isDocxFile("", mimeType) || isLegacyDocFile("", mimeType)) {
    return t("chat.artifactPanel.downloadWord");
  }

  if (isMarkdownArtifactMimeType(mimeType)) {
    return t("chat.artifactPanel.downloadMarkdown");
  }

  if (
    mimeType === "text/csv" ||
    mimeType === "application/csv" ||
    mimeType === "text/tab-separated-values"
  ) {
    return mimeType === "text/tab-separated-values"
      ? t("chat.artifactPanel.downloadTsv")
      : t("chat.artifactPanel.downloadCsv");
  }

  if (isImageArtifactMimeType(mimeType)) {
    return t("chat.artifactPanel.downloadImage");
  }

  if (isVideoArtifactMimeType(mimeType)) {
    return t("chat.artifactPanel.downloadVideo");
  }

  if (mimeType === "application/json") {
    return t("chat.artifactPanel.downloadJson");
  }

  return t("chat.artifactPanel.download");
}
