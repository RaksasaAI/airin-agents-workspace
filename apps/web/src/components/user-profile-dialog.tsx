import { Button } from "@airin/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { Input } from "@airin/ui/input";
import { useState } from "react";
import { client, formatError } from "@/lib/client";
import { t } from "@/lib/i18n";

/** Account profile form opened from the sidebar user menu. */
export function UserProfileDialog({
  open,
  onOpenChange,
  email,
  name,
  phone,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  email: string;
  name: string;
  phone: string;
  onSaved: (result: { passwordChanged: boolean }) => void;
}) {
  const [formName, setFormName] = useState(name);
  const [formEmail, setFormEmail] = useState(email);
  const [formPhone, setFormPhone] = useState(phone);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [emailNotice, setEmailNotice] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setEmailNotice(null);
      setFormName(name);
      setFormEmail(email);
      setFormPhone(phone);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setError(null);
    }

    onOpenChange(nextOpen);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const trimmedEmail = formEmail.trim();

    if (!trimmedEmail) {
      setError(t("shell2.profileDialog.emailRequired"));

      return;
    }

    const emailChanged = trimmedEmail.toLowerCase() !== email.toLowerCase();

    if (emailChanged && !currentPassword) {
      setError(t("shell2.profileDialog.passwordForEmail"));

      return;
    }

    const wantsPasswordChange = Boolean(newPassword || confirmPassword);

    if (wantsPasswordChange) {
      if (!(currentPassword && newPassword)) {
        setError(t("shell2.profileDialog.passwordsRequired"));

        return;
      }

      if (newPassword !== confirmPassword) {
        setError(t("shell2.profileDialog.passwordMismatch"));

        return;
      }
    }

    setPending(true);

    try {
      const request: Parameters<typeof client.updateAuthProfile>[0] = {
        email: trimmedEmail,
        name: formName,
        phone: formPhone,
      };

      if (emailChanged) {
        request.currentPassword = currentPassword;
      }

      const updated = await client.updateAuthProfile(request);

      if (wantsPasswordChange) {
        await client.changePassword({
          currentPassword,
          newPassword,
        });
        onOpenChange(false);
        onSaved({ passwordChanged: true });

        return;
      }

      onSaved({ passwordChanged: false });

      if (updated.pendingEmail) {
        // The new address must confirm first; keep the dialog open to say so.
        setEmailNotice(
          t("shell2.profileDialog.emailPending", {
            email,
            pendingEmail: updated.pendingEmail,
          })
        );
        setFormEmail(email);
        setCurrentPassword("");

        return;
      }

      onOpenChange(false);
    } catch (err) {
      setError(formatError(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("shell2.profileDialog.title")}</DialogTitle>
          <DialogDescription>
            {t("shell2.profileDialog.description")}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => void handleSubmit(event)}
        >
          <div>
            <label
              className="mb-1 block font-medium text-sm"
              htmlFor="profile-name"
            >
              {t("shell2.profileDialog.name")}
            </label>
            <Input
              id="profile-name"
              onChange={(event) => setFormName(event.target.value)}
              placeholder={t("shell2.profileDialog.namePlaceholder")}
              value={formName}
            />
          </div>
          <div>
            <label
              className="mb-1 block font-medium text-sm"
              htmlFor="profile-email"
            >
              {t("shell2.profileDialog.email")}
            </label>
            <Input
              id="profile-email"
              onChange={(event) => setFormEmail(event.target.value)}
              required
              type="email"
              value={formEmail}
            />
          </div>
          <div>
            <label
              className="mb-1 block font-medium text-sm"
              htmlFor="profile-phone"
            >
              {t("shell2.profileDialog.phone")}{" "}
              <span className="font-normal text-muted-foreground">
                {t("shell2.profileDialog.optional")}
              </span>
            </label>
            <Input
              id="profile-phone"
              onChange={(event) => setFormPhone(event.target.value)}
              placeholder="+1234567890"
              value={formPhone}
            />
          </div>

          <div className="space-y-3 border-border border-t pt-4">
            <div>
              <p className="font-medium text-sm">
                {t("shell2.profileDialog.password")}
              </p>
              <p className="text-muted-foreground text-xs">
                {t("shell2.profileDialog.passwordHint")}
              </p>
            </div>
            <div>
              <label
                className="mb-1 block font-medium text-sm"
                htmlFor="profile-current-password"
              >
                {t("shell2.profileDialog.current")}
              </label>
              <Input
                autoComplete="current-password"
                id="profile-current-password"
                onChange={(event) => setCurrentPassword(event.target.value)}
                placeholder="••••••••"
                type="password"
                value={currentPassword}
              />
            </div>
            <div>
              <label
                className="mb-1 block font-medium text-sm"
                htmlFor="profile-new-password"
              >
                {t("shell2.profileDialog.new")}
              </label>
              <Input
                autoComplete="new-password"
                id="profile-new-password"
                onChange={(event) => setNewPassword(event.target.value)}
                placeholder="••••••••"
                type="password"
                value={newPassword}
              />
            </div>
            <div>
              <label
                className="mb-1 block font-medium text-sm"
                htmlFor="profile-confirm-password"
              >
                {t("shell2.profileDialog.confirm")}
              </label>
              <Input
                autoComplete="new-password"
                id="profile-confirm-password"
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="••••••••"
                type="password"
                value={confirmPassword}
              />
            </div>
          </div>

          {emailNotice ? (
            <p className="text-muted-foreground text-sm" role="status">
              {emailNotice}
            </p>
          ) : null}
          {error ? <p className="text-destructive text-sm">{error}</p> : null}

          <DialogFooter>
            <Button
              onClick={() => onOpenChange(false)}
              type="button"
              variant="outline"
            >
              {t("shell2.profileDialog.cancel")}
            </Button>
            <Button disabled={pending} type="submit">
              {pending
                ? t("shell2.profileDialog.saving")
                : t("shell2.profileDialog.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
