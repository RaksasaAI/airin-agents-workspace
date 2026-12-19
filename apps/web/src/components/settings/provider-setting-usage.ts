import type { ProviderInstanceSummary } from "@airin/core/contract";
import { useMemo } from "react";
import {
  useImageGenerationSettings,
  useModelsQuery,
  useTranscriptionSettings,
  useVisionSettings,
} from "@/hooks/use-app-queries";
import { t } from "@/lib/i18n";
import {
  decodeModelSelection,
  groupModelsByProvider,
  profileModelSelectionValue,
} from "@/lib/models";

// The Defaults settings that use this provider, for Remove and Manage.
export function useProviderSettingUsage(instance: ProviderInstanceSummary) {
  const { data: modelsResponse } = useModelsQuery();
  const { data: vision } = useVisionSettings();
  const { data: transcription } = useTranscriptionSettings();
  const { data: imageGeneration } = useImageGenerationSettings();

  return useMemo(() => {
    const groups = groupModelsByProvider(modelsResponse?.models ?? []);

    // Settings that pick a model from this provider lose it on remove.
    // [setting name, short name for Manage, model]
    const settingModels: Array<[string, string, string | null | undefined]> = [
      [
        t("admin.provider.usageVision"),
        t("admin.provider.usageVisionShort"),
        vision?.model,
      ],
      [
        t("admin.provider.usageTranscription"),
        t("admin.provider.usageTranscriptionShort"),
        transcription?.model,
      ],
      [
        t("admin.provider.usageImageGen"),
        t("admin.provider.usageImageGenShort"),
        imageGeneration?.model,
      ],
    ];

    // With no model saved, images come from a connected ChatGPT. Removing the
    // last one leaves image generation with no provider.
    const lastChatgpt =
      instance.type === "chatgpt" &&
      !groups.some(
        (group) =>
          group.providerId !== instance.id &&
          group.models.some((model) => model.provider === "chatgpt")
      );

    // Manage marks the model each setting uses.
    const modelUsage: Record<string, string[]> = {};

    for (const [, shortName, model] of settingModels) {
      const resolved = model
        ? decodeModelSelection(profileModelSelectionValue(model, groups))
        : null;

      if (resolved?.providerId === instance.id) {
        modelUsage[resolved.modelId] = [
          ...(modelUsage[resolved.modelId] ?? []),
          shortName,
        ];
      }
    }

    const usedBy = settingModels.flatMap(([name, , model], index) => {
      if (!model) {
        // The last row is image generation.
        return index === settingModels.length - 1 && lastChatgpt ? [name] : [];
      }

      const resolved = decodeModelSelection(
        profileModelSelectionValue(model, groups)
      );

      return resolved?.providerId === instance.id ? [name] : [];
    });

    return { modelUsage, usedBy };
  }, [
    imageGeneration?.model,
    instance.id,
    instance.type,
    modelsResponse?.models,
    transcription?.model,
    vision?.model,
  ]);
}
