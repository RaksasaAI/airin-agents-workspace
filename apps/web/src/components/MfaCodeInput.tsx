import { Input } from "@airin/ui/input";
import { t } from "@/lib/i18n";

const CODE_LENGTH = 6;

export function MfaCodeInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Input
      aria-label={t("shell2.mfa.codeLabel")}
      autoComplete="one-time-code"
      id={id}
      inputMode="numeric"
      maxLength={CODE_LENGTH}
      onChange={(event) =>
        onChange(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))
      }
      placeholder={t("shell2.mfa.codePlaceholder")}
      value={value.replace(/\D/g, "").slice(0, CODE_LENGTH)}
    />
  );
}
