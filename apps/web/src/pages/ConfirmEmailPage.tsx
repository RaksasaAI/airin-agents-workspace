import { Button } from "@airin/ui/button";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTheme } from "@/context/use-theme";
import { client, formatError } from "@/lib/client";
import { t } from "@/lib/i18n";
import { markLogoSrc } from "@/lib/theme";

/**
 * Opened from the link mailed to a new address. Confirming needs a click, so
 * a mail scanner that fetches the link does not apply the change by itself.
 */
export function ConfirmEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const { resolvedTheme } = useTheme();

  async function handleConfirm() {
    setError(null);
    setIsSubmitting(true);

    try {
      await client.completeEmailChange({ token });
      setCompleted(true);
    } catch (cause) {
      setError(formatError(cause));
    } finally {
      setIsSubmitting(false);
    }
  }

  let body: React.ReactNode = (
    <Button
      className="w-full"
      disabled={isSubmitting}
      onClick={handleConfirm}
      type="button"
    >
      {isSubmitting
        ? t("pages.confirmEmail.confirming")
        : t("pages.confirmEmail.confirm")}
    </Button>
  );

  if (!token) {
    body = (
      <p className="text-center text-muted-foreground text-sm">
        {t("pages.confirmEmail.noToken")}
      </p>
    );
  } else if (completed) {
    body = (
      <p className="text-center text-muted-foreground text-sm">
        {t("pages.confirmEmail.changedBody")}
      </p>
    );
  }

  return (
    <div className="flex h-svh items-center justify-center bg-background px-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center text-center">
          <img
            alt="Airin"
            className="mb-4 size-14 rounded-xl"
            src={markLogoSrc(resolvedTheme)}
          />
          <h1 className="font-semibold text-xl tracking-tight">
            {completed
              ? t("pages.confirmEmail.changed")
              : t("pages.confirmEmail.title")}
          </h1>
        </div>
        {body}
        {error ? (
          <div
            className="rounded-md bg-red-50 px-3 py-2 text-red-800 text-sm dark:bg-red-950/30 dark:text-red-200"
            role="alert"
          >
            {error}
          </div>
        ) : null}
        <Link
          className="block text-center font-medium text-primary text-sm hover:underline"
          to="/login"
        >
          {t("pages.confirmEmail.goToSignIn")}
        </Link>
      </div>
    </div>
  );
}
