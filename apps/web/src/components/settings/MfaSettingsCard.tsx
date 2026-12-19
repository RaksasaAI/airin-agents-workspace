import type { PasskeyCredentialResponse } from "@airin/core/contract";
import { Button } from "@airin/ui/button";
import { Card, CardContent } from "@airin/ui/card";
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { Input } from "@airin/ui/input";
import { toast } from "@airin/ui/toast";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { MfaCodeInput } from "@/components/MfaCodeInput";
import { AddPasskeyControl } from "@/components/settings/AddPasskeyControl";
import { useAuth } from "@/context/use-auth";
import { client, formatError } from "@/lib/client";
import { t } from "@/lib/i18n";
import { createPasskey, getPasskey } from "@/lib/passkey";

type BackupCodeMethod = "mfa" | "passkey";

/** Asks for an enrolled passkey, to prove it before adding an authenticator. */
async function passkeyProof(): Promise<{
  passkey: PasskeyCredentialResponse;
  passkeyChallenge: string;
}> {
  const options = await client.getPasskeyLoginOptions();

  return {
    passkey: await getPasskey(options.options),
    passkeyChallenge: options.challenge,
  };
}

type MfaUser = ReturnType<typeof useAuth>["user"];

function MfaSettingsContent({
  actions,
  state,
}: {
  actions: {
    cancelTotpSetup: () => void;
    openBackupCodeDialog: () => void;
    setCode: (value: string) => void;
    setDisableConfirmOpen: (value: boolean) => void;
    setDisablePasskeyBackupCode: (value: string) => void;
    setDisablePasskeyDialogOpen: (value: boolean) => void;
    setError: (value: string | null) => void;
    startPasskey: (proof?: { mfaCode: string }) => Promise<boolean>;
    startTotp: () => void;
    verifyTotp: () => void;
  };
  state: {
    backupCodes: string[];
    busy: boolean;
    code: string;
    error: string | null;
    totpUri: string | null;
    user: MfaUser;
  };
}) {
  const {
    cancelTotpSetup,
    openBackupCodeDialog,
    setCode,
    setDisableConfirmOpen,
    setDisablePasskeyBackupCode,
    setDisablePasskeyDialogOpen,
    setError,
    startPasskey,
    startTotp,
    verifyTotp,
  } = actions;

  const { backupCodes, busy, code, error, totpUri, user } = state;

  return (
    <CardContent className="p-0">
      <div className="border-border border-b px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium text-foreground text-sm">
              {t("admin.mfa.title")}
            </p>
            <p className="text-muted-foreground text-xs">
              {t("admin.mfa.subtitle")}
            </p>
          </div>
          <span className="shrink-0 text-muted-foreground text-xs">
            {user?.passkeyEnabled || user?.mfaEnabled
              ? t("admin.common.enabled")
              : t("admin.mfa.notEnrolled")}
          </span>
        </div>
      </div>
      <div className="border-border border-b px-4 py-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-medium text-sm">{t("admin.mfa.passkey")}</p>
            <p className="text-muted-foreground text-xs">
              {t("admin.mfa.passkeyHint")}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            {user?.passkeyEnabled ? (
              <Button
                disabled={busy}
                onClick={() => {
                  setDisablePasskeyBackupCode("");
                  setError(null);
                  setDisablePasskeyDialogOpen(true);
                }}
                type="button"
                variant="outline"
              >
                {t("admin.mfa.disablePasskey")}
              </Button>
            ) : (
              <AddPasskeyControl
                busy={busy}
                needsCode={Boolean(user?.mfaEnabled)}
                onStart={startPasskey}
              />
            )}
          </div>
        </div>
      </div>
      <div className="space-y-4 px-4 py-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-medium text-sm">
              {t("admin.mfa.authenticatorApp")}
            </p>
            <p className="text-muted-foreground text-xs">
              {t("admin.mfa.authenticatorHint")}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            {!totpUri &&
              (user?.mfaEnabled ? (
                <Button
                  disabled={busy}
                  onClick={() => {
                    setError(null);
                    setDisableConfirmOpen(true);
                  }}
                  type="button"
                  variant="outline"
                >
                  {t("admin.mfa.disableAuthenticator")}
                </Button>
              ) : (
                <Button disabled={busy} onClick={startTotp} type="button">
                  {t("admin.mfa.addAuthenticator")}
                </Button>
              ))}
          </div>
        </div>
        {error ? (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        ) : null}
        {totpUri ? (
          <div className="space-y-3">
            <p className="font-medium text-sm">{t("admin.mfa.scanTitle")}</p>
            <div className="flex flex-col items-center gap-2 p-2">
              <span className="rounded-full bg-zinc-800 px-3 py-1 font-semibold text-[10px] text-white uppercase tracking-wider">
                {t("admin.mfa.scanMe")}
              </span>
              <div className="rounded-2xl border-4 border-zinc-800 bg-white p-3 shadow-[0_4px_0_#27272a]">
                <QRCodeSVG
                  aria-label={t("admin.mfa.qrLabel")}
                  bgColor="#ffffff"
                  fgColor="#27272a"
                  size={180}
                  value={totpUri}
                />
              </div>
            </div>
            <label className="block font-medium text-sm" htmlFor="mfa-code">
              {t("admin.mfa.enterCode")}
            </label>
            <MfaCodeInput id="mfa-code" onChange={setCode} value={code} />
          </div>
        ) : null}
        {totpUri ? (
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              disabled={busy || code.trim().length < 6}
              onClick={verifyTotp}
              type="button"
            >
              {t("admin.mfa.verifyEnable")}
            </Button>
            <Button
              disabled={busy}
              onClick={cancelTotpSetup}
              type="button"
              variant="outline"
            >
              {t("admin.common.cancel")}
            </Button>
          </div>
        ) : null}
        <div className="flex items-start justify-between gap-4 border-border border-t pt-4">
          <div>
            <p className="font-medium text-sm">{t("admin.mfa.backupCodes")}</p>
            <p className="text-muted-foreground text-xs">
              {t("admin.mfa.backupCodesHint")}
            </p>
          </div>
          <Button
            disabled={busy || !(user?.passkeyEnabled || user?.mfaEnabled)}
            onClick={openBackupCodeDialog}
            type="button"
            variant="outline"
          >
            {user?.backupCodesEnabled
              ? t("admin.mfa.regenerateCodes")
              : t("admin.mfa.generateCodes")}
          </Button>
        </div>
        {backupCodes.length > 0 ? (
          <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 dark:border-amber-700 dark:bg-amber-950/30">
            <p className="font-medium text-sm">{t("admin.mfa.backupCodes")}</p>
            <p className="text-muted-foreground text-xs">
              {t("admin.mfa.backupCodesOnce")}
            </p>
            <code className="grid grid-cols-2 gap-1 font-mono text-sm sm:grid-cols-5">
              {backupCodes.map((backupCode) => (
                <span key={backupCode}>{backupCode}</span>
              ))}
            </code>
          </div>
        ) : null}
      </div>
    </CardContent>
  );
}

function DisableMfaDialogs({
  busy,
  disableBackupCode,
  disableCode,
  disableConfirmOpen,
  disableMethod,
  disableMfa,
  disableVerifyOpen,
  error,
  setDisableBackupCode,
  setDisableCode,
  setDisableConfirmOpen,
  setDisableMethod,
  setDisableVerifyOpen,
  setError,
}: {
  busy: boolean;
  disableBackupCode: string;
  disableCode: string;
  disableConfirmOpen: boolean;
  disableMethod: "totp" | "backup";
  disableMfa: () => Promise<void>;
  disableVerifyOpen: boolean;
  error: string | null;
  setDisableBackupCode: (value: string) => void;
  setDisableCode: (value: string) => void;
  setDisableConfirmOpen: (value: boolean) => void;
  setDisableMethod: (value: "totp" | "backup") => void;
  setDisableVerifyOpen: (value: boolean) => void;
  setError: (value: string | null) => void;
}) {
  return (
    <>
      {disableConfirmOpen ? (
        <ConfirmDialog
          confirmLabel={t("admin.mfa.continue")}
          description={t("admin.mfa.disableConfirmBody")}
          onClose={() => setDisableConfirmOpen(false)}
          onConfirm={async () => {
            setError(null);
            setDisableVerifyOpen(true);
          }}
          title={t("admin.mfa.disableConfirmTitle")}
        />
      ) : null}
      <Dialog
        onOpenChange={(open) => {
          if (!(open || busy)) {
            setDisableVerifyOpen(false);
            setDisableCode("");
            setDisableBackupCode("");
            setDisableMethod("totp");
            setError(null);
          }
        }}
        open={disableVerifyOpen}
      >
        <DialogContent showCloseButton={!busy}>
          <DialogHeader>
            <DialogTitle>{t("admin.mfa.verifyIdentity")}</DialogTitle>
            <DialogDescription>
              {disableMethod === "totp"
                ? t("admin.mfa.disableTotpHint")
                : t("admin.mfa.disableBackupHint")}
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          ) : null}
          {disableMethod === "totp" ? (
            <>
              <label
                className="block font-medium text-sm"
                htmlFor="disable-mfa-code"
              >
                {t("admin.mfa.authenticatorCode")}
              </label>
              <MfaCodeInput
                id="disable-mfa-code"
                onChange={setDisableCode}
                value={disableCode}
              />
            </>
          ) : (
            <>
              <label
                className="block font-medium text-sm"
                htmlFor="disable-mfa-backup-code"
              >
                {t("admin.mfa.backupCode")}
              </label>
              <Input
                autoComplete="off"
                id="disable-mfa-backup-code"
                onChange={(event) => setDisableBackupCode(event.target.value)}
                placeholder={t("admin.mfa.backupCodePlaceholder")}
                value={disableBackupCode}
              />
            </>
          )}
          <Button
            className="w-fit px-0"
            disabled={busy}
            onClick={() => {
              setDisableMethod(disableMethod === "totp" ? "backup" : "totp");
              setDisableCode("");
              setDisableBackupCode("");
              setError(null);
            }}
            size="sm"
            type="button"
            variant="ghost"
          >
            {disableMethod === "totp"
              ? t("admin.mfa.useBackupInstead")
              : t("admin.mfa.useAuthenticatorCodeInstead")}
          </Button>
          <DialogFooter>
            <Button
              disabled={busy}
              onClick={() => {
                setDisableVerifyOpen(false);
                setDisableCode("");
                setDisableBackupCode("");
                setDisableMethod("totp");
                setError(null);
              }}
              type="button"
              variant="outline"
            >
              {t("admin.common.cancel")}
            </Button>
            <Button
              disabled={
                busy ||
                (disableMethod === "totp"
                  ? disableCode.trim().length < 6
                  : disableBackupCode.trim().length === 0)
              }
              onClick={() => void disableMfa()}
              type="button"
              variant="destructive"
            >
              {t("admin.mfa.disableMfa")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function MfaActionDialogs({
  actions,
  state,
}: {
  actions: {
    disableMfa: () => Promise<void>;
    disablePasskeyWithBackupCode: () => Promise<void>;
    disablePasskeyWithPasskey: () => Promise<void>;
    generateBackupCodes: () => Promise<void>;
    setBackupCodeDialogOpen: (value: boolean) => void;
    setBackupCodeInput: (value: string) => void;
    setBackupCodeMethod: (value: BackupCodeMethod) => void;
    setDisableBackupCode: (value: string) => void;
    setDisableCode: (value: string) => void;
    setDisableConfirmOpen: (value: boolean) => void;
    setDisableMethod: (value: "totp" | "backup") => void;
    setDisablePasskeyBackupCode: (value: string) => void;
    setDisablePasskeyDialogOpen: (value: boolean) => void;
    setDisableVerifyOpen: (value: boolean) => void;
    setError: (value: string | null) => void;
  };
  state: {
    backupCodeDialogOpen: boolean;
    backupCodeInput: string;
    backupCodeMethod: BackupCodeMethod;
    busy: boolean;
    disableBackupCode: string;
    disableCode: string;
    disableConfirmOpen: boolean;
    disableMethod: "totp" | "backup";
    disablePasskeyBackupCode: string;
    disablePasskeyDialogOpen: boolean;
    disableVerifyOpen: boolean;
    error: string | null;
    user: MfaUser;
  };
}) {
  const {
    disableMfa,
    disablePasskeyWithBackupCode,
    disablePasskeyWithPasskey,
    generateBackupCodes,
    setBackupCodeDialogOpen,
    setBackupCodeInput,
    setBackupCodeMethod,
    setDisableBackupCode,
    setDisableCode,
    setDisableConfirmOpen,
    setDisableMethod,
    setDisablePasskeyBackupCode,
    setDisablePasskeyDialogOpen,
    setDisableVerifyOpen,
    setError,
  } = actions;

  const {
    backupCodeDialogOpen,
    backupCodeInput,
    backupCodeMethod,
    busy,
    disableBackupCode,
    disableCode,
    disableConfirmOpen,
    disableMethod,
    disablePasskeyBackupCode,
    disablePasskeyDialogOpen,
    disableVerifyOpen,
    error,
    user,
  } = state;

  return (
    <>
      <DisableMfaDialogs
        busy={busy}
        disableBackupCode={disableBackupCode}
        disableCode={disableCode}
        disableConfirmOpen={disableConfirmOpen}
        disableMethod={disableMethod}
        disableMfa={disableMfa}
        disableVerifyOpen={disableVerifyOpen}
        error={error}
        setDisableBackupCode={setDisableBackupCode}
        setDisableCode={setDisableCode}
        setDisableConfirmOpen={setDisableConfirmOpen}
        setDisableMethod={setDisableMethod}
        setDisableVerifyOpen={setDisableVerifyOpen}
        setError={setError}
      />
      <Dialog
        onOpenChange={(open) => {
          if (!(open || busy)) {
            setDisablePasskeyDialogOpen(false);
            setDisablePasskeyBackupCode("");
            setError(null);
          }
        }}
        open={disablePasskeyDialogOpen}
      >
        <DialogContent showCloseButton={!busy}>
          <DialogHeader>
            <DialogTitle>{t("admin.mfa.disablePasskeyTitle")}</DialogTitle>
            <DialogDescription>
              {t("admin.mfa.disablePasskeyHint")}
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          ) : null}
          <Button
            disabled={busy}
            onClick={() => void disablePasskeyWithPasskey()}
            type="button"
            variant="outline"
          >
            {t("admin.mfa.usePasskey")}
          </Button>
          <div className="space-y-2">
            <label
              className="block font-medium text-sm"
              htmlFor="disable-passkey-backup-code"
            >
              {t("admin.mfa.backupCode")}
            </label>
            <Input
              autoComplete="off"
              id="disable-passkey-backup-code"
              onChange={(event) =>
                setDisablePasskeyBackupCode(event.target.value)
              }
              placeholder={t("admin.mfa.backupCodePlaceholder")}
              value={disablePasskeyBackupCode}
            />
          </div>
          <DialogFooter>
            <Button
              disabled={busy}
              onClick={() => {
                setDisablePasskeyDialogOpen(false);
                setDisablePasskeyBackupCode("");
                setError(null);
              }}
              type="button"
              variant="outline"
            >
              {t("admin.common.cancel")}
            </Button>
            <Button
              disabled={busy || disablePasskeyBackupCode.trim().length === 0}
              onClick={() => void disablePasskeyWithBackupCode()}
              type="button"
              variant="destructive"
            >
              {t("admin.mfa.disablePasskey")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        onOpenChange={(open) => {
          if (!(open || busy)) {
            setBackupCodeDialogOpen(false);
            setBackupCodeInput("");
            setError(null);
          }
        }}
        open={backupCodeDialogOpen}
      >
        <DialogContent showCloseButton={!busy}>
          <DialogHeader>
            <DialogTitle>
              {user?.backupCodesEnabled
                ? t("admin.mfa.regenerateTitle")
                : t("admin.mfa.generateTitle")}
            </DialogTitle>
            <DialogDescription>
              {t("admin.mfa.regenerateHint")}
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          ) : null}
          {backupCodeMethod === "passkey" ? (
            <p className="text-muted-foreground text-sm">
              {t("admin.mfa.approvePasskey")}
            </p>
          ) : (
            <>
              <label
                className="block font-medium text-sm"
                htmlFor="backup-mfa-code"
              >
                {t("admin.mfa.authenticatorCode")}
              </label>
              <MfaCodeInput
                id="backup-mfa-code"
                onChange={setBackupCodeInput}
                value={backupCodeInput}
              />
            </>
          )}
          {user?.passkeyEnabled && user.mfaEnabled ? (
            <Button
              className="w-fit px-0"
              disabled={busy}
              onClick={() => {
                setBackupCodeMethod(
                  backupCodeMethod === "passkey" ? "mfa" : "passkey"
                );
                setBackupCodeInput("");
                setError(null);
              }}
              size="sm"
              type="button"
              variant="ghost"
            >
              {backupCodeMethod === "passkey"
                ? t("admin.mfa.useAuthenticatorInstead")
                : t("admin.mfa.usePasskeyInstead")}
            </Button>
          ) : null}
          <DialogFooter>
            <Button
              disabled={busy}
              onClick={() => {
                setBackupCodeDialogOpen(false);
                setBackupCodeInput("");
                setError(null);
              }}
              type="button"
              variant="outline"
            >
              {t("admin.common.cancel")}
            </Button>
            <Button
              disabled={
                busy ||
                (backupCodeMethod !== "passkey" &&
                  backupCodeInput.trim().length === 0)
              }
              onClick={() => void generateBackupCodes()}
              type="button"
            >
              {t("admin.mfa.generateCodes")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function MfaSettingsCard() {
  const { user, refreshSession } = useAuth();
  const [totpUri, setTotpUri] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [disablePasskeyDialogOpen, setDisablePasskeyDialogOpen] =
    useState(false);

  const [disablePasskeyBackupCode, setDisablePasskeyBackupCode] = useState("");
  const [available, setAvailable] = useState(false);
  const [disableCode, setDisableCode] = useState("");
  const [disableBackupCode, setDisableBackupCode] = useState("");
  const [disableMethod, setDisableMethod] = useState<"totp" | "backup">("totp");
  const [disableConfirmOpen, setDisableConfirmOpen] = useState(false);
  const [disableVerifyOpen, setDisableVerifyOpen] = useState(false);
  const [backupCodeDialogOpen, setBackupCodeDialogOpen] = useState(false);
  const [backupCodeInput, setBackupCodeInput] = useState("");

  const [backupCodeMethod, setBackupCodeMethod] =
    useState<BackupCodeMethod>("passkey");

  useEffect(() => {
    client
      .getMfaPolicy()
      .then((policy) => setAvailable(policy.enabled))
      .catch(() => setAvailable(false));
  }, []);

  function openBackupCodeDialog() {
    if (!(user?.passkeyEnabled || user?.mfaEnabled)) {
      return;
    }

    setBackupCodeInput("");
    setBackupCodeMethod(user.passkeyEnabled ? "passkey" : "mfa");
    setError(null);
    setBackupCodeDialogOpen(true);
  }

  async function generateBackupCodes() {
    setBusy(true);
    setError(null);

    try {
      let input:
        | { mfaCode: string }
        | {
            passkey: PasskeyCredentialResponse;
            passkeyChallenge: string;
          };

      if (backupCodeMethod === "passkey") {
        if (!user?.email) {
          return;
        }

        const result = await client.getPasskeyLoginOptions();
        input = {
          passkey: await getPasskey(result.options),
          passkeyChallenge: result.challenge,
        };
      } else {
        input = { mfaCode: backupCodeInput.trim() };
      }

      const result = await client.generateBackupCodes(input);
      setBackupCodes(result.backupCodes);
      setBackupCodeInput("");
      setBackupCodeDialogOpen(false);
      await refreshSession();
      toast(t("admin.mfa.toastBackupGenerated"));
    } catch (err) {
      setError(formatError(err));
    } finally {
      setBusy(false);
    }
  }

  async function startPasskey(proof?: { mfaCode: string }): Promise<boolean> {
    setBusy(true);
    setError(null);

    try {
      // An account that already has a second factor proves it first.
      const result = await client.startPasskey(proof);
      const credential = await createPasskey(result.options);

      const verification = await client.verifyPasskey(
        result.challenge,
        credential
      );

      if (verification.backupCodes.length > 0) {
        setBackupCodes(verification.backupCodes);
      }

      await refreshSession();
      toast(
        verification.backupCodes.length > 0
          ? t("admin.mfa.toastPasskeyEnabledCodes")
          : t("admin.mfa.toastPasskeyEnabledKept")
      );

      return true;
    } catch (err) {
      setError(formatError(err));

      return false;
    } finally {
      setBusy(false);
    }
  }

  async function disablePasskeyWithPasskey() {
    setBusy(true);
    setError(null);

    try {
      const result = await client.getPasskeyLoginOptions();
      const credential = await getPasskey(result.options);
      await client.disablePasskey({
        challenge: result.challenge,
        credential,
      });
      await refreshSession();
      setDisablePasskeyDialogOpen(false);
      setDisablePasskeyBackupCode("");
      toast(t("admin.mfa.toastPasskeyDisabled"));
    } catch (err) {
      setError(formatError(err));
    } finally {
      setBusy(false);
    }
  }

  async function disablePasskeyWithBackupCode() {
    setBusy(true);
    setError(null);

    try {
      await client.disablePasskey({
        backupCode: disablePasskeyBackupCode.trim(),
      });
      await refreshSession();
      setDisablePasskeyDialogOpen(false);
      setDisablePasskeyBackupCode("");
      toast(t("admin.mfa.toastPasskeyDisabled"));
    } catch (err) {
      setError(formatError(err));
    } finally {
      setBusy(false);
    }
  }

  if (!available) {
    return null;
  }

  async function startTotp() {
    setBusy(true);
    setError(null);

    try {
      const result = await client.startTotp(
        user?.passkeyEnabled ? await passkeyProof() : undefined
      );

      setTotpUri(result.uri);
      setBackupCodes([]);
    } catch (err) {
      setError(formatError(err));
    } finally {
      setBusy(false);
    }
  }

  async function verifyTotp() {
    setBusy(true);
    setError(null);

    try {
      const result = await client.verifyTotp(code.trim());
      setBackupCodes(result.backupCodes);
      setTotpUri(null);
      setCode("");
      await refreshSession();
      toast(
        result.backupCodes.length > 0
          ? t("admin.mfa.toastAuthenticatorEnabledCodes")
          : t("admin.mfa.toastAuthenticatorEnabled")
      );
    } catch (err) {
      setError(formatError(err));
    } finally {
      setBusy(false);
    }
  }

  async function disableMfa() {
    setBusy(true);
    setError(null);

    try {
      await client.disableMfa(
        disableMethod === "totp"
          ? { code: disableCode.trim() }
          : { backupCode: disableBackupCode.trim() }
      );
      setBackupCodes([]);
      setDisableVerifyOpen(false);
      setDisableCode("");
      setDisableBackupCode("");
      setDisableMethod("totp");
      await refreshSession();
      toast(t("admin.mfa.toastAuthenticatorDisabled"));
    } catch (err) {
      setError(formatError(err));
    } finally {
      setBusy(false);
    }
  }

  function cancelTotpSetup() {
    setTotpUri(null);
    setCode("");
    setError(null);
  }

  return (
    <Card className="w-full overflow-hidden shadow-none">
      <MfaSettingsContent
        actions={{
          cancelTotpSetup,
          openBackupCodeDialog,
          setCode,
          setDisableConfirmOpen,
          setDisablePasskeyBackupCode,
          setDisablePasskeyDialogOpen,
          setError,
          startPasskey,
          startTotp,
          verifyTotp,
        }}
        state={{ backupCodes, busy, code, error, totpUri, user }}
      />
      <MfaActionDialogs
        actions={{
          disableMfa,
          disablePasskeyWithBackupCode,
          disablePasskeyWithPasskey,
          generateBackupCodes,
          setBackupCodeDialogOpen,
          setBackupCodeInput,
          setBackupCodeMethod,
          setDisableBackupCode,
          setDisableCode,
          setDisableConfirmOpen,
          setDisableMethod,
          setDisablePasskeyBackupCode,
          setDisablePasskeyDialogOpen,
          setDisableVerifyOpen,
          setError,
        }}
        state={{
          backupCodeDialogOpen,
          backupCodeInput,
          backupCodeMethod,
          busy,
          disableBackupCode,
          disableCode,
          disableConfirmOpen,
          disableMethod,
          disablePasskeyBackupCode,
          disablePasskeyDialogOpen,
          disableVerifyOpen,
          error,
          user,
        }}
      />
    </Card>
  );
}
