// Default labels for the shared UI kit, in the dashboard's language.
// The web app sets <html lang> to "en" or "id" and remounts on a change,
// so reading it at render time is enough. Anything else falls back to English.

const en = {
  cancel: "Cancel",
  charsSuffix: "chars",
  clickToEdit: "Click to edit…",
  close: "Close",
  commandPalette: "Command Palette",
  commandSearch: "Search for a command to run...",
  copied: "Copied",
  copy: "Copy",
  copyCode: "Copy code",
  delete: "Delete",
  edit: "Edit",
  editLabel: (label: string) => `Edit ${label.toLowerCase()}`,
  line: "line",
  lines: "lines",
  loading: "Loading",
  matrixDisplay: "matrix display",
  save: "Save",
  saveShortcut: "Save (⌘S)",
};

const id: typeof en = {
  cancel: "Batal",
  charsSuffix: "karakter",
  clickToEdit: "Klik untuk mengubah…",
  close: "Tutup",
  commandPalette: "Palet Perintah",
  commandSearch: "Cari perintah untuk dijalankan...",
  copied: "Disalin",
  copy: "Salin",
  copyCode: "Salin kode",
  delete: "Hapus",
  edit: "Ubah",
  editLabel: (label: string) => `Ubah ${label.toLowerCase()}`,
  line: "baris",
  lines: "baris",
  loading: "Memuat",
  matrixDisplay: "tampilan matriks",
  save: "Simpan",
  saveShortcut: "Simpan (⌘S)",
};

export type UiText = typeof en;

export function uiText(): UiText {
  const lang =
    typeof document === "undefined" ? "" : document.documentElement.lang;

  return lang === "id" || lang.startsWith("id-") ? id : en;
}
