import { Button } from "@airin/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@airin/ui/tooltip";
import { cn } from "@airin/ui/utils";
import { IncognitoIcon } from "hugeicons-react";
import { t } from "@/lib/i18n";

export function ChatCognitoControl({
  cognito,
  disabled = false,
  onCognitoChange,
}: {
  cognito: boolean;
  disabled?: boolean;
  onCognitoChange: (cognito: boolean) => void;
}) {
  return (
    <div
      aria-label={t("chat.cognito.mode")}
      className="flex items-center gap-1.5"
      role="group"
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              aria-label={
                cognito ? t("chat.cognito.turnOff") : t("chat.cognito.turnOn")
              }
              aria-pressed={cognito}
              className={cn(
                // Off it still needs a visible target, so it keeps a muted
                // disc instead of disappearing into the background the way a
                // bare ghost button does.
                "size-8 rounded-full transition-colors",
                cognito
                  ? "bg-foreground text-background hover:bg-foreground/90 hover:text-background"
                  : "bg-muted text-foreground/80 hover:bg-muted hover:text-foreground"
              )}
              disabled={disabled}
              id="chat-cognito-toggle"
              onClick={() => onCognitoChange(!cognito)}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <IncognitoIcon className="size-4" />
            </Button>
          }
        />
        <TooltipContent side="bottom">
          {cognito ? t("chat.cognito.onHint") : t("chat.cognito.offHint")}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
