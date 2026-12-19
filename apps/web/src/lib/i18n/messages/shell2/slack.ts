import { defineMessages } from "../../define";

/** Slack and Teams settings cards (`shell2.slack.`, `shell2.teams.`). */
export default defineMessages({
  en: {
    "shell2.slack.addAnother": "Add another",
    "shell2.slack.allowedDescDefault":
      "Press Enter after each member ID. In Slack: open the profile, click ⋯, Copy member ID.",
    "shell2.slack.allowedDescWorkspace":
      "Only needed for guests and people from other organizations. Press Enter after each member ID.",
    "shell2.slack.allowedUsers": "Allowed users",
    "shell2.slack.appStep1After":
      ", choose From a manifest, pick your workspace, and paste the manifest.",
    "shell2.slack.appStep1Link": "Slack apps",
    "shell2.slack.appStep1Open": "Open",
    "shell2.slack.appStep1Title": "New app from manifest",
    "shell2.slack.appStep2Desc":
      "Install App → Install to Workspace, then copy the Bot User OAuth Token (xoxb-).",
    "shell2.slack.appStep3Desc":
      "Basic Information → App-Level Tokens → Generate with the connections:write scope (xapp-).",
    "shell2.slack.appToken": "App token",
    "shell2.slack.botToken": "Bot token",
    "shell2.slack.bridgeWorker": "Bridge worker",
    "shell2.slack.codeCopied": "Code copied.",
    "shell2.slack.copy": "Copy",
    "shell2.slack.copyFailed":
      "Copy failed. Select the text and copy it manually.",
    "shell2.slack.copyManifest": "Copy manifest",
    "shell2.slack.createApp": "Create the app",
    "shell2.slack.hideToken": "Hide token",
    "shell2.slack.invalidMemberIds":
      "{ids}: not a member ID. Member IDs start with U or W, like U01ABCDEF.",
    "shell2.slack.manifestCopied": "Manifest copied.",
    "shell2.slack.newCode": "New code",
    "shell2.slack.paired": "paired",
    "shell2.slack.pairingCode": "Pairing code",
    "shell2.slack.pairingCodeDescActive":
      "Links one Slack member. Steps below.",
    "shell2.slack.pairingCodeDescIdle":
      "Click New code to link a Slack member.",
    "shell2.slack.pairStep1Desc":
      "In the Slack sidebar, open Airin under Apps. Not listed? Search for Airin at the top of Slack and open the app.",
    "shell2.slack.pairStep1Title": "Open Airin in Slack",
    "shell2.slack.pairStep2After":
      "as a normal message. Do it in this DM only: a code posted in a channel or with an @mention is not accepted.",
    "shell2.slack.pairStep2Before": "Go to its",
    "shell2.slack.pairStep2Messages": "Messages",
    "shell2.slack.pairStep2Middle": "tab and send",
    "shell2.slack.pairStep2Title": "Send the code in the DM",
    "shell2.slack.pairStep3Desc":
      "Airin replies “Linked successfully” and the member appears under Allowed users. A code works once, so click New code for the next person.",
    "shell2.slack.pairStep3Title": "Wait for the reply",
    "shell2.slack.pasteMemberId": "Paste a member ID, press Enter",
    "shell2.slack.removeId": "Remove {id}",
    "shell2.slack.running": "Running",
    "shell2.slack.runningNotConnected": "Running, not connected to Slack",
    "shell2.slack.save": "Save",
    "shell2.slack.saved": "Saved.",
    "shell2.slack.savedMasked": "Saved ({masked})",
    "shell2.slack.savedRestart":
      "Saved. Restart the bridge worker so it uses the new tokens.",
    "shell2.slack.savedSendCode":
      "Saved. Send the pairing code to the bot in Slack.",
    "shell2.slack.showToken": "Show token",
    "shell2.slack.statusAwaitingLink": "Awaiting link",
    "shell2.slack.statusConnected": "Connected",
    "shell2.slack.statusDisconnected": "Disconnected",
    "shell2.slack.statusNotSetUp": "Not set up",
    "shell2.slack.statusPaired": "Paired",
    "shell2.slack.stopped": "Stopped",
    "shell2.slack.usageStep1Desc":
      "Open Airin under Apps and type. Every message goes to the agent, and the DM keeps one conversation until !new.",
    "shell2.slack.usageStep1Title": "Direct message",
    "shell2.slack.usageStep2After":
      ", then @mention it. It answers in a thread; keep replying in that thread without mentioning it again.",
    "shell2.slack.usageStep2Before": "Add the app to the channel once with",
    "shell2.slack.usageStep2Title": "In a channel",
    "shell2.slack.usageStep3Desc":
      "!new starts over, !clear clears history, !stop stops a reply, !help lists the rest.",
    "shell2.slack.usageStep3Title": "Commands",
    "shell2.slack.usageSummary": "How members use Airin in Slack",
    "shell2.slack.workspaceDesc": "Full members chat without a pairing code.",
    "shell2.slack.workspaceLabel": "Everyone in the workspace",
    "shell2.slack.wsStep1Desc":
      "Members need no code. They open Airin under Apps and send a message, or @mention Airin in a channel it was added to.",
    "shell2.slack.wsStep1Title": "What members do",
    "shell2.slack.wsStep2Desc":
      "Guests and people from other organizations in shared channels get no answer. Give them a pairing code or add their member ID below.",
    "shell2.slack.wsStep2Title": "Who still needs access",
    "shell2.teams.allowedUsers": "Allowed users",
    "shell2.teams.bridgeWorker": "Bridge worker",
    "shell2.teams.clientId": "Client ID",
    "shell2.teams.clientIdDesc": "The bot's Application (client) ID.",
    "shell2.teams.clientSecret": "Client secret",
    "shell2.teams.copied": "Copied",
    "shell2.teams.copy": "Copy",
    "shell2.teams.copyFailed":
      "Could not copy the code. Select it and copy it manually.",
    "shell2.teams.generateCode": "Generate code",
    "shell2.teams.generating": "Generating…",
    "shell2.teams.httpsRequired":
      "Teams can only reach this server over HTTPS. Set AIRIN_WEB_PUBLIC_URL to the server's public https address, then reload this page.",
    "shell2.teams.linkedCount": "{count} linked",
    "shell2.teams.listening":
      "Listening on this server. Teams reaches it only through the messaging endpoint above.",
    "shell2.teams.messagingEndpoint": "Messaging endpoint",
    "shell2.teams.newCode": "New code",
    "shell2.teams.pairing": "Pairing",
    "shell2.teams.pairingCode": "Pairing code",
    "shell2.teams.save": "Save",
    "shell2.teams.secretDesc":
      "A client secret for the bot's app registration.",
    "shell2.teams.secretSaved":
      "A secret is saved. Leave this blank to keep it.",
    "shell2.teams.stopped": "Stopped",
    "shell2.teams.tenantId": "Tenant ID",
    "shell2.teams.tenantIdDesc":
      "The Directory (tenant) ID of the Microsoft Entra tenant the bot belongs to.",
  },
  id: {
    "shell2.slack.addAnother": "Tambah lagi",
    "shell2.slack.allowedDescDefault":
      "Tekan Enter setelah setiap member ID. Di Slack: buka profil, klik ⋯, Copy member ID.",
    "shell2.slack.allowedDescWorkspace":
      "Hanya perlu untuk tamu dan orang dari organisasi lain. Tekan Enter setelah setiap member ID.",
    "shell2.slack.allowedUsers": "Pengguna yang diizinkan",
    "shell2.slack.appStep1After":
      ", pilih From a manifest, pilih workspace Anda, lalu tempel manifest.",
    "shell2.slack.appStep1Link": "Slack apps",
    "shell2.slack.appStep1Open": "Buka",
    "shell2.slack.appStep1Title": "Aplikasi baru dari manifest",
    "shell2.slack.appStep2Desc":
      "Install App → Install to Workspace, lalu salin Bot User OAuth Token (xoxb-).",
    "shell2.slack.appStep3Desc":
      "Basic Information → App-Level Tokens → Generate dengan scope connections:write (xapp-).",
    "shell2.slack.appToken": "App token",
    "shell2.slack.botToken": "Bot token",
    "shell2.slack.bridgeWorker": "Bridge worker",
    "shell2.slack.codeCopied": "Kode disalin.",
    "shell2.slack.copy": "Salin",
    "shell2.slack.copyFailed": "Gagal menyalin. Pilih teks lalu salin manual.",
    "shell2.slack.copyManifest": "Salin manifest",
    "shell2.slack.createApp": "Buat aplikasi",
    "shell2.slack.hideToken": "Sembunyikan token",
    "shell2.slack.invalidMemberIds":
      "{ids}: bukan member ID. Member ID diawali U atau W, seperti U01ABCDEF.",
    "shell2.slack.manifestCopied": "Manifest disalin.",
    "shell2.slack.newCode": "Kode baru",
    "shell2.slack.paired": "terhubung",
    "shell2.slack.pairingCode": "Kode pairing",
    "shell2.slack.pairingCodeDescActive":
      "Menautkan satu anggota Slack. Langkahnya di bawah.",
    "shell2.slack.pairingCodeDescIdle":
      "Klik Kode baru untuk menautkan anggota Slack.",
    "shell2.slack.pairStep1Desc":
      "Di sidebar Slack, buka Airin di bagian Apps. Tidak ada? Cari Airin di bagian atas Slack lalu buka aplikasinya.",
    "shell2.slack.pairStep1Title": "Buka Airin di Slack",
    "shell2.slack.pairStep2After":
      "sebagai pesan biasa. Lakukan hanya di DM ini: kode yang dikirim di channel atau dengan @mention tidak diterima.",
    "shell2.slack.pairStep2Before": "Buka tab",
    "shell2.slack.pairStep2Messages": "Messages",
    "shell2.slack.pairStep2Middle": "lalu kirim",
    "shell2.slack.pairStep2Title": "Kirim kode di DM",
    "shell2.slack.pairStep3Desc":
      "Airin membalas “Linked successfully” dan anggota muncul di Pengguna yang diizinkan. Kode hanya berlaku sekali, jadi klik Kode baru untuk orang berikutnya.",
    "shell2.slack.pairStep3Title": "Tunggu balasan",
    "shell2.slack.pasteMemberId": "Tempel member ID, tekan Enter",
    "shell2.slack.removeId": "Hapus {id}",
    "shell2.slack.running": "Berjalan",
    "shell2.slack.runningNotConnected": "Berjalan, tidak terhubung ke Slack",
    "shell2.slack.save": "Simpan",
    "shell2.slack.saved": "Tersimpan.",
    "shell2.slack.savedMasked": "Tersimpan ({masked})",
    "shell2.slack.savedRestart":
      "Tersimpan. Mulai ulang bridge worker agar memakai token baru.",
    "shell2.slack.savedSendCode":
      "Tersimpan. Kirim kode pairing ke bot di Slack.",
    "shell2.slack.showToken": "Tampilkan token",
    "shell2.slack.statusAwaitingLink": "Menunggu tautan",
    "shell2.slack.statusConnected": "Terhubung",
    "shell2.slack.statusDisconnected": "Terputus",
    "shell2.slack.statusNotSetUp": "Belum disiapkan",
    "shell2.slack.statusPaired": "Tertaut",
    "shell2.slack.stopped": "Berhenti",
    "shell2.slack.usageStep1Desc":
      "Buka Airin di bagian Apps lalu ketik. Setiap pesan dikirim ke agen, dan DM menyimpan satu percakapan sampai !new.",
    "shell2.slack.usageStep1Title": "Pesan langsung",
    "shell2.slack.usageStep2After":
      ", lalu @mention aplikasinya. Aplikasi menjawab di thread; terus balas di thread itu tanpa menyebutnya lagi.",
    "shell2.slack.usageStep2Before":
      "Tambahkan aplikasi ke channel sekali dengan",
    "shell2.slack.usageStep2Title": "Di channel",
    "shell2.slack.usageStep3Desc":
      "!new memulai ulang, !clear menghapus riwayat, !stop menghentikan balasan, !help menampilkan sisanya.",
    "shell2.slack.usageStep3Title": "Perintah",
    "shell2.slack.usageSummary": "Cara anggota memakai Airin di Slack",
    "shell2.slack.workspaceDesc": "Anggota penuh bisa chat tanpa kode pairing.",
    "shell2.slack.workspaceLabel": "Semua orang di workspace",
    "shell2.slack.wsStep1Desc":
      "Anggota tidak perlu kode. Mereka membuka Airin di bagian Apps lalu mengirim pesan, atau @mention Airin di channel tempat Airin ditambahkan.",
    "shell2.slack.wsStep1Title": "Yang dilakukan anggota",
    "shell2.slack.wsStep2Desc":
      "Tamu dan orang dari organisasi lain di channel bersama tidak mendapat jawaban. Beri mereka kode pairing atau tambahkan member ID mereka di bawah.",
    "shell2.slack.wsStep2Title": "Siapa yang masih perlu akses",
    "shell2.teams.allowedUsers": "Pengguna yang diizinkan",
    "shell2.teams.bridgeWorker": "Bridge worker",
    "shell2.teams.clientId": "Client ID",
    "shell2.teams.clientIdDesc": "Application (client) ID milik bot.",
    "shell2.teams.clientSecret": "Client secret",
    "shell2.teams.copied": "Disalin",
    "shell2.teams.copy": "Salin",
    "shell2.teams.copyFailed":
      "Tidak bisa menyalin kode. Pilih lalu salin manual.",
    "shell2.teams.generateCode": "Buat kode",
    "shell2.teams.generating": "Membuat…",
    "shell2.teams.httpsRequired":
      "Teams hanya bisa menjangkau server ini lewat HTTPS. Atur AIRIN_WEB_PUBLIC_URL ke alamat https publik server, lalu muat ulang halaman ini.",
    "shell2.teams.linkedCount": "{count} tertaut",
    "shell2.teams.listening":
      "Mendengarkan di server ini. Teams menjangkaunya hanya lewat messaging endpoint di atas.",
    "shell2.teams.messagingEndpoint": "Messaging endpoint",
    "shell2.teams.newCode": "Kode baru",
    "shell2.teams.pairing": "Pairing",
    "shell2.teams.pairingCode": "Kode pairing",
    "shell2.teams.save": "Simpan",
    "shell2.teams.secretDesc": "Client secret untuk app registration bot.",
    "shell2.teams.secretSaved":
      "Secret sudah tersimpan. Biarkan kosong untuk mempertahankannya.",
    "shell2.teams.stopped": "Berhenti",
    "shell2.teams.tenantId": "Tenant ID",
    "shell2.teams.tenantIdDesc":
      "Directory (tenant) ID dari tenant Microsoft Entra tempat bot berada.",
  },
});
