import type { ArtifactFile } from "@airin/core/contract";
import {
  isDocxFile,
  isHtmlArtifactMimeType,
  isImageArtifactMimeType,
  isLegacyDocFile,
  isMarkdownArtifactMimeType,
  isTextArtifactMimeType,
  isVideoArtifactMimeType,
  resolveArtifactMimeType,
} from "@/lib/chat-artifacts";
import { t } from "@/lib/i18n";

const ARTIFACT_TYPE_FILTERS = [
  "all",
  "markdown",
  "html",
  "image",
  "video",
  "document",
  "text",
  "other",
] as const;

export type ArtifactTypeFilter = (typeof ARTIFACT_TYPE_FILTERS)[number];

export const ARTIFACT_TYPE_FILTER_LABELS: Record<ArtifactTypeFilter, string> = {
  get all() {
    return t("soul.artifacts.all");
  },
  get document() {
    return t("soul.artifacts.document");
  },
  get html() {
    return t("soul.artifacts.html");
  },
  get image() {
    return t("soul.artifacts.image");
  },
  get markdown() {
    return t("soul.artifacts.markdown");
  },
  get other() {
    return t("soul.artifacts.other");
  },
  get text() {
    return t("soul.artifacts.text");
  },
  get video() {
    return t("soul.artifacts.video");
  },
};

export function classifyArtifactType(
  artifact: ArtifactFile
): Exclude<ArtifactTypeFilter, "all"> {
  const mimeType = resolveArtifactMimeType(
    artifact.mimeType,
    artifact.filename
  );

  if (isMarkdownArtifactMimeType(mimeType)) {
    return "markdown";
  }

  if (isHtmlArtifactMimeType(mimeType)) {
    return "html";
  }

  if (isImageArtifactMimeType(mimeType)) {
    return "image";
  }

  if (isVideoArtifactMimeType(mimeType)) {
    return "video";
  }

  if (
    isDocxFile(artifact.filename, mimeType) ||
    isLegacyDocFile(artifact.filename, mimeType) ||
    mimeType === "application/pdf"
  ) {
    return "document";
  }

  if (isTextArtifactMimeType(mimeType)) {
    return "text";
  }

  return "other";
}

export function artifactMatchesTypeFilter(
  artifact: ArtifactFile,
  filter: ArtifactTypeFilter
): boolean {
  return filter === "all" || classifyArtifactType(artifact) === filter;
}

/** Type options present in the list (plus `all`), ordered for the filter menu. */
export function availableArtifactTypeFilters(
  artifacts: ArtifactFile[]
): ArtifactTypeFilter[] {
  const present = new Set(artifacts.map(classifyArtifactType));

  return ARTIFACT_TYPE_FILTERS.filter(
    (filter) => filter === "all" || present.has(filter)
  );
}
