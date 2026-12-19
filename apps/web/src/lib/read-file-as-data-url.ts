import { t } from "@/lib/i18n";

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    // SAFETY: The enclosing parser checks the value before this conversion.
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () =>
      reject(reader.error ?? new Error(t("data.file.readFailed")));
    reader.readAsDataURL(file);
  });
}
