import { defineMessages } from "../../define";

/** Generic, status and connection errors (`errors.`). */
export default defineMessages({
  en: {
    "errors.generic": "Something went wrong. Try again.",
    "errors.network":
      "We can't reach the server. Check your internet connection and try again.",
    "errors.notConfigured":
      "This feature isn't set up on the server yet. Ask an admin to set it up.",
    "errors.status.400":
      "Some details are missing or invalid. Check the form and try again.",
    "errors.status.401": "Your session has expired. Please sign in again.",
    "errors.status.403":
      "You don't have permission to do this. Ask an admin for access.",
    "errors.status.404":
      "We couldn't find what you're looking for. It may have been deleted.",
    "errors.status.409":
      "This was changed by someone else or conflicts with existing data. Refresh the page and try again.",
    "errors.status.413":
      "This is too large. Try a smaller file or less content.",
    "errors.status.415": "This file type or format isn't supported.",
    "errors.status.422":
      "We couldn't process this request. Check the details and try again.",
    "errors.status.429": "Too many attempts. Wait a moment and try again.",
    "errors.status.other": "We couldn't complete this request. Try again.",
    "errors.status.server":
      "The server ran into a problem. Try again in a moment.",
    "errors.status.unavailable":
      "The service is temporarily unavailable. Try again in a moment.",
    "errors.streamClosed":
      "The connection closed before the agent finished. Try again in a moment.",
    "errors.timeout": "This took too long to respond. Try again.",
    "errors.validation.field": 'Check the "{field}" field and try again.',
  },
  id: {
    "errors.generic": "Terjadi kesalahan. Coba lagi.",
    "errors.network":
      "Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.",
    "errors.notConfigured":
      "Fitur ini belum disiapkan di server. Minta admin untuk mengaturnya.",
    "errors.status.400":
      "Ada data yang kurang atau tidak valid. Periksa formulir lalu coba lagi.",
    "errors.status.401": "Sesi Anda telah berakhir. Silakan masuk kembali.",
    "errors.status.403":
      "Anda tidak memiliki izin untuk melakukan ini. Minta akses kepada admin.",
    "errors.status.404":
      "Data yang Anda cari tidak ditemukan. Mungkin sudah dihapus.",
    "errors.status.409":
      "Data ini telah diubah oleh orang lain atau bentrok dengan data yang ada. Muat ulang halaman lalu coba lagi.",
    "errors.status.413":
      "Ukurannya terlalu besar. Coba file yang lebih kecil atau konten yang lebih sedikit.",
    "errors.status.415": "Jenis file atau format ini tidak didukung.",
    "errors.status.422":
      "Permintaan ini tidak dapat diproses. Periksa detailnya lalu coba lagi.",
    "errors.status.429":
      "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.",
    "errors.status.other":
      "Permintaan ini tidak dapat diselesaikan. Coba lagi.",
    "errors.status.server":
      "Server sedang mengalami masalah. Coba lagi sebentar lagi.",
    "errors.status.unavailable":
      "Layanan sedang tidak tersedia. Coba lagi sebentar lagi.",
    "errors.streamClosed":
      "Koneksi terputus sebelum agen selesai. Coba lagi sebentar lagi.",
    "errors.timeout": "Respons terlalu lama. Coba lagi.",
    "errors.validation.field": 'Periksa kolom "{field}" lalu coba lagi.',
  },
});
