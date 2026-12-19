import { Button } from "@airin/ui/button";
import { useState } from "react";
import { MfaCodeInput } from "@/components/MfaCodeInput";
import { t } from "@/lib/i18n";

/**
 * "Add passkey". With an authenticator already on, the server asks for one
 * of its codes first, so a stolen session cannot enroll its own passkey.
 */
export function AddPasskeyControl({
  busy,
  needsCode,
  onStart,
}: {
  busy: boolean;
  needsCode: boolean;
  onStart: (proof?: { mfaCode: string }) => Promise<boolean>;
}) {
  const [code, setCode] = useState("");
  const ready = !needsCode || code.trim().length >= 6;

  async function start() {
    if (await onStart(needsCode ? { mfaCode: code.trim() } : undefined)) {
      setCode("");
    }
  }

  return (
    <>
      {needsCode ? (
        <MfaCodeInput
          id="passkey-reauth-code"
          onChange={setCode}
          value={code}
        />
      ) : null}
      <Button
        disabled={busy || !ready}
        onClick={() => void start()}
        type="button"
      >
        {t("admin.passkey.add")}
      </Button>
    </>
  );
}
