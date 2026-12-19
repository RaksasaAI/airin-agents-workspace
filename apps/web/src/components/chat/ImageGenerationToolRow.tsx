import { ImageGeneration } from "@/components/chat/ImageGeneration";
import { useAuthenticatedImagePreview } from "@/components/chat/use-artifact-preview-content";
import type { ChatListItem } from "@/lib/chat-history";
import {
  buildGenerateImageToolState,
  shouldRenderGenerateImageToolRow,
} from "@/lib/chat-stream-image-generation";
import { t } from "@/lib/i18n";

export function ImageGenerationToolRow({
  message,
  profileId,
}: {
  message: ChatListItem;
  profileId?: string | null;
}) {
  const state = buildGenerateImageToolState(message);

  const shouldFetch =
    shouldRenderGenerateImageToolRow(message) && state.status === "done";

  const preview = useAuthenticatedImagePreview(
    shouldFetch ? profileId : null,
    shouldFetch ? state.artifactPath : null
  );

  if (!shouldRenderGenerateImageToolRow(message)) {
    return null;
  }

  const missingProfile = shouldFetch && !profileId?.trim();

  const error =
    state.error ??
    preview.error ??
    (missingProfile ? t("chat.imageGen.previewUnavailable") : null);

  return (
    <div className="w-full max-w-full">
      <ImageGeneration
        aspect={state.aspect}
        done={state.status === "done"}
        error={error}
        imageUrl={preview.url}
        prompt={state.prompt}
        resolution={state.resolution}
      />
    </div>
  );
}
