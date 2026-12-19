import { defineMessages } from "../../define";

/** Provider, integration, channel and server setup errors (`errors.setup.`). */
export default defineMessages({
  en: {
    "errors.setup.agentConnected": "This agent already has a connection.",
    "errors.setup.airinChannel":
      "Airin can't be connected to a channel. Choose another agent.",
    "errors.setup.backupDecrypt":
      "This backup can't be decrypted with this server's secrets key.",
    "errors.setup.backupSecrets":
      "Saved keys in this backup can't be decrypted here. Enter the provider keys again after restoring, or remove saved keys from the backup.",
    "errors.setup.backupTooLarge":
      "This data is too large for a restorable backup. Use a filesystem or volume backup instead.",
    "errors.setup.baseUrl":
      "Enter a valid base URL that starts with http:// or https://.",
    "errors.setup.botToken":
      "The bot token was rejected. Check the token and try again.",
    "errors.setup.botTokenRequired": "Enter the bot token.",
    "errors.setup.chooseAgent": "Choose an agent in this organization.",
    "errors.setup.composioCustomAuth":
      "Composio has no ready-made sign-in for {name}. An org admin must add a custom auth config for it in Composio.",
    "errors.setup.composioFailed":
      "Composio couldn't finish this. Ask an org admin to check the Composio setup.",
    "errors.setup.configureFirst":
      "Finish setting up this connection before starting it.",
    "errors.setup.connectSheets": "Connect Google Sheets in Composio first.",
    "errors.setup.designAgent": "Create an agent before using Design.",
    "errors.setup.disconnectFirst":
      "Disconnect this agent's channels before moving it.",
    "errors.setup.dsn": "Enter a valid error tracking DSN first.",
    "errors.setup.email": "Finish the email settings before sending a test.",
    "errors.setup.higgsfield":
      "Connect and sign in to Higgsfield in Settings → MCP first.",
    "errors.setup.imageGeneration":
      "Image generation isn't set up. Choose an OpenAI image model in Settings → AI Providers.",
    "errors.setup.imageParsing":
      "Choose an image reading model that supports images in Settings → AI Providers.",
    "errors.setup.installCancelled": "The install was cancelled.",
    "errors.setup.installTimeout":
      "The install took too long. Check the server's internet connection and try again.",
    "errors.setup.keyRejected":
      "{name} rejected this API key. Check the key and try again.",
    "errors.setup.library":
      "Airin Library isn't connected. Add the Airin Library connector first.",
    "errors.setup.mcpConnect":
      "Couldn't connect to the MCP server “{name}”. Check its address and settings.",
    "errors.setup.mcpDisabled": "The MCP server “{name}” is turned off.",
    "errors.setup.mcpExists": "An MCP server named “{name}” already exists.",
    "errors.setup.mcpName": "Enter a name for the MCP server.",
    "errors.setup.mcpNotAssigned":
      "This MCP server isn't assigned to this agent.",
    "errors.setup.mcpNotFound": "This MCP server doesn't exist anymore.",
    "errors.setup.mcpPreinstalled":
      "The built-in MCP server “{name}” can't be deleted.",
    "errors.setup.mcpPrivate":
      "The MCP server address must be public. Private and local addresses aren't allowed.",
    "errors.setup.mcpRegistry":
      "The MCP registry is unavailable. Enter the configuration manually instead.",
    "errors.setup.mcpSignIn":
      "The MCP server “{name}” needs you to sign in. Connect it on the MCP page.",
    "errors.setup.mcpUrl":
      "Enter a valid MCP server address that starts with http:// or https://.",
    "errors.setup.modelDiscovery":
      "This provider can't list its models. Add the models by hand.",
    "errors.setup.modelRequired": "Add at least one model.",
    "errors.setup.noArchive": "There is no saved copy of version {version}.",
    "errors.setup.notNewer": "{version} isn't newer than {current}.",
    "errors.setup.providerType": "Choose a provider type.",
    "errors.setup.recipient": "Enter a recipient email address.",
    "errors.setup.restoreBusy":
      "Wait for running requests to finish before restoring data.",
    "errors.setup.restoreReload":
      "Data was restored. Reload the page or restart the server to finish.",
    "errors.setup.secret": "Enter a valid secret value.",
    "errors.setup.signIn": "Sign in with {name} first.",
    "errors.setup.teams":
      "The Microsoft Teams connection isn't available right now. Check it in Channels, then try again.",
    "errors.setup.telegramConnect":
      "Telegram couldn't connect. Try again or start a new pairing.",
    "errors.setup.telegramPairing":
      "This Telegram pairing has expired. Start a new pairing.",
    "errors.setup.toolkitDisabled":
      "An org admin must turn on this toolkit before you can connect it.",
    "errors.setup.transcription":
      "Voice transcription needs an OpenAI Whisper model from OpenAI, OpenRouter or an OpenAI-compatible provider. Set it up in Settings → AI Providers.",
    "errors.setup.updateCheck":
      "We couldn't check for the latest Airin version. Try again later.",
    "errors.setup.updateDisabled": "Update checks are turned off.",
    "errors.setup.updaterDown": "The updater isn't running on this server.",
    "errors.setup.webSearch": "Choose a web search provider.",
    "errors.setup.whatsappStop":
      "The WhatsApp connection didn't stop in time. Try again.",
    "errors.setup.workerBusy":
      "Stop the manually started connection first, then try again.",
    "errors.setup.workerNotFound": "This connection doesn't exist anymore.",
  },
  id: {
    "errors.setup.agentConnected": "Agen ini sudah memiliki koneksi.",
    "errors.setup.airinChannel":
      "Airin tidak dapat dihubungkan ke channel. Pilih agen lain.",
    "errors.setup.backupDecrypt":
      "Backup ini tidak dapat didekripsi dengan kunci rahasia server ini.",
    "errors.setup.backupSecrets":
      "Key tersimpan di backup ini tidak dapat didekripsi di sini. Masukkan ulang key penyedia setelah pemulihan, atau hapus key tersimpan dari backup.",
    "errors.setup.backupTooLarge":
      "Data ini terlalu besar untuk backup yang bisa dipulihkan. Gunakan backup filesystem atau volume.",
    "errors.setup.baseUrl":
      "Masukkan base URL yang valid, diawali http:// atau https://.",
    "errors.setup.botToken": "Token bot ditolak. Periksa token lalu coba lagi.",
    "errors.setup.botTokenRequired": "Masukkan token bot.",
    "errors.setup.chooseAgent": "Pilih agen di organisasi ini.",
    "errors.setup.composioCustomAuth":
      "Composio tidak memiliki login siap pakai untuk {name}. Admin organisasi harus menambahkan custom auth config untuknya di Composio.",
    "errors.setup.composioFailed":
      "Composio tidak dapat menyelesaikan ini. Minta admin organisasi memeriksa pengaturan Composio.",
    "errors.setup.configureFirst":
      "Selesaikan pengaturan koneksi ini sebelum menjalankannya.",
    "errors.setup.connectSheets":
      "Hubungkan Google Sheets di Composio terlebih dahulu.",
    "errors.setup.designAgent": "Buat agen sebelum menggunakan Design.",
    "errors.setup.disconnectFirst":
      "Putuskan channel agen ini sebelum memindahkannya.",
    "errors.setup.dsn":
      "Masukkan DSN pelacakan error yang valid terlebih dahulu.",
    "errors.setup.email": "Lengkapi pengaturan email sebelum mengirim tes.",
    "errors.setup.higgsfield":
      "Hubungkan dan masuk ke Higgsfield di Pengaturan → MCP terlebih dahulu.",
    "errors.setup.imageGeneration":
      "Pembuatan gambar belum disiapkan. Pilih model gambar OpenAI di Pengaturan → Penyedia AI.",
    "errors.setup.imageParsing":
      "Pilih model pembaca gambar yang mendukung gambar di Pengaturan → Penyedia AI.",
    "errors.setup.installCancelled": "Pemasangan dibatalkan.",
    "errors.setup.installTimeout":
      "Pemasangan terlalu lama. Periksa koneksi internet server lalu coba lagi.",
    "errors.setup.keyRejected":
      "{name} menolak API key ini. Periksa key lalu coba lagi.",
    "errors.setup.library":
      "Airin Library belum terhubung. Tambahkan konektor Airin Library terlebih dahulu.",
    "errors.setup.mcpConnect":
      "Tidak dapat terhubung ke server MCP “{name}”. Periksa alamat dan pengaturannya.",
    "errors.setup.mcpDisabled": "Server MCP “{name}” sedang dinonaktifkan.",
    "errors.setup.mcpExists": "Server MCP bernama “{name}” sudah ada.",
    "errors.setup.mcpName": "Masukkan nama server MCP.",
    "errors.setup.mcpNotAssigned":
      "Server MCP ini tidak ditetapkan ke agen ini.",
    "errors.setup.mcpNotFound": "Server MCP ini sudah tidak ada.",
    "errors.setup.mcpPreinstalled":
      "Server MCP bawaan “{name}” tidak dapat dihapus.",
    "errors.setup.mcpPrivate":
      "Alamat server MCP harus publik. Alamat privat dan lokal tidak diizinkan.",
    "errors.setup.mcpRegistry":
      "Registri MCP tidak tersedia. Masukkan konfigurasinya secara manual.",
    "errors.setup.mcpSignIn":
      "Server MCP “{name}” meminta Anda masuk. Hubungkan di halaman MCP.",
    "errors.setup.mcpUrl":
      "Masukkan alamat server MCP yang valid, diawali http:// atau https://.",
    "errors.setup.modelDiscovery":
      "Penyedia ini tidak dapat menampilkan daftar modelnya. Tambahkan model secara manual.",
    "errors.setup.modelRequired": "Tambahkan minimal satu model.",
    "errors.setup.noArchive":
      "Tidak ada salinan tersimpan untuk versi {version}.",
    "errors.setup.notNewer": "{version} tidak lebih baru dari {current}.",
    "errors.setup.providerType": "Pilih jenis penyedia.",
    "errors.setup.recipient": "Masukkan alamat email penerima.",
    "errors.setup.restoreBusy":
      "Tunggu permintaan yang sedang berjalan selesai sebelum memulihkan data.",
    "errors.setup.restoreReload":
      "Data sudah dipulihkan. Muat ulang halaman atau mulai ulang server untuk menyelesaikannya.",
    "errors.setup.secret": "Masukkan nilai rahasia yang valid.",
    "errors.setup.signIn": "Masuk dengan {name} terlebih dahulu.",
    "errors.setup.teams":
      "Koneksi Microsoft Teams sedang tidak tersedia. Periksa di Channels, lalu coba lagi.",
    "errors.setup.telegramConnect":
      "Telegram gagal terhubung. Coba lagi atau mulai pairing baru.",
    "errors.setup.telegramPairing":
      "Pairing Telegram ini sudah kedaluwarsa. Mulai pairing baru.",
    "errors.setup.toolkitDisabled":
      "Admin organisasi harus mengaktifkan toolkit ini sebelum Anda dapat menghubungkannya.",
    "errors.setup.transcription":
      "Transkripsi suara membutuhkan model OpenAI Whisper dari OpenAI, OpenRouter, atau penyedia yang kompatibel dengan OpenAI. Atur di Pengaturan → Penyedia AI.",
    "errors.setup.updateCheck":
      "Tidak dapat memeriksa versi Airin terbaru. Coba lagi nanti.",
    "errors.setup.updateDisabled": "Pemeriksaan pembaruan dinonaktifkan.",
    "errors.setup.updaterDown":
      "Layanan pembaruan tidak berjalan di server ini.",
    "errors.setup.webSearch": "Pilih penyedia pencarian web.",
    "errors.setup.whatsappStop":
      "Koneksi WhatsApp tidak berhenti tepat waktu. Coba lagi.",
    "errors.setup.workerBusy":
      "Hentikan koneksi yang dijalankan manual terlebih dahulu, lalu coba lagi.",
    "errors.setup.workerNotFound": "Koneksi ini sudah tidak ada.",
  },
});
