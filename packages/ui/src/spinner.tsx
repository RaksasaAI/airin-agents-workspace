import { Loading03Icon } from "hugeicons-react";
import { uiText } from "./lib/ui-text";
import { cn } from "./utils";

function Spinner({
  className,
  ...props
}: React.ComponentProps<typeof Loading03Icon>) {
  return (
    <Loading03Icon
      aria-label={uiText().loading}
      className={cn("size-4 animate-spin", className)}
      role="status"
      {...props}
    />
  );
}

export { Spinner };
