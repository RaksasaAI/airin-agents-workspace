import { defineMessages } from "../../define";

/** Plugin host error codes (`errors.plugin.`). */
export default defineMessages({
  en: {
    "errors.plugin.busy": "Plugins are busy right now. Try again in a moment.",
    "errors.plugin.cancelled": "The request was cancelled.",
    "errors.plugin.digestMismatch":
      "The plugin package failed its safety check. Download it again from a trusted source.",
    "errors.plugin.incompatible":
      "This plugin isn't compatible with this version of Airin.",
    "errors.plugin.interrupted":
      "The plugin action was interrupted. Try again.",
    "errors.plugin.inUse":
      "This plugin is still in use. Stop using it first, then try again.",
    "errors.plugin.invalidManifest":
      "The plugin's description file is missing or invalid.",
    "errors.plugin.invalidPackage":
      "This plugin package is damaged or isn't a valid plugin.",
    "errors.plugin.invalidState":
      "The plugin can't do this right now. Refresh the page and try again.",
    "errors.plugin.missingFile":
      "The plugin package is missing a file it needs.",
    "errors.plugin.notEnabled": "This plugin isn't turned on. Enable it first.",
    "errors.plugin.notInstalled": "This plugin isn't installed.",
    "errors.plugin.packageUnavailable":
      "This plugin package is no longer available.",
    "errors.plugin.quota":
      "Your usage limit has been reached. Ask an admin to raise it.",
    "errors.plugin.tooLarge": "This plugin package is too large.",
    "errors.plugin.unknownAction": "This plugin doesn't support that action.",
    "errors.plugin.unsafePath":
      "The plugin package contains an unsafe file location.",
    "errors.plugin.versionConflict":
      "A different version of this plugin is already installed.",
  },
  id: {
    "errors.plugin.busy": "Plugin sedang sibuk. Coba lagi sebentar lagi.",
    "errors.plugin.cancelled": "Permintaan dibatalkan.",
    "errors.plugin.digestMismatch":
      "Paket plugin gagal dalam pemeriksaan keamanan. Unduh ulang dari sumber tepercaya.",
    "errors.plugin.incompatible":
      "Plugin ini tidak kompatibel dengan versi Airin ini.",
    "errors.plugin.interrupted": "Tindakan plugin terhenti. Coba lagi.",
    "errors.plugin.inUse":
      "Plugin ini masih digunakan. Hentikan penggunaannya terlebih dahulu, lalu coba lagi.",
    "errors.plugin.invalidManifest":
      "File deskripsi plugin tidak ada atau tidak valid.",
    "errors.plugin.invalidPackage":
      "Paket plugin ini rusak atau bukan plugin yang valid.",
    "errors.plugin.invalidState":
      "Plugin tidak dapat melakukan ini sekarang. Muat ulang halaman lalu coba lagi.",
    "errors.plugin.missingFile":
      "Paket plugin tidak memiliki file yang dibutuhkan.",
    "errors.plugin.notEnabled":
      "Plugin ini belum diaktifkan. Aktifkan terlebih dahulu.",
    "errors.plugin.notInstalled": "Plugin ini belum dipasang.",
    "errors.plugin.packageUnavailable":
      "Paket plugin ini sudah tidak tersedia.",
    "errors.plugin.quota":
      "Batas penggunaan Anda telah tercapai. Minta admin untuk menaikkannya.",
    "errors.plugin.tooLarge": "Paket plugin ini terlalu besar.",
    "errors.plugin.unknownAction":
      "Plugin ini tidak mendukung tindakan tersebut.",
    "errors.plugin.unsafePath":
      "Paket plugin berisi lokasi file yang tidak aman.",
    "errors.plugin.versionConflict":
      "Versi lain dari plugin ini sudah terpasang.",
  },
});
