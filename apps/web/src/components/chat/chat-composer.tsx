import { hasActiveAgentTodos } from "@airin/core/agent-todo";
import type {
  AgentTodo,
  ChatUsage,
  CheckProviderResponse,
  ProviderModelOption,
  SkillSummary,
} from "@airin/core/contract";
import { MAX_IMAGE_BYTES } from "@airin/core/message-content";
import { Button } from "@airin/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@airin/ui/command";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@airin/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@airin/ui/popover";
import { Spinner } from "@airin/ui/spinner";
import { toast } from "@airin/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@airin/ui/tooltip";
import { cn } from "@airin/ui/utils";
import { useQuery } from "@tanstack/react-query";
import {
  Add01Icon,
  AiChat02Icon,
  Alert02Icon,
  ArrowExpand01Icon,
  ArrowShrink02Icon,
  ArrowUp02Icon,
  Cancel01Icon,
  CommandLineIcon,
  File01Icon,
  Folder01Icon,
  Image01Icon,
  Plug01Icon,
  PuzzleIcon,
  Settings01Icon,
  WifiOff01Icon,
} from "hugeicons-react";
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputHeader,
  PromptInputSubmit,
  usePromptInputAttachments,
  usePromptInputController,
} from "@/components/ai-elements/prompt-input";
import { AgentTodoPanel } from "@/components/chat/AgentTodoPanel";
import {
  ChatMessageQueuePanel,
  type QueuedComposerMessage,
} from "@/components/chat/ChatMessageQueuePanel";
import { ChatAddCapabilitiesDialogs } from "@/components/chat/chat-add-capabilities-dialogs";
import { ChatContextUsageRing } from "@/components/chat/chat-context-usage";
import { ChatPlanUsageBand } from "@/components/chat/chat-plan-usage-band";
import { ImageAttachmentPreview } from "@/components/chat/image-attachment-preview";
import { OwnerEffortPicker } from "@/components/chat/owner-effort-picker";
import { TextAttachmentPreview } from "@/components/chat/text-attachment-preview";
import { useAuth } from "@/context/use-auth";
import { useOptionalChatAttachmentPanel } from "@/context/use-chat-attachment-panel";
import {
  useMcpServersQuery,
  useProfileQuery,
  useSkillsQuery,
  useToolsQuery,
} from "@/hooks/use-app-queries";
import { pluginAgentAccessState, useOrgPlugins } from "@/hooks/use-plugins";
import {
  useAssignMcpServerMutation,
  useUnassignMcpServerMutation,
} from "@/hooks/use-resource-mutations";
import { useSelectProfile } from "@/hooks/use-select-profile";
import type { ChatStatus, FileUIPart } from "@/lib/ai-ui-types";
import {
  type ComposerAddCommandAction,
  type ComposerOpenPlugin,
  getLeadingCommand,
  matchComposerAddCommand,
  matchComposerBtwCommand,
  matchComposerLearningLoopCommand,
  matchComposerNewCommand,
  matchComposerOpenCommand,
} from "@/lib/chat-composer-skills";
import type { ChatContextUsage } from "@/lib/chat-context-usage";
import { storeComposerDraft } from "@/lib/chat-history";
import {
  ALL_ATTACHMENT_ACCEPT,
  isImageFilePart,
  MAX_FOLDER_FILES,
  selectFolderFiles,
} from "@/lib/chat-images";
import {
  composerHitTargetClass,
  composerIconButtonClass,
  composerInputGroupClass,
  composerShellClass,
  composerShellCompactClass,
  composerToolbarClass,
} from "@/lib/chat-stream";
import { formatError } from "@/lib/client";
import { prepareChatUploadFiles } from "@/lib/compress-image";
import { t } from "@/lib/i18n";
import { encodeModelSelection } from "@/lib/models";
import { enabledPluginNavEntries, profilePath } from "@/lib/navigation";
import {
  isPastedTextDocument,
  LONG_PASTE_WORD_THRESHOLD,
} from "@/lib/pasted-text";
import { queryKeys } from "@/lib/query-keys";
import { THINKING_EFFORT_OPTIONS } from "@/lib/thinking-settings";
import { PluginView } from "@/pages/PluginPage";
import { composerActions } from "./chat-composer.shared";
import {
  BtwCommandContext,
  ChatComposerTextarea,
  CommandPrefixContext,
  NewChatCommandContext,
  OpenPluginContext,
  openAttachmentPicker,
  PromptHistoryContext,
} from "./chat-composer-textarea";
import { ChatDictationButton } from "./chat-dictation-button";
import { ChatComposerError, ChatTips } from "./chat-tips";

interface ChatComposerBaseProps {
  busy: boolean;
  canStop: boolean;
  chatStatus: ChatStatus;
  className?: string;
  disabled?: boolean;
  draftStorageKey?: string | null;
  error: string | null;
  footerClassName?: string;
  /** Lets a failed turn's "Switch model" button open the model picker. */
  modelPickerTriggerRef?: RefObject<HTMLButtonElement | null>;
  onEditQueuedMessage?: (id: string, text: string) => void;
  /** `/new` clears the thread and opens a blank chat with this agent. */
  onNewChat?: () => void;
  onRemoveQueuedMessage?: (id: string) => void;
  onSendQueuedMessageNow?: (id: string) => void;
  onStop?: () => void;
  onSubmit: (text: string, files: FileUIPart[]) => void;
  placeholder?: string;
  /**
   * Owned by the caller so it survives the composer remounting when the
   * first send in a new chat changes `session` from null to a real id.
   */
  promptHistoryRef?: RefObject<string[]>;
  queuedMessages?: QueuedComposerMessage[];
  todos?: AgentTodo[];
}

interface ChatComposerMinimalProps extends ChatComposerBaseProps {
  /** Lets the + menu toggle MCP for this agent in Owner chat. */
  profileId?: string | null;
  variant: "minimal";
}

interface ChatComposerFullProps extends ChatComposerBaseProps {
  availableSkills?: SkillSummary[];
  contextUsage?: ChatContextUsage | null;
  currentModelSelection: string | null;
  headerNotice?: ReactNode;
  /** Set on the main chat page: `/btw …` opens a side chat with the question. */
  onBtw?: (question: string) => void;
  onConnectProvider?: () => void;
  onModelChange: (selection: string) => void;
  onThinkingEffortChange?: (effort: string) => void;
  /** Owner chat: hide model names; show ChatGPT-style effort only. */
  ownerEffortMode?: boolean;
  primarySupportsVision?: boolean;
  profileId?: string | null;
  profileModelId?: string | null;
  providerConfigured?: boolean;
  providerModelGroups: Array<{
    providerId: string;
    providerLabel: string;
    models: ProviderModelOption[];
  }>;
  renderModelLabel: (selection: string | null) => string | null;
  sessionUsage?: ChatUsage | null;
  showOfflineHint?: boolean;
  showTips?: boolean;
  thinkingEffort?: string;
  thinkingEffortDisabled?: boolean;
  /** Overrides the built-in low/medium/high list, for ACP agents that offer their own levels. */
  thinkingEffortOptions?: Array<{ label: string; value: string }>;
  thinkingEffortVisible?: boolean;
  variant?: "full";
}

export type ChatComposerProps =
  | ChatComposerMinimalProps
  | ChatComposerFullProps;

const EMPTY_TODOS: AgentTodo[] = [];

const EMPTY_QUEUED_MESSAGES: QueuedComposerMessage[] = [];

const EMPTY_SKILLS: SkillSummary[] = [];

function ChatComposerNotice({
  error,
  headerNotice,
  showTips,
}: {
  error: string | null;
  headerNotice?: ReactNode;
  showTips: boolean;
}) {
  if (error) {
    return <ChatComposerError message={error} />;
  }

  if (headerNotice) {
    return headerNotice;
  }

  if (showTips) {
    return <ChatTips />;
  }

  return null;
}

function ChatComposerOfflineHint({
  onConnectProvider,
}: {
  onConnectProvider?: () => void;
}) {
  return (
    <div
      className="mx-4 mb-2 flex flex-col gap-2 rounded-2xl border border-border bg-muted/60 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
      role="status"
    >
      <div className="flex min-w-0 items-start gap-2">
        <Alert02Icon
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-primary"
        />
        <div className="min-w-0 space-y-0.5">
          <p className="font-semibold text-foreground text-sm">
            {t("chat.composer.setupTitle")}
          </p>
          <p className="text-muted-foreground text-sm">
            {t("chat.composer.setupBody")}
          </p>
        </div>
      </div>
      <Button
        className="shrink-0 self-start sm:self-auto"
        onClick={onConnectProvider}
        size="sm"
        type="button"
      >
        {t("chat.composer.setupAction")}
      </Button>
    </div>
  );
}

const FULL_TEXTAREA_CLASS =
  "max-h-36 min-h-9 px-1 py-1 text-base leading-relaxed [scrollbar-gutter:stable] placeholder:text-muted-foreground sm:min-h-8 sm:text-sm";

const MINIMAL_TEXTAREA_CLASS =
  "max-h-32 min-h-10 px-1 py-1.5 text-sm leading-relaxed [scrollbar-gutter:stable] placeholder:text-muted-foreground";

function ChatComposerStackedPrompt({
  availableSkills,
  busy,
  canStop,
  chatStatus,
  disabled,
  displayError,
  footerClassName,
  headerNotice,
  onAddCommand,
  onStop,
  onSubmit,
  placeholder,
  primarySupportsVision,
  props,
  setAttachmentError,
  showTips,
  skillPickerKey,
}: {
  availableSkills: SkillSummary[];
  busy: boolean;
  canStop: boolean;
  chatStatus: ChatStatus;
  disabled: boolean;
  displayError: string | null;
  footerClassName?: string;
  headerNotice?: ReactNode;
  onAddCommand?: (action: ComposerAddCommandAction) => void;
  onStop?: () => void;
  onSubmit: (text: string, files: FileUIPart[]) => void;
  placeholder: string;
  primarySupportsVision?: boolean;
  props: ChatComposerFullProps;
  setAttachmentError: (message: string | null) => void;
  showTips: boolean;
  skillPickerKey: string;
}) {
  const [dictationActive, setDictationActive] = useState(false);

  return (
    <>
      <ChatComposerNotice
        error={displayError}
        headerNotice={headerNotice}
        showTips={showTips}
      />
      <PromptInput
        accept={ALL_ATTACHMENT_ACCEPT}
        className={composerShellClass}
        inputGroupClassName={composerInputGroupClass}
        maxFileSize={MAX_IMAGE_BYTES}
        maxFiles={MAX_FOLDER_FILES}
        multiple
        onError={(attachmentErr) => setAttachmentError(attachmentErr.message)}
        onSubmit={({ text, files }) => {
          if (dictationActive) {
            return;
          }

          setAttachmentError(null);
          onSubmit(text.trim(), files);
        }}
        prepareFiles={prepareChatUploadFiles}
        rimActive={busy}
      >
        <ChatComposerCommandBanner availableSkills={availableSkills} />
        <ChatAttachmentHeader primarySupportsVision={primarySupportsVision} />
        <PromptInputBody>
          <ChatComposerTextarea
            availableSkills={availableSkills}
            className={FULL_TEXTAREA_CLASS}
            disabled={disabled}
            key={skillPickerKey}
            longPasteWordThreshold={LONG_PASTE_WORD_THRESHOLD}
            onAddCommand={onAddCommand}
            placeholder={placeholder}
          />
        </PromptInputBody>
        <PromptInputFooter
          className={cn(
            "w-full border-0 px-0 py-0",
            "flex-nowrap items-center gap-1.5 pt-1",
            footerClassName
          )}
        >
          <ChatComposerFullFooter
            busy={busy}
            canStop={canStop}
            chatStatus={chatStatus}
            dictationActive={dictationActive}
            disabled={disabled}
            onDictationActiveChange={setDictationActive}
            onStop={onStop}
            props={props}
          />
        </PromptInputFooter>
      </PromptInput>
    </>
  );
}

function ChatComposerBarePrompt({
  availableSkills,
  busy,
  canStop,
  chatStatus,
  disabled,
  displayError,
  footerClassName,
  headerNotice,
  isMinimal,
  onAddCommand,
  onStop,
  onSubmit,
  placeholder,
  primarySupportsVision,
  fullProps,
  setAttachmentError,
  showTips,
  skillPickerKey,
}: {
  availableSkills: SkillSummary[];
  busy: boolean;
  canStop: boolean;
  chatStatus: ChatStatus;
  disabled: boolean;
  displayError: string | null;
  footerClassName?: string;
  headerNotice?: ReactNode;
  isMinimal: boolean;
  onAddCommand?: (action: ComposerAddCommandAction) => void;
  onStop?: () => void;
  onSubmit: (text: string, files: FileUIPart[]) => void;
  placeholder: string;
  primarySupportsVision?: boolean;
  fullProps?: ChatComposerFullProps;
  setAttachmentError: (message: string | null) => void;
  showTips: boolean;
  skillPickerKey: string;
}) {
  const [dictationActive, setDictationActive] = useState(false);

  return (
    <>
      <ChatComposerNotice
        error={displayError}
        headerNotice={headerNotice}
        showTips={showTips}
      />
      <PromptInput
        accept={ALL_ATTACHMENT_ACCEPT}
        className={isMinimal ? composerShellCompactClass : composerShellClass}
        inputGroupClassName={composerInputGroupClass}
        maxFileSize={MAX_IMAGE_BYTES}
        maxFiles={MAX_FOLDER_FILES}
        multiple
        onError={(attachmentErr) => setAttachmentError(attachmentErr.message)}
        onSubmit={({ text, files }) => {
          if (dictationActive) {
            return;
          }

          setAttachmentError(null);
          onSubmit(text.trim(), files);
        }}
        prepareFiles={prepareChatUploadFiles}
        rimActive={busy}
      >
        <ChatComposerCommandBanner availableSkills={availableSkills} />
        <ChatAttachmentHeader primarySupportsVision={primarySupportsVision} />
        <PromptInputBody>
          <ChatComposerTextarea
            availableSkills={availableSkills}
            className={isMinimal ? MINIMAL_TEXTAREA_CLASS : FULL_TEXTAREA_CLASS}
            disabled={disabled}
            key={skillPickerKey}
            longPasteWordThreshold={
              isMinimal ? undefined : LONG_PASTE_WORD_THRESHOLD
            }
            onAddCommand={onAddCommand}
            placeholder={placeholder}
          />
        </PromptInputBody>
        <PromptInputFooter
          className={cn(
            "w-full flex-nowrap items-center gap-1.5 border-0 px-0 py-0 pt-1",
            footerClassName
          )}
        >
          {isMinimal || !fullProps ? (
            <>
              <div
                aria-label={t("chat.composer.options")}
                className={composerToolbarClass}
                role="toolbar"
              >
                <ChatAttachmentButton disabled={disabled} />
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-1.5">
                {isMinimal ? <ChatPlanUsageBand /> : null}
                <ChatDictationButton
                  disabled={disabled}
                  onActiveChange={setDictationActive}
                />

                {dictationActive && !canStop ? null : (
                  <ChatComposerSubmitButton
                    busy={busy}
                    canStop={canStop}
                    chatStatus={chatStatus}
                    disabled={disabled}
                    onStop={onStop}
                  />
                )}
              </div>
            </>
          ) : (
            <ChatComposerFullFooter
              busy={busy}
              canStop={canStop}
              chatStatus={chatStatus}
              dictationActive={dictationActive}
              disabled={disabled}
              onDictationActiveChange={setDictationActive}
              onStop={onStop}
              props={fullProps}
            />
          )}
        </PromptInputFooter>
      </PromptInput>
    </>
  );
}

function isFullComposer(
  props: ChatComposerProps
): props is ChatComposerFullProps {
  return props.variant !== "minimal";
}

function composerProfileId(props: ChatComposerProps): string | null {
  return props.profileId ?? null;
}

function resolveChatComposerLayout(
  props: ChatComposerProps,
  displayError: string | null,
  enableAddCommands = false
) {
  const isMinimal = props.variant === "minimal";
  const todos = props.todos ?? EMPTY_TODOS;
  const queuedMessages = props.queuedMessages ?? EMPTY_QUEUED_MESSAGES;

  const showTodos = hasActiveAgentTodos(todos) && !displayError;

  const availableSkills = isMinimal
    ? EMPTY_SKILLS
    : (props.availableSkills ?? EMPTY_SKILLS);

  return {
    availableSkills,
    disabled: props.disabled ?? false,
    enableAddCommands: !isMinimal && enableAddCommands,
    isMinimal,
    placeholder: props.placeholder ?? t("chat.composer.placeholder"),
    queuedMessages,
    showOfflineHint: !isMinimal && props.showOfflineHint === true,
    showStacked: showTodos && !isMinimal,
    showTips: !isMinimal && props.showTips === true,
    showTodos,
    skillPickerKey: availableSkills.map((skill) => skill.id).join("\0"),
    todos,
  };
}

function ChatComposerMain({
  displayError,
  layout,
  onAddCommand,
  props,
  setAttachmentError,
}: {
  displayError: string | null;
  layout: ReturnType<typeof resolveChatComposerLayout>;
  onAddCommand: (action: ComposerAddCommandAction) => void;
  props: ChatComposerProps;
  setAttachmentError: (message: string | null) => void;
}) {
  const promptProps = {
    availableSkills: layout.availableSkills,
    busy: props.busy,
    canStop: props.canStop,
    chatStatus: props.chatStatus,
    disabled: layout.disabled,
    displayError,
    footerClassName: props.footerClassName,
    headerNotice: isFullComposer(props) ? props.headerNotice : undefined,
    onAddCommand: layout.enableAddCommands ? onAddCommand : undefined,
    onStop: props.onStop,
    onSubmit: props.onSubmit,
    placeholder: layout.placeholder,
    setAttachmentError,
    showTips: layout.showTips,
    skillPickerKey: layout.skillPickerKey,
  };

  const queue = layout.isMinimal ? null : (
    <ChatMessageQueuePanel
      messages={layout.queuedMessages}
      onEdit={props.onEditQueuedMessage}
      onRemove={props.onRemoveQueuedMessage}
      onSendNow={props.onSendQueuedMessageNow}
    />
  );

  if (layout.showStacked && isFullComposer(props)) {
    return (
      <div className="relative flex w-full flex-col">
        {queue}
        <AgentTodoPanel stack todos={layout.todos} />
        <div className="relative z-10 -mt-2 w-full">
          <ChatComposerStackedPrompt
            {...promptProps}
            primarySupportsVision={props.primarySupportsVision}
            props={props}
          />
        </div>
      </div>
    );
  }

  return (
    <>
      {queue}
      <ChatComposerBarePrompt
        {...promptProps}
        fullProps={isFullComposer(props) ? props : undefined}
        isMinimal={layout.isMinimal}
        primarySupportsVision={
          isFullComposer(props) ? props.primarySupportsVision : undefined
        }
      />
    </>
  );
}

const NO_OPEN_PLUGINS: ComposerOpenPlugin[] = [];

/** Enabled plugin pages whose tools or skills the agent has, for `/open`. */
function useAgentPluginViews(profileId: string | null): ComposerOpenPlugin[] {
  const plugins = useOrgPlugins();
  const profile = useProfileQuery(profileId);
  const enabled = Boolean(profileId);
  const tools = useToolsQuery({ enabled });
  const skills = useSkillsQuery({ enabled });

  if (!(profile.data && plugins.data && tools.data && skills.data)) {
    return NO_OPEN_PLUGINS;
  }

  const resources = { skills: skills.data, tools: tools.data };

  return enabledPluginNavEntries(plugins.data).flatMap(({ label, pluginId }) =>
    pluginAgentAccessState(profile.data, pluginId, resources).assigned > 0
      ? [{ label, pluginId }]
      : []
  );
}

/** Expand control for a plugin page in the side panel, like the artifact preview. */
function PluginPanelExpandButton({ panelId }: { panelId: string }) {
  const panel = useOptionalChatAttachmentPanel();
  const fullscreen = panel?.isFullscreen ?? false;

  return (
    <Button
      aria-label={
        fullscreen
          ? t("chat.composer.exitFullscreen")
          : t("chat.composer.enterFullscreen")
      }
      onClick={() =>
        panel?.update(panelId, {
          fullscreen: !fullscreen,
          resizable: fullscreen,
        })
      }
      size="icon-sm"
      title={
        fullscreen
          ? t("chat.composer.exitFullscreen")
          : t("chat.composer.fullscreen")
      }
      type="button"
      variant="ghost"
    >
      {fullscreen ? (
        <ArrowShrink02Icon aria-hidden className="size-4" />
      ) : (
        <ArrowExpand01Icon aria-hidden className="size-4" />
      )}
    </Button>
  );
}

function composerBtwHandler(props: ChatComposerProps) {
  return isFullComposer(props) ? props.onBtw : undefined;
}

/** Opens the side chat for a sent `/btw …`. True when it did. */
function runBtwCommand(
  text: string,
  onBtw: ((question: string) => void) | undefined
): boolean {
  const question = onBtw ? matchComposerBtwCommand(text) : null;

  if (question === null) {
    return false;
  }

  onBtw?.(question);

  return true;
}

/** Starts a blank chat for a sent `/new`. True when it did. */
function runNewChatCommand(
  text: string,
  onNewChat: (() => void) | undefined
): boolean {
  if (!(onNewChat && matchComposerNewCommand(text))) {
    return false;
  }

  onNewChat();

  return true;
}

/** Agent whose MCP servers the + menu can switch, and how to add one. Null hides Connectors. */
const ConnectorsContext = createContext<{
  onAdd: (() => void) | null;
  profileId: string;
} | null>(null);

/** Strip above the input showing the selected leading command; its text lives outside the textarea. */
function ChatComposerCommandBanner({
  availableSkills,
}: {
  availableSkills: SkillSummary[];
}) {
  const { prefix, setPrefix } = useContext(CommandPrefixContext);
  const command = prefix ? getLeadingCommand(prefix, availableSkills) : null;

  if (!(prefix && command)) {
    return null;
  }

  return (
    <PromptInputHeader className="-mx-3 -mt-3 mb-1.5 w-auto flex-nowrap items-center gap-2 rounded-t-xl border-border border-b bg-muted/60 px-5 py-2 text-sm sm:-mx-3.5 sm:-mt-3.5">
      <span className="shrink-0 font-semibold text-foreground">{prefix}</span>
      <span className="min-w-0 flex-1 truncate text-muted-foreground">
        {command.description}
      </span>
      <button
        aria-label={t("chat.composer.removeCommand")}
        className="shrink-0 rounded px-1 text-muted-foreground hover:text-foreground"
        onClick={() => setPrefix(null)}
        type="button"
      >
        ×
      </button>
    </PromptInputHeader>
  );
}

/** `/open` state for the composer: the agent's plugin pages, shown or hidden in the side panel. */
function useOpenPluginContext(profileId: string | null) {
  const panel = useOptionalChatAttachmentPanel();

  const openPlugins = useAgentPluginViews(panel ? profileId : null);

  return useMemo(
    () => ({
      open: (plugin: ComposerOpenPlugin) => {
        const id = `plugin:${plugin.pluginId}`;

        // A second /open for the same plugin closes it, like a toggle.
        if (panel?.activeId === id) {
          panel.hide(id);

          return;
        }

        panel?.show({
          bodyClassName: "flex flex-col overflow-hidden p-0",
          content: (
            <PluginView inlineHeaderActions pluginId={plugin.pluginId} />
          ),
          defaultWidth: 768,
          fullscreen: false,
          headerActions: <PluginPanelExpandButton panelId={id} />,
          id,
          resizable: true,
          title: plugin.label,
        });
      },
      plugins: openPlugins,
    }),
    [openPlugins, panel]
  );
}

export function ChatComposer(props: ChatComposerProps) {
  const { activeOrg, updateOrg, user } = useAuth();
  const { textInput } = usePromptInputController();
  const ownPromptHistoryRef = useRef<string[]>([]);
  const promptHistoryRef = props.promptHistoryRef ?? ownPromptHistoryRef;
  const [historyPointer, setHistoryPointer] = useState<number | null>(null);

  const promptHistoryContext = useMemo(
    () => ({ historyPointer, promptHistoryRef, setHistoryPointer }),
    [historyPointer, promptHistoryRef]
  );

  const [addDialog, setAddDialog] = useState<ComposerAddCommandAction | null>(
    null
  );

  const [commandPrefix, setCommandPrefix] = useState<string | null>(null);

  const commandContext = useMemo(
    () => ({ prefix: commandPrefix, setPrefix: setCommandPrefix }),
    [commandPrefix]
  );

  useEffect(() => {
    storeComposerDraft(
      props.draftStorageKey ?? null,
      commandPrefix ? `${commandPrefix} ${textInput.value}` : textInput.value
    );
  }, [commandPrefix, props.draftStorageKey, textInput.value]);

  function clearDraft() {
    if (!props.draftStorageKey) {
      return;
    }

    storeComposerDraft(props.draftStorageKey, "");
    textInput.clear();
  }

  const openAddCommand = useCallback((action: ComposerAddCommandAction) => {
    setAddDialog(action);
  }, []);

  const profileId = composerProfileId(props);

  const openPluginContext = useOpenPluginContext(profileId);

  const onBtw = composerBtwHandler(props);
  const onNewChat = props.onNewChat;

  const canAddCapabilities =
    Boolean(profileId) &&
    !(props.disabled ?? false) &&
    user?.isPlatformAdmin === true;

  const composerProps: ChatComposerProps = {
    ...props,
    onSubmit: (typedText, files) => {
      const text = commandPrefix
        ? `${commandPrefix} ${typedText}`.trim()
        : typedText;

      setCommandPrefix(null);

      if (runNewChatCommand(text, onNewChat)) {
        clearDraft();

        return;
      }

      if (runBtwCommand(text, onBtw)) {
        clearDraft();

        return;
      }

      const openCommand = matchComposerOpenCommand(
        text,
        openPluginContext.plugins
      );

      if (openCommand) {
        clearDraft();
        openPluginContext.open(openCommand);

        return;
      }

      if (matchComposerLearningLoopCommand(text)) {
        clearDraft();

        if (!activeOrg) {
          toast(t("chat.composer.learningLoopNoOrg"));

          return;
        }

        void updateOrg(activeOrg.id, { skillsPostTurnReview: true })
          .then(() => toast(t("chat.composer.learningLoopOn")))
          .catch((error) => toast(formatError(error)));

        return;
      }

      const addCommand = canAddCapabilities
        ? matchComposerAddCommand(text)
        : null;

      if (addCommand) {
        clearDraft();
        openAddCommand(addCommand);

        return;
      }

      promptHistoryRef.current.push(text);
      setHistoryPointer(null);
      clearDraft();
      props.onSubmit(text, files);
    },
  };

  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const displayError = props.error ?? attachmentError;

  const layout = resolveChatComposerLayout(
    composerProps,
    displayError,
    canAddCapabilities
  );

  const addProfileId = profileId;

  const connectorsContext = useMemo(
    () =>
      addProfileId
        ? {
            onAdd: canAddCapabilities ? () => openAddCommand("add-mcp") : null,
            profileId: addProfileId,
          }
        : null,
    [addProfileId, canAddCapabilities, openAddCommand]
  );

  const pluginsMenuContext = useMemo(
    () => ({
      ...openPluginContext,
      onAdd:
        addProfileId && canAddCapabilities
          ? () => openAddCommand("add-plugin")
          : null,
    }),
    [addProfileId, canAddCapabilities, openAddCommand, openPluginContext]
  );

  return (
    <CommandPrefixContext.Provider value={commandContext}>
      <NewChatCommandContext.Provider value={onNewChat ?? null}>
        <BtwCommandContext.Provider value={Boolean(onBtw)}>
          <OpenPluginContext.Provider value={pluginsMenuContext}>
            <ConnectorsContext.Provider value={connectorsContext}>
              <PromptHistoryContext.Provider value={promptHistoryContext}>
                <div className={cn("w-full shrink-0", props.className)}>
                  {layout.showOfflineHint && isFullComposer(props) ? (
                    <ChatComposerOfflineHint
                      onConnectProvider={props.onConnectProvider}
                    />
                  ) : null}
                  <ChatComposerMain
                    displayError={displayError}
                    layout={layout}
                    onAddCommand={openAddCommand}
                    props={composerProps}
                    setAttachmentError={setAttachmentError}
                  />
                  {addProfileId ? (
                    <ChatAddCapabilitiesDialogs
                      mcpOpen={addDialog === "add-mcp"}
                      onMcpOpenChange={(open) => {
                        setAddDialog(open ? "add-mcp" : null);
                      }}
                      onPluginOpenChange={(open) =>
                        setAddDialog(open ? "add-plugin" : null)
                      }
                      onSkillOpenChange={(open) => {
                        setAddDialog(open ? "add-skill" : null);
                      }}
                      onToolOpenChange={(open) => {
                        setAddDialog(open ? "add-tool" : null);
                      }}
                      pluginOpen={addDialog === "add-plugin"}
                      profileId={addProfileId}
                      skillOpen={addDialog === "add-skill"}
                      toolOpen={addDialog === "add-tool"}
                    />
                  ) : null}
                </div>
              </PromptHistoryContext.Provider>
            </ConnectorsContext.Provider>
          </OpenPluginContext.Provider>
        </BtwCommandContext.Provider>
      </NewChatCommandContext.Provider>
    </CommandPrefixContext.Provider>
  );
}

function shortEffortLabel(effort: string, fullLabel: string): string {
  switch (effort) {
    case "high":
      return t("chat.composer.effortHigh");
    case "low":
      return t("chat.composer.effortLow");
    case "medium":
      return t("chat.composer.effortMed");
    default:
      return fullLabel;
  }
}

/** The cmdk item value, which search matches against. */
function modelItemValue(
  providerLabel: string,
  model: ProviderModelOption
): string {
  return `${providerLabel} ${model.name} ${model.id}`;
}

const RECENT_MODELS_KEY = "airin:recent-models";

// The last three models picked here, kept in this browser only.
// One selection per line, so reading back needs no parsing.
function readRecentModels(): string[] {
  try {
    return (localStorage.getItem(RECENT_MODELS_KEY) ?? "")
      .split("\n")
      .filter(Boolean);
  } catch {
    return [];
  }
}

function rememberRecentModel(value: string) {
  try {
    localStorage.setItem(
      RECENT_MODELS_KEY,
      [value, ...readRecentModels().filter((item) => item !== value)]
        .slice(0, 3)
        .join("\n")
    );
  } catch {
    // Storage can be off (private window); the picker works without it.
  }
}

function RecentModelsGroup({
  busy,
  currentModelSelection,
  groups,
  onSelect,
}: {
  busy: boolean;
  currentModelSelection: string | null | undefined;
  groups: ChatComposerFullProps["providerModelGroups"];
  onSelect: (value: string) => void;
}) {
  const recent = readRecentModels().flatMap((value) => {
    for (const group of groups) {
      for (const model of group.models) {
        if (
          encodeModelSelection(
            model.providerId ?? group.providerId,
            model.id
          ) === value
        ) {
          return [{ group, model, value }];
        }
      }
    }

    return [];
  });

  // A short list needs no shortcut.
  if (recent.length === 0 || groups.flatMap((g) => g.models).length < 6) {
    return null;
  }

  return (
    <CommandGroup heading={t("chat.composer.recent")}>
      {recent.map(({ group, model, value }) => (
        <CommandItem
          data-checked={currentModelSelection === value}
          disabled={busy}
          key={`recent:${value}`}
          onSelect={() => onSelect(value)}
          value={`recent ${modelItemValue(group.providerLabel, model)}`}
        >
          {model.name} · {group.providerLabel}
        </CommandItem>
      ))}
    </CommandGroup>
  );
}

// Reads the settings page's last key check, if any; it never starts one.
function ProviderPickerHeading({
  label,
  providerId,
}: {
  label: string;
  providerId: string;
}) {
  const { data: check } = useQuery<CheckProviderResponse>({
    enabled: false,
    queryKey: queryKeys.providerCheck(providerId),
  });

  const warning =
    check?.status === "rejected"
      ? t("chat.composer.keyRejected")
      : check?.status === "needs-key"
        ? t("chat.composer.needsKey")
        : check?.status === "unreachable"
          ? t("chat.composer.cannotReach")
          : null;

  return (
    <span className="flex items-center gap-2">
      {label}
      {warning ? (
        <span className="font-medium text-muted-foreground">{warning}</span>
      ) : null}
    </span>
  );
}

function resolveModelPickerState(props: ChatComposerFullProps) {
  const effortOptions = props.thinkingEffortOptions ?? THINKING_EFFORT_OPTIONS;

  const effort =
    props.thinkingEffortVisible &&
    props.thinkingEffort &&
    props.onThinkingEffortChange
      ? props.thinkingEffort
      : null;

  const effortLabel = effort
    ? shortEffortLabel(
        effort,
        effortOptions.find((option) => option.value === effort)?.label ?? effort
      )
    : null;

  const baseModelLabel = props.currentModelSelection
    ? (props.renderModelLabel(props.currentModelSelection) ??
      t("chat.composer.model"))
    : t("chat.composer.model");

  // Two providers can serve a model with the same name; say which one runs.
  const selectedGroup = props.providerModelGroups.find((group) =>
    group.models.some(
      (model) =>
        encodeModelSelection(model.providerId ?? group.providerId, model.id) ===
        props.currentModelSelection
    )
  );

  const sharedName =
    props.providerModelGroups.filter((group) =>
      group.models.some((model) => model.name === baseModelLabel)
    ).length > 1;

  const modelLabel =
    selectedGroup && sharedName
      ? `${baseModelLabel} · ${selectedGroup.providerLabel}`
      : baseModelLabel;

  return {
    effort,
    effortOptions,
    hasModels: props.providerModelGroups.some(
      (group) => group.models.length > 0
    ),
    showProfileModel:
      Boolean(props.profileModelId) &&
      !props.providerModelGroups.some((group) =>
        group.models.some((model) => model.id === props.profileModelId)
      ),
    triggerLabel: effortLabel ? `${modelLabel} · ${effortLabel}` : modelLabel,
  };
}

function ChatModelEffortRow({
  disabled,
  effort,
  onEffortChange,
  options,
}: {
  disabled?: boolean;
  effort: string;
  onEffortChange?: (effort: string) => void;
  options: Array<{ label: string; value: string }>;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-border/60 border-t p-2 pl-3">
      <span aria-hidden className="font-medium text-muted-foreground text-xs">
        {t("chat.composer.thinkingEffort")}
      </span>
      <fieldset className="flex gap-0.5 rounded-lg bg-muted p-0.5">
        <legend className="sr-only">{t("chat.composer.thinkingEffort")}</legend>
        {options.map((option) => (
          <button
            aria-pressed={option.value === effort}
            className={cn(
              "h-7 rounded-md px-2.5 font-medium text-muted-foreground text-xs transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-50",
              option.value === effort &&
                "bg-background text-foreground shadow-xs"
            )}
            disabled={disabled}
            key={option.value}
            onClick={() => onEffortChange?.(option.value)}
            type="button"
          >
            {shortEffortLabel(option.value, option.label)}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

function ChatModelPicker({
  props,
  busy,
  disabled,
}: {
  props: ChatComposerFullProps;
  busy: boolean;
  disabled: boolean;
}) {
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [modelSearch, setModelSearch] = useState("");
  const [showModelSearch, setShowModelSearch] = useState(false);
  const [modelList, setModelList] = useState<HTMLDivElement | null>(null);

  const closeModelPicker = () => {
    setModelPickerOpen(false);
    setModelSearch("");
    setShowModelSearch(false);
  };

  const selectModel = (value: string) => {
    rememberRecentModel(value);
    void props.onModelChange(value);
    closeModelPicker();
  };

  const { effort, effortOptions, hasModels, showProfileModel, triggerLabel } =
    resolveModelPickerState(props);

  // Open on the model in use. Otherwise cmdk highlights the first item, and
  // screen readers and agents report that item as the selected model.
  const currentModelItemValue =
    showProfileModel &&
    props.profileModelId &&
    props.currentModelSelection ===
      encodeModelSelection("__unknown__", props.profileModelId)
      ? props.profileModelId
      : props.providerModelGroups.flatMap((group) =>
          group.models
            .filter(
              (model) =>
                encodeModelSelection(
                  model.providerId ?? group.providerId,
                  model.id
                ) === props.currentModelSelection
            )
            .map((model) => modelItemValue(group.providerLabel, model))
        )[0];

  useEffect(() => {
    if (!(modelPickerOpen && modelList)) {
      return;
    }

    const showSearchForOverflow = () => {
      if (modelList.scrollHeight > modelList.clientHeight + 1) {
        setShowModelSearch(true);
      }
    };

    const observer = new ResizeObserver(showSearchForOverflow);
    observer.observe(modelList);

    if (modelList.firstElementChild) {
      observer.observe(modelList.firstElementChild);
    }

    showSearchForOverflow();

    return () => observer.disconnect();
  }, [modelPickerOpen, modelList]);

  return (
    <div className="min-w-[4.5rem] shrink overflow-hidden">
      <Popover
        onOpenChange={(open) => {
          if (open) {
            setModelPickerOpen(true);
          } else {
            closeModelPicker();
          }
        }}
        open={modelPickerOpen}
      >
        <PopoverTrigger
          aria-label={t("chat.composer.selectModel")}
          className="flex h-7 max-w-full items-center overflow-hidden rounded-lg bg-muted px-2.5 font-medium text-foreground text-xs transition-[background-color,opacity] hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 aria-expanded:bg-accent"
          disabled={disabled || !(hasModels || effort)}
          ref={props.modelPickerTriggerRef}
          title={triggerLabel}
          type="button"
        >
          <span className="min-w-0 truncate">{triggerLabel}</span>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="max-w-[min(24rem,92vw)] overflow-hidden p-0"
        >
          <Command
            className="rounded-lg bg-transparent p-0"
            defaultValue={currentModelItemValue}
          >
            {showModelSearch ? (
              <div className="border-border/60 border-b p-2 [&_[data-slot=command-input-wrapper]]:p-0">
                <CommandInput
                  aria-label={t("chat.composer.searchModels")}
                  autoFocus
                  onValueChange={setModelSearch}
                  placeholder={t("chat.composer.searchModelsPlaceholder")}
                  value={modelSearch}
                />
              </div>
            ) : null}
            <CommandList className="max-h-72 p-1" ref={setModelList}>
              <CommandEmpty>{t("chat.composer.noModel")}</CommandEmpty>
              {showProfileModel && props.profileModelId ? (
                <CommandItem
                  data-checked={
                    props.currentModelSelection ===
                    encodeModelSelection("__unknown__", props.profileModelId)
                  }
                  disabled={busy}
                  onSelect={() =>
                    selectModel(
                      encodeModelSelection("__unknown__", props.profileModelId!)
                    )
                  }
                  value={props.profileModelId}
                >
                  {props.profileModelId}
                </CommandItem>
              ) : null}
              <RecentModelsGroup
                busy={busy}
                currentModelSelection={props.currentModelSelection}
                groups={props.providerModelGroups}
                onSelect={selectModel}
              />
              {props.providerModelGroups.map((group) => (
                <CommandGroup
                  heading={
                    <ProviderPickerHeading
                      label={group.providerLabel}
                      providerId={group.providerId}
                    />
                  }
                  key={group.providerId}
                >
                  {group.models.map((model) => {
                    const providerId = model.providerId ?? group.providerId;
                    const value = encodeModelSelection(providerId, model.id);

                    return (
                      <CommandItem
                        data-checked={props.currentModelSelection === value}
                        disabled={busy}
                        key={`${providerId}:${model.id}`}
                        onSelect={() => selectModel(value)}
                        value={modelItemValue(group.providerLabel, model)}
                      >
                        {model.name}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
          {effort ? (
            <ChatModelEffortRow
              disabled={props.thinkingEffortDisabled}
              effort={effort}
              onEffortChange={props.onThinkingEffortChange}
              options={effortOptions}
            />
          ) : null}
        </PopoverContent>
      </Popover>
    </div>
  );
}

function ChatComposerFullFooter({
  props,
  chatStatus,
  busy,
  canStop,
  disabled,
  onStop,
  dictationActive,
  onDictationActiveChange,
}: {
  props: ChatComposerFullProps;
  chatStatus: ChatStatus;
  busy: boolean;
  canStop: boolean;
  disabled: boolean;
  onStop?: () => void;
  dictationActive: boolean;
  onDictationActiveChange: (active: boolean) => void;
}) {
  return (
    <>
      <div
        aria-label={t("chat.composer.options")}
        className={composerToolbarClass}
        role="toolbar"
      >
        <ChatAttachmentButton disabled={disabled} />

        {props.providerConfigured ? (
          props.ownerEffortMode ? (
            <OwnerEffortPicker
              busy={busy}
              currentModelSelection={props.currentModelSelection}
              disabled={disabled}
              groups={props.providerModelGroups}
              onModelChange={props.onModelChange}
              onThinkingEffortChange={props.onThinkingEffortChange}
              triggerRef={props.modelPickerTriggerRef}
            />
          ) : (
            <ChatModelPicker busy={busy} disabled={disabled} props={props} />
          )
        ) : (
          <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-muted px-3 font-medium text-muted-foreground text-sm">
            <WifiOff01Icon aria-hidden className="size-3.5 shrink-0" />
            {t("chat.composer.offline")}
          </span>
        )}
      </div>

      <div
        aria-label={t("chat.composer.actions")}
        className="ml-auto flex shrink-0 items-center gap-1.5"
        role="toolbar"
      >
        {props.contextUsage ? (
          <ChatContextUsageRing
            sessionUsage={props.sessionUsage}
            usage={props.contextUsage}
          />
        ) : null}

        <ChatDictationButton
          disabled={disabled}
          onActiveChange={onDictationActiveChange}
        />

        {dictationActive && !canStop ? null : (
          <ChatComposerSubmitButton
            busy={busy}
            canStop={canStop}
            chatStatus={chatStatus}
            disabled={disabled}
            onStop={onStop}
          />
        )}
      </div>
    </>
  );
}

/** Visible 32px face; ≥40px hit via pseudo. Keep transform in transition for press scale. */
const composerSubmitButtonClassName = cn(
  composerHitTargetClass,
  "size-8 shrink-0 rounded-full bg-primary text-primary-foreground shadow-none transition-[color,background-color,transform,opacity] hover:bg-primary/90 active:scale-[0.96] disabled:bg-foreground/10 disabled:text-muted-foreground disabled:opacity-100"
);

const composerAttachmentRemoveClassName = cn(
  composerHitTargetClass,
  "absolute top-1 right-1 flex size-7 items-center justify-center rounded-full border border-border/60 bg-background/90 text-foreground shadow-sm backdrop-blur-sm transition-[color,background-color,transform,opacity] hover:bg-background active:scale-[0.96]"
);

function ChatComposerSubmitButton({
  chatStatus,
  busy,
  canStop,
  disabled,
  onStop,
}: {
  chatStatus: ChatStatus;
  busy: boolean;
  canStop: boolean;
  disabled: boolean;
  onStop?: () => void;
}) {
  const controller = usePromptInputController();
  const attachments = usePromptInputAttachments();
  const { prefix: commandPrefix } = useContext(CommandPrefixContext);

  const hasContent =
    controller.textInput.value.trim().length > 0 ||
    commandPrefix !== null ||
    attachments.files.length > 0;

  const { showStop, showSubmit } = composerActions({ canStop, hasContent });

  const stopButton = showStop ? (
    <Button
      aria-label={t("chat.composer.stop")}
      className={composerSubmitButtonClassName}
      disabled={disabled}
      key="stop"
      onClick={onStop}
      size="icon-sm"
      type="button"
      variant={hasContent ? "outline" : "default"}
    >
      <StopIcon />
    </Button>
  ) : null;

  if (!showSubmit) {
    return (
      stopButton ?? (
        <PromptInputSubmit
          aria-label={t("chat.composer.send")}
          className={composerSubmitButtonClassName}
          disabled
          status={chatStatus}
        >
          <ArrowUp02Icon className="size-4" />
        </PromptInputSubmit>
      )
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      {stopButton}
      <PromptInputSubmit
        aria-label={busy ? t("chat.composer.queue") : t("chat.composer.send")}
        className={composerSubmitButtonClassName}
        disabled={disabled}
        status={chatStatus}
      >
        <ArrowUp02Icon className="size-4" />
      </PromptInputSubmit>
    </div>
  );
}

function ChatAttachmentHeader({
  primarySupportsVision,
}: {
  primarySupportsVision?: boolean;
}) {
  const attachments = usePromptInputAttachments();

  if (attachments.files.length === 0) {
    return null;
  }

  const useImageAttachmentPreview = primarySupportsVision === false;

  return (
    <PromptInputHeader className="pb-0">
      <div className="flex w-full flex-wrap gap-2 border-border/60 border-b pb-3">
        {attachments.files.map((file) => {
          const filename = file.filename ?? t("chat.composer.document");
          const mediaType = file.mediaType ?? "";

          if (isImageFilePart(file)) {
            if (useImageAttachmentPreview) {
              return (
                <ImageAttachmentPreview
                  key={file.id}
                  onRemove={() => attachments.remove(file.id)}
                  url={file.url}
                />
              );
            }

            return (
              <div
                className="relative size-[4.5rem] shrink-0 overflow-hidden rounded-lg bg-muted outline outline-1 outline-black/10 dark:outline-white/10"
                key={file.id}
              >
                <img
                  alt={filename}
                  className="size-full object-cover"
                  src={file.url}
                />
                <button
                  aria-label={t("chat.composer.removeFile", { name: filename })}
                  className={composerAttachmentRemoveClassName}
                  onClick={() => attachments.remove(file.id)}
                  type="button"
                >
                  <Cancel01Icon className="size-3.5" />
                </button>
              </div>
            );
          }

          if (isPastedTextDocument(filename, mediaType)) {
            return (
              <TextAttachmentPreview
                filename={filename}
                key={file.id}
                onRemove={() => attachments.remove(file.id)}
              />
            );
          }

          return (
            <div
              className="relative flex max-w-full shrink-0 items-center gap-2 overflow-hidden rounded-lg border border-border bg-muted px-3 py-2"
              key={file.id}
            >
              <File01Icon
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
              />
              <span className="truncate font-medium text-foreground text-xs">
                {filename}
              </span>
              <button
                aria-label={t("chat.composer.removeFile", { name: filename })}
                className={composerAttachmentRemoveClassName}
                onClick={() => attachments.remove(file.id)}
                type="button"
              >
                <Cancel01Icon className="size-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </PromptInputHeader>
  );
}

/** Types `/` at the composer cursor through the input event, so the slash list opens as if typed. */
function typeSlashCommand(textarea: HTMLTextAreaElement) {
  const { selectionEnd, selectionStart, value } = textarea;
  const before = value.slice(0, selectionStart);
  const slash = before === "" || /\s$/.test(before) ? "/" : " /";
  const cursor = before.length + slash.length;

  const setValue = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype,
    "value"
  )?.set;

  setValue?.call(textarea, `${before}${slash}${value.slice(selectionEnd)}`);
  textarea.setSelectionRange(cursor, cursor);
  textarea.dispatchEvent(new window.Event("input", { bubbles: true }));
}

function addFilesShortcutLabel(): string {
  return navigator.userAgent.includes("Mac") ? "⌘U" : "Ctrl U";
}

function ChatAttachmentButton({ disabled }: { disabled: boolean }) {
  const attachments = usePromptInputAttachments();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const focusAfterCloseRef = useRef<HTMLTextAreaElement | null>(null);

  const insertSlashCommand = () => {
    const textarea =
      triggerRef.current?.closest("form")?.querySelector("textarea") ?? null;

    if (textarea) {
      typeSlashCommand(textarea);
      focusAfterCloseRef.current = textarea;
    }
  };

  const addFolder = (picked: FileList | null) => {
    const selection = selectFolderFiles([...(picked ?? [])]);

    if (selection.ok) {
      attachments.add(selection.files);
    } else if (picked && picked.length > 0) {
      toast(selection.error);
    }
  };

  // Built on demand: a rendered input here makes the + menu close on focus-out.
  const openFolderPicker = () => {
    const input = document.createElement("input");

    input.type = "file";
    input.multiple = true;
    input.webkitdirectory = true;
    input.addEventListener("change", () => addFolder(input.files), {
      once: true,
    });
    input.click();
  };

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button
                  aria-label={t("chat.pluginDialog.add")}
                  className={cn(
                    composerIconButtonClass,
                    "size-8 rounded-full bg-transparent text-foreground hover:bg-muted"
                  )}
                  disabled={disabled}
                  ref={triggerRef}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                >
                  <Add01Icon className="size-4" />
                </Button>
              }
            />
          }
        />
        <TooltipContent side="top">{t("chat.pluginDialog.add")}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        align="start"
        className="min-w-64 gap-0 overflow-hidden p-1.5"
        finalFocus={() => {
          const textarea = focusAfterCloseRef.current;

          focusAfterCloseRef.current = null;

          return textarea ?? true;
        }}
      >
        <p className="px-2 py-1.5 font-medium text-2xs text-muted-foreground uppercase tracking-wide">
          {t("chat.pluginDialog.add")}
        </p>
        <DropdownMenuItem
          className="items-start gap-2.5 py-2"
          disabled={disabled}
          onClick={() =>
            openAttachmentPicker(attachments, ALL_ATTACHMENT_ACCEPT)
          }
        >
          <Image01Icon
            aria-hidden
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          />
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-sm">
              {t("chat.composer.filesPhotos")}
            </span>
            <span className="block text-muted-foreground text-xs">
              {t("chat.composer.filesPhotosHint")}
            </span>
          </span>
          <kbd className="mt-0.5 whitespace-nowrap font-sans text-2xs text-muted-foreground">
            {addFilesShortcutLabel()}
          </kbd>
        </DropdownMenuItem>
        <DropdownMenuItem
          className="items-start gap-2.5 py-2"
          disabled={disabled}
          onClick={openFolderPicker}
        >
          <Folder01Icon
            aria-hidden
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          />
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-sm">
              {t("chat.composer.folder")}
            </span>
            <span className="block text-muted-foreground text-xs">
              {t("chat.composer.folderHint")}
            </span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem
          className="items-start gap-2.5 py-2"
          disabled={disabled}
          onClick={insertSlashCommand}
        >
          <CommandLineIcon
            aria-hidden
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          />
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-sm">
              {t("chat.composer.slashCommands")}
            </span>
            <span className="block text-muted-foreground text-xs">
              {t("chat.composer.slashCommandsHint")}
            </span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <p className="px-2 py-1.5 font-medium text-2xs text-muted-foreground uppercase tracking-wide">
          {t("chat.composer.connect")}
        </p>
        <ChatAgentsSubmenu disabled={disabled} />
        <ChatPluginsSubmenu disabled={disabled} />
        <ChatConnectorsSubmenu disabled={disabled} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Switch to another org agent from the + menu. */
function ChatAgentsSubmenu({ disabled }: { disabled: boolean }) {
  const { activeProfileId, profiles, selectProfile } = useSelectProfile();
  const agents = profiles.filter((profile) => !profile.isSuper);

  if (agents.length === 0) {
    return null;
  }

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger disabled={disabled}>
        <AiChat02Icon aria-hidden className="size-4 text-muted-foreground" />
        {t("chat.composer.agents")}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="min-w-56">
        {agents.map((profile) => (
          <DropdownMenuItem
            disabled={profile.id === activeProfileId}
            key={profile.id}
            onClick={() => selectProfile(profile.id)}
          >
            <span className="min-w-0 flex-1 truncate">{profile.name}</span>
            {profile.id === activeProfileId ? (
              <span className="text-muted-foreground text-xs">
                {t("chat.composer.current")}
              </span>
            ) : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

/** + menu submenu: open one of the agent's plugin pages, or add a plugin. */
function ChatPluginsSubmenu({ disabled }: { disabled: boolean }) {
  const { onAdd, open, plugins } = useContext(OpenPluginContext);

  if (plugins.length === 0 && !onAdd) {
    return null;
  }

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger disabled={disabled}>
        <PuzzleIcon aria-hidden className="size-4 text-muted-foreground" />
        {t("chat.skillPicker.plugins")}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="min-w-56">
        {onAdd ? (
          <DropdownMenuItem onClick={onAdd}>
            <Add01Icon aria-hidden className="size-4 text-muted-foreground" />
            {t("chat.composer.addPlugin")}
          </DropdownMenuItem>
        ) : null}
        {onAdd && plugins.length > 0 ? <DropdownMenuSeparator /> : null}
        {plugins.map((plugin) => (
          <DropdownMenuItem key={plugin.pluginId} onClick={() => open(plugin)}>
            {plugin.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

/** + menu submenu: switch org MCP servers on or off for the chat's agent. */
function ChatConnectorsSubmenu({ disabled }: { disabled: boolean }) {
  const connectors = useContext(ConnectorsContext);

  return connectors ? (
    <ChatConnectorsSubmenuItems
      disabled={disabled}
      onAdd={connectors.onAdd}
      profileId={connectors.profileId}
    />
  ) : null;
}

function ChatConnectorsSubmenuItems({
  disabled,
  onAdd,
  profileId,
}: {
  disabled: boolean;
  onAdd: (() => void) | null;
  profileId: string;
}) {
  const navigate = useNavigate();
  const servers = useMcpServersQuery();
  const profile = useProfileQuery(profileId);
  const assign = useAssignMcpServerMutation();
  const unassign = useUnassignMcpServerMutation();

  const [pending, setPending] = useState<ReadonlyMap<string, boolean>>(
    () => new Map()
  );

  const assignedIds = new Set(
    profile.data?.mcpServers.map((server) => server.id) ?? []
  );

  const toggle = (serverId: string, on: boolean) => {
    setPending((current) => new Map(current).set(serverId, on));

    const mutation = on ? assign : unassign;

    mutation
      .mutateAsync({ profileId, serverId })
      .catch((error) => toast(formatError(error)))
      .finally(() =>
        setPending((current) => {
          const next = new Map(current);

          next.delete(serverId);

          return next;
        })
      );
  };

  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuSub>
        <DropdownMenuSubTrigger disabled={disabled}>
          <Plug01Icon aria-hidden className="size-4 text-muted-foreground" />
          {t("chat.composer.mcpServers")}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="min-w-56">
          <DropdownMenuItem
            onClick={() => navigate(profilePath(profileId, { section: "mcp" }))}
          >
            <Settings01Icon
              aria-hidden
              className="size-4 text-muted-foreground"
            />
            {t("chat.composer.manageMcp")}
          </DropdownMenuItem>
          {onAdd ? (
            <DropdownMenuItem onClick={onAdd}>
              <Add01Icon aria-hidden className="size-4 text-muted-foreground" />
              {t("chat.composer.addMcp")}
            </DropdownMenuItem>
          ) : null}
          {servers.data && servers.data.length > 0 ? (
            <DropdownMenuSeparator />
          ) : null}
          {servers.data?.map((server) => {
            const saving = pending.has(server.id);

            const checked =
              pending.get(server.id) ?? assignedIds.has(server.id);

            return (
              <DropdownMenuCheckboxItem
                checked={checked}
                closeOnClick={false}
                disabled={saving || !profile.data}
                key={server.id}
                onCheckedChange={(next) => toggle(server.id, next)}
              >
                <span className="min-w-0 flex-1 truncate">{server.name}</span>
                {saving ? (
                  <Spinner className="size-3.5 text-muted-foreground" />
                ) : null}
                <span
                  aria-hidden
                  className={cn(
                    "relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full transition-colors",
                    checked ? "bg-primary" : "bg-muted-foreground/30"
                  )}
                >
                  <span
                    className={cn(
                      "block size-3.5 rounded-full bg-background shadow-sm transition-transform",
                      checked ? "translate-x-4" : "translate-x-0.5"
                    )}
                  />
                </span>
              </DropdownMenuCheckboxItem>
            );
          })}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    </>
  );
}

function StopIcon() {
  return (
    <span
      aria-hidden
      className="inline-block size-3 shrink-0 rounded-[3px] bg-current"
    />
  );
}
