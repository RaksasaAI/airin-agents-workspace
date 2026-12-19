import type { ProviderInstanceSummary } from "@airin/core/contract";
import { Button } from "@airin/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { Spinner } from "@airin/ui/spinner";
import { LinkSquare02Icon } from "hugeicons-react";
import {
  DeviceSignInCode,
  useDeviceSignIn,
} from "@/components/ChatgptSignInPanel";
import type { DeviceSignIn } from "@/components/subscription-sign-in.shared";
import { t } from "@/lib/i18n";

export function ProviderReconnectDialog<T>({
  open,
  instance,
  signIn,
  busy,
  dialogError,
  onOpenChange,
  onConnected,
}: {
  open: boolean;
  instance: ProviderInstanceSummary;
  signIn: DeviceSignIn<T>;
  busy: boolean;
  dialogError: string | null;
  onOpenChange: (open: boolean) => void;
  onConnected: (oauth: T) => void;
}) {
  const device = useDeviceSignIn(signIn, {
    onOAuthChange: (oauth) => {
      if (oauth) {
        onConnected(oauth);
      }
    },
  });

  const waiting = device.flow === "waiting";
  const error = device.error ?? dialogError;

  const verb = instance.hasApiKey
    ? t("admin.provider.reconnect")
    : t("admin.provider.connect");

  return (
    <Dialog
      onOpenChange={(nextOpen) => {
        if (!(nextOpen || busy)) {
          device.cancel();
          onOpenChange(false);
        }
      }}
      open={open}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {instance.hasApiKey
              ? t("admin.provider.reconnectTitle", { label: signIn.label })
              : t("admin.provider.connectTitle", { label: signIn.label })}
          </DialogTitle>
          {instance.hasApiKey ? (
            <DialogDescription>
              {t("admin.provider.reconnectBody")}
            </DialogDescription>
          ) : null}
        </DialogHeader>
        {waiting ? (
          <div className="space-y-3 rounded-md border p-3">
            <DeviceSignInCode
              loginUrl={device.loginUrl}
              userCode={device.userCode}
              verificationUri={device.verificationUri}
            />
          </div>
        ) : null}
        {error ? (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button
            disabled={busy}
            onClick={() => {
              device.cancel();
              onOpenChange(false);
            }}
            type="button"
            variant="outline"
          >
            {t("admin.common.cancel")}
          </Button>
          <Button
            disabled={busy || waiting}
            onClick={() => void device.start()}
            type="button"
          >
            {busy || waiting ? (
              <Spinner className="mr-2" />
            ) : (
              <LinkSquare02Icon className="mr-2 size-4" />
            )}
            {waiting ? t("admin.provider.waitingSignIn") : verb}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
