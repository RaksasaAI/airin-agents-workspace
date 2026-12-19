import { cn } from "@airin/ui/utils";
import { ComputerIcon, Moon02Icon, Sun01Icon } from "hugeicons-react";
import { useTheme } from "@/context/use-theme";
import { type MessageKey, t } from "@/lib/i18n";
import type { Theme } from "@/lib/theme";

const THEME_OPTIONS: {
  icon: typeof Sun01Icon;
  id: Theme;
  label: MessageKey;
}[] = [
  { icon: ComputerIcon, id: "system", label: "shell2.theme.system" },
  { icon: Sun01Icon, id: "light", label: "shell2.theme.light" },
  { icon: Moon02Icon, id: "dark", label: "shell2.theme.dark" },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="flex gap-0.5 rounded-lg bg-muted p-0.5">
      {THEME_OPTIONS.map((option) => {
        const selected = option.id === theme;
        const Icon = option.icon;

        return (
          <button
            aria-pressed={selected}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-md px-3 text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
              selected
                ? "bg-background font-medium text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
            key={option.id}
            onClick={() => setTheme(option.id)}
            type="button"
          >
            <Icon aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
            {t(option.label)}
          </button>
        );
      })}
    </div>
  );
}
