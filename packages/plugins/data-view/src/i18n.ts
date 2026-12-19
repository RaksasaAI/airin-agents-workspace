// UI text for the Data View plugin, in the dashboard's language.
// The web app sets <html lang> to "en" or "id" and remounts on a change,
// so reading it at render time is enough. Anything else falls back to English.

const en = {
  add: "Add",
  addRow: "Add row",
  addSheet: "Add a sheet",
  cellValue: "Cell value",
  discardAndRefresh: "Discard and refresh",
  discardTitle: "Discard unsynced edits?",
  editsLost: (count: number) => `${count} unsynced edits will be lost.`,
  moreActions: "More actions",
  noSheets: "No sheets found",
  openInSheets: "Open in Google Sheets",
  pasteLink: "Paste a Google Sheets link",
  refresh: "Refresh",
  remove: "Remove",
  removeDescription: (title: string) =>
    `${title} leaves Data View. Google Sheets does not change.`,
  removeTitle: "Remove sheet?",
  searchSheets: "Search sheets",
  sheetsLink: "Google Sheets link",
  sync: "Sync",
  synced: "Synced",
  syncedCells: (count: number) => `Synced ${count} cells to Google Sheets.`,
  unsynced: (count: number) => `${count} unsynced`,
};

const id: typeof en = {
  add: "Tambah",
  addRow: "Tambah baris",
  addSheet: "Tambah sheet",
  cellValue: "Nilai sel",
  discardAndRefresh: "Buang dan muat ulang",
  discardTitle: "Buang perubahan yang belum disinkronkan?",
  editsLost: (count: number) =>
    `${count} perubahan yang belum disinkronkan akan hilang.`,
  moreActions: "Tindakan lainnya",
  noSheets: "Sheet tidak ditemukan",
  openInSheets: "Buka di Google Sheets",
  pasteLink: "Tempel link Google Sheets",
  refresh: "Muat ulang",
  remove: "Hapus",
  removeDescription: (title: string) =>
    `${title} akan dihapus dari Data View. Google Sheets tidak berubah.`,
  removeTitle: "Hapus sheet?",
  searchSheets: "Cari sheet",
  sheetsLink: "Link Google Sheets",
  sync: "Sinkronkan",
  synced: "Tersinkron",
  syncedCells: (count: number) => `${count} sel disinkronkan ke Google Sheets.`,
  unsynced: (count: number) => `${count} belum disinkronkan`,
};

export function text(): typeof en {
  const lang =
    typeof document === "undefined" ? "" : document.documentElement.lang;

  return lang === "id" || lang.startsWith("id-") ? id : en;
}
