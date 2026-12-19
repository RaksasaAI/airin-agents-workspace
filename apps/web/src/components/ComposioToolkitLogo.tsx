import { cn } from "@airin/ui/utils";
import { Plug01Icon } from "hugeicons-react";
import { useState } from "react";
import { t } from "@/lib/i18n";

interface ComposioToolkitLogoProps {
  className?: string;
  logoUrl: string | null | undefined;
  name: string;
}

export function ComposioToolkitLogo({
  name,
  logoUrl,
  className,
}: ComposioToolkitLogoProps) {
  const [failed, setFailed] = useState(false);
  const showLogo = Boolean(logoUrl) && !failed;

  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-background",
        className
      )}
    >
      {showLogo ? (
        <img
          alt=""
          className="size-5 object-contain"
          decoding="async"
          loading="lazy"
          onError={() => setFailed(true)}
          src={logoUrl ?? undefined}
        />
      ) : (
        <Plug01Icon aria-hidden className="size-4 text-muted-foreground" />
      )}
      <span className="sr-only">{name}</span>
    </span>
  );
}

export function ComposioCustomAuthSteps({ name }: { name: string }) {
  return (
    <>
      <ol className="list-decimal space-y-2 pl-5 text-sm">
        <li>{t("shell.composioAuthSteps.openProject")}</li>
        <li>{t("shell.composioAuthSteps.createConfig", { name })}</li>
        <li>{t("shell.composioAuthSteps.returnHere")}</li>
      </ol>
      <a
        className="text-sm underline underline-offset-3"
        href="https://next.docs.composio.dev/docs/auth-configuration/custom-auth-configs"
        rel="noreferrer"
        target="_blank"
      >
        {t("shell.composioAuthSteps.viewGuide")}
      </a>
    </>
  );
}
