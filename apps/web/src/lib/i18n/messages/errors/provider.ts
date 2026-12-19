import { defineMessages } from "../../define";

/** Chat turn and AI provider errors (`errors.chat.`, `errors.provider.`). */
export default defineMessages({
  en: {
    "errors.chat.audio": "The recording couldn't be read. Record it again.",
    "errors.chat.busy":
      "The agent is still replying. Wait for it to finish, then try again.",
    "errors.chat.cancelled": "The reply was stopped.",
    "errors.chat.changed":
      "This chat changed while it was being updated. Try again.",
    "errors.chat.cliOnly":
      "This chat can only be continued from the Airin CLI.",
    "errors.chat.groupTurnEnded": "This group conversation turn has ended.",
    "errors.chat.incognitoClose": "An incognito chat can't be closed.",
    "errors.chat.noReply":
      "The model didn't send a reply. Try again, or switch to another model.",
    "errors.chat.previewTooLarge":
      "This file is too large to preview. Download it instead.",
    "errors.provider.apiKey":
      "The AI provider rejected the API key. Check the key in Settings → AI Providers.",
    "errors.provider.blocked":
      "The AI provider refused this request because of its content policy. Rephrase it and try again.",
    "errors.provider.contextTooLong":
      "This chat is too long for the model. Start a new chat, or switch to a model with a larger context.",
    "errors.provider.model":
      "The selected model isn't available. Choose another model.",
    "errors.provider.network":
      "We couldn't reach the AI provider. Check the connection and try again.",
    "errors.provider.quota":
      "The AI provider account is out of credit or quota. Top up the account, or switch to another model.",
    "errors.provider.rateLimit":
      "The AI provider is limiting requests right now. Wait a moment, then try again.",
    "errors.provider.timeout":
      "The AI provider took too long to respond. Try again, or switch to another model.",
    "errors.provider.unavailable":
      "The AI provider is busy or unavailable. Try again in a moment, or switch to another model.",
  },
  id: {
    "errors.chat.audio": "Rekaman tidak dapat dibaca. Rekam ulang.",
    "errors.chat.busy":
      "Agen masih membalas. Tunggu sampai selesai, lalu coba lagi.",
    "errors.chat.cancelled": "Balasan dihentikan.",
    "errors.chat.changed":
      "Chat ini berubah saat sedang diperbarui. Coba lagi.",
    "errors.chat.cliOnly": "Chat ini hanya bisa dilanjutkan dari Airin CLI.",
    "errors.chat.groupTurnEnded": "Giliran percakapan grup ini sudah berakhir.",
    "errors.chat.incognitoClose": "Chat penyamaran tidak dapat ditutup.",
    "errors.chat.noReply":
      "Model tidak mengirim balasan. Coba lagi, atau ganti ke model lain.",
    "errors.chat.previewTooLarge":
      "File ini terlalu besar untuk dipratinjau. Unduh filenya saja.",
    "errors.provider.apiKey":
      "Penyedia AI menolak API key. Periksa key di Pengaturan → Penyedia AI.",
    "errors.provider.blocked":
      "Penyedia AI menolak permintaan ini karena kebijakan kontennya. Ubah kalimatnya lalu coba lagi.",
    "errors.provider.contextTooLong":
      "Chat ini terlalu panjang untuk model ini. Mulai chat baru, atau ganti ke model dengan konteks yang lebih besar.",
    "errors.provider.model":
      "Model yang dipilih tidak tersedia. Pilih model lain.",
    "errors.provider.network":
      "Tidak dapat terhubung ke penyedia AI. Periksa koneksi lalu coba lagi.",
    "errors.provider.quota":
      "Kredit atau kuota akun penyedia AI sudah habis. Isi ulang akun, atau ganti ke model lain.",
    "errors.provider.rateLimit":
      "Penyedia AI sedang membatasi permintaan. Tunggu sebentar, lalu coba lagi.",
    "errors.provider.timeout":
      "Penyedia AI terlalu lama merespons. Coba lagi, atau ganti ke model lain.",
    "errors.provider.unavailable":
      "Penyedia AI sedang sibuk atau tidak tersedia. Coba lagi sebentar lagi, atau ganti ke model lain.",
  },
});
