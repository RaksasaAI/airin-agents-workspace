import { useQuery } from "@tanstack/react-query";
import {
  isHtmlArtifactMimeType,
  isImageArtifactMimeType,
  isTextArtifactMimeType,
  isVideoArtifactMimeType,
  looksLikeUtf8Text,
  resolveArtifactMimeType,
} from "@/lib/chat-artifacts";
import { client } from "@/lib/client";
import { t } from "@/lib/i18n";
import { buildPublicArtifactShareUrl } from "@/lib/public-artifact-share-url";

interface PublicShareMetadata {
  filename: string;
  inlineAllowed: boolean;
  mimeType: string;
  sizeBytes: number;
}

export interface PublicArtifactShareData {
  content: string | null;
  metadata: PublicShareMetadata;
}

async function loadPublicArtifactShare(
  token: string
): Promise<PublicArtifactShareData> {
  const metaResponse = await fetch(
    buildPublicArtifactShareUrl(client.baseUrl, token, "meta=1")
  );

  if (!metaResponse.ok) {
    throw new Error(t("data.share.unavailable"));
  }

  // SAFETY: The enclosing parser checks the value before this conversion.
  const metadata = (await metaResponse.json()) as PublicShareMetadata;

  const resolvedMime = resolveArtifactMimeType(
    metadata.mimeType,
    metadata.filename
  );

  const previewAsHtml = isHtmlArtifactMimeType(resolvedMime);

  // Binary media uses the public share URL as <img>/<video> src — no need to buffer bytes here.
  const previewAsBinaryMedia =
    isImageArtifactMimeType(resolvedMime) ||
    isVideoArtifactMimeType(resolvedMime);

  if (previewAsBinaryMedia) {
    return { content: null, metadata };
  }

  // Text the server sends as a download (JavaScript, XML, CSS) is still read
  // here and shown as code; only the browser's inline rendering is refused.
  const previewAsText = isTextArtifactMimeType(resolvedMime);

  if (!(metadata.inlineAllowed || previewAsHtml || previewAsText)) {
    return { content: null, metadata };
  }

  const contentResponse = await fetch(
    buildPublicArtifactShareUrl(client.baseUrl, token)
  );

  if (!contentResponse.ok) {
    throw new Error(t("data.share.unavailable"));
  }

  const bytes = new Uint8Array(await contentResponse.arrayBuffer());

  const contentType = resolveArtifactMimeType(
    contentResponse.headers.get("Content-Type") ?? metadata.mimeType,
    metadata.filename
  );

  if (isHtmlArtifactMimeType(contentType)) {
    return {
      content: new TextDecoder().decode(bytes),
      metadata,
    };
  }

  if (looksLikeUtf8Text(bytes)) {
    return {
      content: new TextDecoder().decode(bytes),
      metadata,
    };
  }

  return { content: null, metadata };
}

export function usePublicArtifactShare(token: string) {
  return useQuery({
    enabled: token.length > 0,
    queryFn: () => loadPublicArtifactShare(token),
    queryKey: ["public-artifact-share", token],
  });
}
