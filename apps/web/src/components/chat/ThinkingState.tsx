import { cn } from "@airin/ui/utils";
import { t } from "@/lib/i18n";
import styles from "./ThinkingState.module.css";

interface ThinkingStateProps {
  className?: string;
  label?: string;
}

export function ThinkingState({
  className,
  label = t("chat.thinking.label"),
}: ThinkingStateProps) {
  return (
    <span
      aria-live="polite"
      className={cn(styles.shimmer, className)}
      role="status"
    >
      {label}
    </span>
  );
}
