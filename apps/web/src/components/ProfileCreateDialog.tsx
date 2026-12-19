import type { AgentCharacterId } from "@airin/core/agent-marketplace";
import type {
  AcpAgentPresetSummary,
  ImageAttachment,
  ToolSummary,
} from "@airin/core/contract";
import { parseDataUrl } from "@airin/core/message-content";
import { Button } from "@airin/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { Spinner } from "@airin/ui/spinner";
import {
  type ChangeEvent,
  type FormEvent,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  BUILT_IN_AGENT,
  ProfileCreateDialogForm,
} from "@/components/profile-create-dialog-form";
import {
  useAssignToolMutation,
  useCreateProfileMutation,
  useCreateProfileWithSuperAirinMutation,
  useUpdateProfileMutation,
  useUploadProfileAvatarMutation,
} from "@/hooks/use-resource-mutations";
import { characterIdToFile } from "@/lib/agent-character-avatar";
import { formatError } from "@/lib/client";
import { t } from "@/lib/i18n";
import { readFileAsDataUrl } from "../lib/read-file-as-data-url";

const DEFAULT_TOOL_IDS = ["web_search", "web_fetch", "write_file"];

function fileToImageAttachment(file: File): Promise<ImageAttachment | null> {
  return readFileAsDataUrl(file).then(parseDataUrl, () => null);
}

interface ProfileCreateDialogProps {
  agentPresets: AcpAgentPresetSummary[];
  onAskSuperAirin?: () => void;
  onCreated: (profileId: string) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  tools: ToolSummary[];
}

const defaultCreatePrompt = "You are a helpful assistant.";

function nameFromPrompt(prompt: string) {
  const words = prompt.trim().split(/\s+/).filter(Boolean).slice(0, 4);

  if (words.length === 0) {
    return "New agent";
  }

  const title = words.join(" ").replace(/[.,;:!?]+$/, "");

  return title.charAt(0).toUpperCase() + title.slice(1);
}

const PROFILE_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

type ProfileCreateFormState = {
  submitError: string | null;
  name: string;
  prompt: string;
  profileId: string;
  avatarPreview: string | null;
  agentId: string;
  toolIds: string[];
};

type ProfileCreateFormAction =
  | { type: "reset" }
  | { type: "patch"; values: Partial<ProfileCreateFormState> }
  | { type: "add-tool"; toolId: string }
  | { type: "remove-tool"; toolId: string }
  | {
      type: "set-avatar-preview";
      preview: string | null;
      revokePrevious?: boolean;
    };

const initialProfileCreateFormState: ProfileCreateFormState = {
  agentId: BUILT_IN_AGENT,
  avatarPreview: null,
  name: "",
  profileId: "",
  prompt: "",
  submitError: null,
  toolIds: [],
};

function initProfileCreateFormState(
  tools: ToolSummary[]
): ProfileCreateFormState {
  const available = new Set(tools.map((tool) => tool.id));

  return {
    ...initialProfileCreateFormState,
    toolIds: DEFAULT_TOOL_IDS.filter((id) => available.has(id)),
  };
}

function profileCreateFormReducer(
  state: ProfileCreateFormState,
  action: ProfileCreateFormAction
): ProfileCreateFormState {
  switch (action.type) {
    case "reset":
      if (state.avatarPreview) {
        URL.revokeObjectURL(state.avatarPreview);
      }

      return initialProfileCreateFormState;
    case "patch":
      return { ...state, ...action.values };
    case "add-tool":
      if (!action.toolId || state.toolIds.includes(action.toolId)) {
        return state;
      }

      return { ...state, toolIds: [...state.toolIds, action.toolId] };
    case "remove-tool":
      return {
        ...state,
        toolIds: state.toolIds.filter((id) => id !== action.toolId),
      };
    case "set-avatar-preview": {
      if (action.revokePrevious && state.avatarPreview) {
        URL.revokeObjectURL(state.avatarPreview);
      }

      return { ...state, avatarPreview: action.preview };
    }

    default:
      return state;
  }
}

export function ProfileCreateDialog({
  agentPresets,
  open,
  tools,
  onCreated,
  onOpenChange,
  onAskSuperAirin,
}: ProfileCreateDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      {open ? (
        <ProfileCreateDialogContent
          agentPresets={agentPresets}
          onAskSuperAirin={onAskSuperAirin}
          onCreated={onCreated}
          onOpenChange={onOpenChange}
          tools={tools}
        />
      ) : null}
    </Dialog>
  );
}

function ProfileCreateDialogContent({
  agentPresets,
  tools,
  onCreated,
  onOpenChange,
  onAskSuperAirin,
}: {
  agentPresets: AcpAgentPresetSummary[];
  tools: ToolSummary[];
  onCreated: (profileId: string) => void;
  onOpenChange: (open: boolean) => void;
  onAskSuperAirin?: () => void;
}) {
  const createMutation = useCreateProfileMutation();
  const superAirinCreateMutation = useCreateProfileWithSuperAirinMutation();
  const uploadAvatarMutation = useUploadProfileAvatarMutation();
  const assignToolMutation = useAssignToolMutation();
  const updateProfileMutation = useUpdateProfileMutation();
  const createAvatarInputRef = useRef<HTMLInputElement>(null);
  const [characterId, setCharacterId] = useState<AgentCharacterId | null>(null);

  const [form, dispatch] = useReducer(
    profileCreateFormReducer,
    tools,
    initProfileCreateFormState
  );

  const avatarFileRef = useRef<File | null>(null);

  const busy =
    createMutation.isPending ||
    superAirinCreateMutation.isPending ||
    uploadAvatarMutation.isPending ||
    assignToolMutation.isPending ||
    updateProfileMutation.isPending;

  const profileIdTrimmed = form.profileId.trim();

  const profileIdValid =
    !profileIdTrimmed || PROFILE_ID_PATTERN.test(profileIdTrimmed);

  const profileIdHasValue = form.profileId.length > 0;

  const profileIdHelpText = profileIdValid
    ? t("shell2.profileCreate.idHelp")
    : t("shell2.profileCreate.idInvalid");

  const toolIdSet = useMemo(() => new Set(form.toolIds), [form.toolIds]);

  function handleAvatarSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) {
      return;
    }

    setCharacterId(null);
    dispatch({ type: "patch", values: { submitError: null } });
    dispatch({
      preview: null,
      revokePrevious: true,
      type: "set-avatar-preview",
    });
    avatarFileRef.current = file;
    dispatch({
      preview: URL.createObjectURL(file),
      revokePrevious: false,
      type: "set-avatar-preview",
    });
  }

  async function handleCharacterSelect(nextId: AgentCharacterId) {
    dispatch({ type: "patch", values: { submitError: null } });

    try {
      const file = await characterIdToFile(nextId);
      setCharacterId(nextId);
      avatarFileRef.current = file;
      dispatch({
        preview: URL.createObjectURL(file),
        revokePrevious: true,
        type: "set-avatar-preview",
      });
    } catch (failure) {
      dispatch({
        type: "patch",
        values: { submitError: formatError(failure) },
      });
    }
  }

  function handleToolToggle(toolId: string, checked: boolean) {
    dispatch({ type: "patch", values: { submitError: null } });
    dispatch({ toolId, type: checked ? "add-tool" : "remove-tool" });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (!profileIdValid || busy) {
      dispatch({
        type: "patch",
        values: {
          submitError: t("shell2.profileCreate.idInvalid"),
        },
      });

      return;
    }

    dispatch({ type: "patch", values: { submitError: null } });

    try {
      const prompt = form.prompt.trim();

      const response =
        prompt && !profileIdTrimmed
          ? await superAirinCreateMutation.mutateAsync({
              name: form.name.trim() || undefined,
              prompt,
            })
          : await createMutation.mutateAsync({
              id: profileIdTrimmed || undefined,
              name: form.name.trim() || nameFromPrompt(prompt),
              systemPrompt: prompt || defaultCreatePrompt,
            });

      const avatarFile = avatarFileRef.current;

      if (avatarFile) {
        const attachment = await fileToImageAttachment(avatarFile);

        if (attachment) {
          await uploadAvatarMutation.mutateAsync({
            attachment,
            profileId: response.profile.id,
          });
        } else {
          dispatch({
            type: "patch",
            values: {
              submitError: t("shell2.profileCreate.imageUnreadable"),
            },
          });
        }
      }

      if (form.toolIds.length > 0) {
        await assignToolMutation.mutateAsync({
          profileId: response.profile.id,
          toolId: form.toolIds,
        });
      }

      const acpAgent = agentPresets.find(
        (preset) => preset.id === form.agentId
      )?.agent;

      if (acpAgent) {
        await updateProfileMutation.mutateAsync({
          input: { acpAgent },
          profileId: response.profile.id,
        });
      }

      onOpenChange(false);
      onCreated(response.profile.id);
    } catch (error) {
      dispatch({ type: "patch", values: { submitError: formatError(error) } });
    }
  }

  return (
    <DialogContent className="flex max-h-[min(90dvh,48rem)] flex-col gap-5 overflow-hidden p-5 sm:max-w-2xl">
      <form
        className="flex min-h-0 flex-1 flex-col gap-5"
        onSubmit={handleSubmit}
      >
        <DialogHeader className="gap-2">
          <DialogTitle className="text-xl">
            {t("shell2.profileCreate.title")}
          </DialogTitle>
          {onAskSuperAirin ? (
            <DialogDescription>
              {t("shell2.profileCreate.askPrefix")}{" "}
              <button
                className="text-foreground underline underline-offset-2"
                disabled={busy}
                onClick={() => {
                  onOpenChange(false);
                  onAskSuperAirin();
                }}
                type="button"
              >
                {t("shell2.profileCreate.askAirin")}
              </button>{" "}
              {t("shell2.profileCreate.askSuffix")}
            </DialogDescription>
          ) : null}
        </DialogHeader>

        <ProfileCreateDialogForm
          agentId={form.agentId}
          agentPresets={agentPresets}
          avatarInputRef={createAvatarInputRef}
          avatarPreview={form.avatarPreview}
          busy={busy}
          characterId={characterId}
          name={form.name}
          onAgentChange={(agentId) => {
            dispatch({ type: "patch", values: { agentId, submitError: null } });
          }}
          onAvatarSelected={handleAvatarSelected}
          onCharacterSelect={(nextId) => {
            void handleCharacterSelect(nextId);
          }}
          onClearAvatar={() => {
            setCharacterId(null);
            dispatch({ type: "patch", values: { submitError: null } });
            dispatch({
              preview: null,
              revokePrevious: true,
              type: "set-avatar-preview",
            });
            avatarFileRef.current = null;
          }}
          onNameChange={(value) => {
            dispatch({
              type: "patch",
              values: { name: value, submitError: null },
            });
          }}
          onProfileIdChange={(value) => {
            dispatch({
              type: "patch",
              values: { profileId: value, submitError: null },
            });
          }}
          onPromptChange={(value) => {
            dispatch({
              type: "patch",
              values: { prompt: value, submitError: null },
            });
          }}
          onToolsChange={(toolIds) => {
            dispatch({ type: "patch", values: { submitError: null, toolIds } });
          }}
          onToolToggle={handleToolToggle}
          profileId={form.profileId}
          profileIdHasValue={profileIdHasValue}
          profileIdHelpText={profileIdHelpText}
          profileIdValid={profileIdValid}
          prompt={form.prompt}
          selectedToolIds={toolIdSet}
          submitError={form.submitError}
          tools={tools}
        />

        <DialogFooter className="mx-0 mb-0 gap-2 border-t-0 bg-transparent p-0 sm:justify-end">
          <Button
            disabled={busy}
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            {t("shell2.ownerCommon.cancel")}
          </Button>
          <Button disabled={busy || !profileIdValid} type="submit">
            {busy ? (
              <Spinner className="size-4" />
            ) : (
              t("shell2.profileCreate.submit")
            )}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
