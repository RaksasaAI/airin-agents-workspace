import type {
  ChatgptOAuthCredentials,
  CustomModelEntry,
  XaiOAuthCredentials,
} from "@airin/core/contract";
import { Button } from "@airin/ui/button";
import { FormField } from "@airin/ui/form-field";
import { Spinner } from "@airin/ui/spinner";
import { useEffect, useRef, useState } from "react";
import {
  CHATGPT_SIGN_IN,
  type DeviceSignIn,
  XAI_SIGN_IN,
} from "@/components/subscription-sign-in.shared";
import { formatError } from "@/lib/client";
import { t } from "@/lib/i18n";

type SubscriptionSignInFlow = "idle" | "waiting" | "error";

export function useDeviceSignIn<T>(
  { completeDevice, loginUrl, startDevice }: DeviceSignIn<T>,
  {
    onModelsChange,
    onOAuthChange,
  }: {
    onModelsChange?: (models: CustomModelEntry[]) => void;
    onOAuthChange: (oauth: T | null) => void;
  }
) {
  const [flow, setFlow] = useState<SubscriptionSignInFlow>("idle");
  const [error, setError] = useState<string | null>(null);
  const [userCode, setUserCode] = useState<string | null>(null);
  const [verificationUri, setVerificationUri] = useState<string | null>(null);
  const signInAbortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      signInAbortRef.current?.abort();
    },
    []
  );

  const start = async () => {
    signInAbortRef.current?.abort();
    const controller = new AbortController();
    signInAbortRef.current = controller;

    setError(null);
    setFlow("waiting");
    onOAuthChange(null);
    onModelsChange?.([]);
    setUserCode(null);
    setVerificationUri(null);

    if (loginUrl) {
      window.open(loginUrl, "_blank", "noopener,noreferrer");
    }

    try {
      const started = await startDevice();

      if (controller.signal.aborted) {
        return;
      }

      setUserCode(started.userCode);
      setVerificationUri(started.verificationUri);

      if (!loginUrl) {
        window.open(started.verificationUri, "_blank", "noopener,noreferrer");
      }

      const result = await completeDevice(started.sessionId, controller.signal);

      if (controller.signal.aborted) {
        return;
      }

      onOAuthChange(result.oauth);
      onModelsChange?.(result.models ?? []);
      setFlow("idle");
      setError(null);
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }

      setFlow("error");
      setError(formatError(err));
    }
  };

  const cancel = () => {
    signInAbortRef.current?.abort();
    setFlow("idle");
    setError(null);
    setUserCode(null);
    setVerificationUri(null);
  };

  return { cancel, error, flow, loginUrl, start, userCode, verificationUri };
}

export function DeviceSignInCode({
  loginUrl,
  userCode,
  verificationUri,
}: {
  loginUrl?: string;
  userCode: string | null;
  verificationUri: string | null;
}) {
  return (
    <>
      <p className="text-sm">
        {t("shell.signIn.open")}{" "}
        <a
          className="underline"
          href={verificationUri ?? loginUrl}
          rel="noreferrer"
          target="_blank"
        >
          {verificationUri ?? t("shell.signIn.signInPage")}
        </a>{" "}
        {t("shell.signIn.enterCode")}
      </p>
      <p className="font-mono text-lg tracking-widest">{userCode}</p>
    </>
  );
}

interface SignInPanelProps<T> {
  density?: "default" | "compact";
  disabled?: boolean;
  oauth: T | null;
  onModelsChange?: (models: CustomModelEntry[]) => void;
  onOAuthChange: (oauth: T | null) => void;
}

function SubscriptionSignInPanel<T>({
  signIn,
  density = "default",
  disabled = false,
  oauth,
  onOAuthChange,
  onModelsChange,
}: SignInPanelProps<T> & { signIn: DeviceSignIn<T> }) {
  const { label } = signIn;
  const device = useDeviceSignIn(signIn, { onModelsChange, onOAuthChange });
  const connected = Boolean(oauth) && device.flow !== "waiting";

  return (
    <FormField
      density={density}
      footer={
        device.error ? (
          <p className="text-destructive text-sm" role="alert">
            {device.error}
          </p>
        ) : label === "ChatGPT" ? (
          <p className="text-muted-foreground text-xs">
            {t("shell.signIn.chatgptHint")}
          </p>
        ) : null
      }
      label={t("shell.signIn.account", { label })}
    >
      {connected ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm">{t("shell.common.connected")}</p>
          <Button
            disabled={disabled}
            onClick={() => void device.start()}
            type="button"
            variant="outline"
          >
            {t("shell.common.reconnect")}
          </Button>
        </div>
      ) : device.flow === "waiting" ? (
        <div className="space-y-3 rounded-md border p-3">
          <DeviceSignInCode
            loginUrl={device.loginUrl}
            userCode={device.userCode}
            verificationUri={device.verificationUri}
          />
          <div className="flex flex-wrap gap-2">
            <Button disabled type="button" variant="outline">
              <Spinner className="mr-2" />
              {t("shell.signIn.waiting")}
            </Button>
            <Button
              disabled={disabled}
              onClick={device.cancel}
              type="button"
              variant="ghost"
            >
              {t("shell.common.cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          disabled={disabled}
          onClick={() => void device.start()}
          type="button"
        >
          {t("shell.signIn.signInWith", { label })}
        </Button>
      )}
    </FormField>
  );
}

export function ChatgptSignInPanel(
  props: SignInPanelProps<ChatgptOAuthCredentials>
) {
  return <SubscriptionSignInPanel {...props} signIn={CHATGPT_SIGN_IN} />;
}

export function XaiSignInPanel(props: SignInPanelProps<XaiOAuthCredentials>) {
  return <SubscriptionSignInPanel {...props} signIn={XAI_SIGN_IN} />;
}
