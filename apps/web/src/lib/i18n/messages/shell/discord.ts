import { defineMessages } from "../../define";

/** Discord settings, pairing guide, and shared channel integration rows. */
export default defineMessages({
  en: {
    "shell.discord.allowedSaved": "Allowed users saved.",
    "shell.discord.awaitingLink": "Awaiting link",
    "shell.discord.connectDiscord": "Connect Discord",
    "shell.discord.copyManually": "Copy the code manually.",
    "shell.discord.newCodeReady":
      "New code ready — send it to your bot in Discord.",
    "shell.discord.noManualUsers": "No manual users",
    "shell.discord.offline": "Offline",
    "shell.discord.saved": "Saved.",
    "shell.discord.savedGetCode":
      "Saved. Get a pairing code if you still need to link.",
    "shell.discord.savedSendCode": "Saved. Send the pairing code to your bot.",
    "shell.discord.setupProgress": "Discord setup progress",
    "shell.discord.stepAddBot": "Add bot",
    "shell.discord.stepLinkAccount": "Link account",
    "shell.discord.userOne": "1 user",
    "shell.discord.userOther": "{count} users",
    "shell.discordGuide.addToServer": "and add the bot to a server. See the",
    "shell.discordGuide.click": "Click",
    "shell.discordGuide.clickAfter":
      "above, pick a server, and approve the permissions.",
    "shell.discordGuide.createInvite": "Create an invite link in the",
    "shell.discordGuide.dmFirstBody":
      "Server channels only work after you have linked your account in a private DM.",
    "shell.discordGuide.dmFirstTitle": "Finish DM pairing first",
    "shell.discordGuide.intentBody":
      "Turn it on under Bot → Privileged Gateway Intents in the Developer Portal.",
    "shell.discordGuide.intentTitle": "Enable Message Content Intent",
    "shell.discordGuide.inviteBot": "Invite bot to server",
    "shell.discordGuide.inviteTitle": "Invite the bot",
    "shell.discordGuide.linkInDiscord": "Link in Discord",
    "shell.discordGuide.openDmAfter": ".",
    "shell.discordGuide.openDmBody":
      "In that server, right-click the bot in the member list and choose",
    "shell.discordGuide.openDmTitle": "Open a DM",
    "shell.discordGuide.reinviteBody":
      "Discord only applies intent changes after you add the bot again with a fresh invite link.",
    "shell.discordGuide.reinviteTitle": "Re-invite the bot",
    "shell.discordGuide.sendCodeBody":
      "Paste the pairing code from above into that DM and send it.",
    "shell.discordGuide.sendCodeTitle": "Send the code",
    "shell.discordGuide.setupGuide": "setup guide",
    "shell.discordGuide.setupGuideAfter": ".",
    "shell.discordGuide.triggerBody":
      "In a server channel, @mention the bot, reply to one of its messages, or use a slash command.",
    "shell.discordGuide.triggerTitle": "Trigger in channels",
    "shell.discordGuide.usingInServer": "Using the bot in a server?",
    "shell.discordPairing.copyCode": "Copy code",
    "shell.discordPairing.descFinish":
      "Send this code to your bot in Discord to finish linking. It expires in 10 minutes.",
    "shell.discordPairing.descGenerate":
      "Generate a code, then message it to your bot once.",
    "shell.discordPairing.descLinkAnother":
      "Send this code to your bot in Discord to link another account. It expires in 10 minutes.",
    "shell.discordPairing.descLinked":
      "Discord is linked. Generate a new code to link another account.",
    "shell.discordPairing.generateCode": "Generate pairing code",
    "shell.discordPairing.getLinkingCode": "Get linking code",
    "shell.discordPairing.inviteToServer": "Invite the bot to your server",
    "shell.discordPairing.linkWithCode": "Link with a code",
    "shell.discordPairing.needHelp": "Need help?",
    "shell.discordPairing.newCode": "New code",
    "shell.discordPairing.sendPrivate":
      "Send this code to your bot in a private Discord message.",
    "shell.discordToken.botToken": "Bot token",
    "shell.discordToken.chooseApp": "Choose your application, or click",
    "shell.discordToken.chooseAppAfter": ".",
    "shell.discordToken.howTo": "How to get your bot token",
    "shell.discordToken.openPortal": "Open Discord Developer Portal ↗",
    "shell.discordToken.openPortalAfter": ".",
    "shell.discordToken.openReset": "Open",
    "shell.discordToken.openResetAfter": ", then copy the token.",
    "shell.discordToken.pasteToken": "Paste token",
    "shell.discordToken.resetWarning":
      "Resetting a token replaces the old one. Update any other apps using this bot.",
    "shell.discordToken.returnPaste": "Return here and paste it below.",
    "shell.discordUsers.description":
      "Add Discord user snowflake IDs that may use the bot without pairing.",
    "shell.discordUsers.empty": "No manual users yet.",
    "shell.discordUsers.invalidId": "Invalid user ID.",
    "shell.discordUsers.invalidIds":
      "Discord user IDs must be 17–20 digit snowflakes.",
    "shell.discordUsers.placeholder": "User ID or comma-separated IDs",
    "shell.discordUsers.title": "Allowed Discord users",
    "shell.integration.complete": "Complete",
    "shell.integration.connectingLabel": "Connecting",
    "shell.integration.connection": "Connection",
    "shell.integration.havingTrouble": "Having trouble?",
    "shell.integration.hide": "Hide",
    "shell.integration.show": "Show",
    "shell.integration.startConnection": "Start connection",
    "shell.integration.startHint":
      "Start the connection so your agent can receive messages.",
    "shell.integration.starting": "Starting…",
    "shell.integration.whoCanMessage": "Who can message this agent?",
  },
  id: {
    "shell.discord.allowedSaved": "Pengguna yang diizinkan tersimpan.",
    "shell.discord.awaitingLink": "Menunggu ditautkan",
    "shell.discord.connectDiscord": "Hubungkan Discord",
    "shell.discord.copyManually": "Salin kode secara manual.",
    "shell.discord.newCodeReady":
      "Kode baru siap — kirim ke bot Anda di Discord.",
    "shell.discord.noManualUsers": "Tidak ada pengguna manual",
    "shell.discord.offline": "Offline",
    "shell.discord.saved": "Tersimpan.",
    "shell.discord.savedGetCode":
      "Tersimpan. Ambil kode pairing jika Anda masih perlu menautkan.",
    "shell.discord.savedSendCode": "Tersimpan. Kirim kode pairing ke bot Anda.",
    "shell.discord.setupProgress": "Progres penyiapan Discord",
    "shell.discord.stepAddBot": "Tambah bot",
    "shell.discord.stepLinkAccount": "Tautkan akun",
    "shell.discord.userOne": "1 pengguna",
    "shell.discord.userOther": "{count} pengguna",
    "shell.discordGuide.addToServer": "lalu tambahkan bot ke server. Lihat",
    "shell.discordGuide.click": "Klik",
    "shell.discordGuide.clickAfter":
      "di atas, pilih server, lalu setujui izinnya.",
    "shell.discordGuide.createInvite": "Buat link undangan di",
    "shell.discordGuide.dmFirstBody":
      "Channel server baru berfungsi setelah Anda menautkan akun di DM pribadi.",
    "shell.discordGuide.dmFirstTitle": "Selesaikan pairing DM dulu",
    "shell.discordGuide.intentBody":
      "Nyalakan di Bot → Privileged Gateway Intents pada Developer Portal.",
    "shell.discordGuide.intentTitle": "Aktifkan Message Content Intent",
    "shell.discordGuide.inviteBot": "Undang bot ke server",
    "shell.discordGuide.inviteTitle": "Undang bot",
    "shell.discordGuide.linkInDiscord": "Tautkan di Discord",
    "shell.discordGuide.openDmAfter": ".",
    "shell.discordGuide.openDmBody":
      "Di server itu, klik kanan bot di daftar anggota lalu pilih",
    "shell.discordGuide.openDmTitle": "Buka DM",
    "shell.discordGuide.reinviteBody":
      "Discord baru menerapkan perubahan intent setelah Anda menambahkan bot lagi dengan link undangan baru.",
    "shell.discordGuide.reinviteTitle": "Undang ulang bot",
    "shell.discordGuide.sendCodeBody":
      "Tempel kode pairing dari atas ke DM itu lalu kirim.",
    "shell.discordGuide.sendCodeTitle": "Kirim kodenya",
    "shell.discordGuide.setupGuide": "panduan penyiapan",
    "shell.discordGuide.setupGuideAfter": ".",
    "shell.discordGuide.triggerBody":
      "Di channel server, @mention bot, balas salah satu pesannya, atau gunakan slash command.",
    "shell.discordGuide.triggerTitle": "Memicu di channel",
    "shell.discordGuide.usingInServer": "Memakai bot di server?",
    "shell.discordPairing.copyCode": "Salin kode",
    "shell.discordPairing.descFinish":
      "Kirim kode ini ke bot Anda di Discord untuk menyelesaikan penautan. Kode berlaku 10 menit.",
    "shell.discordPairing.descGenerate":
      "Buat kode, lalu kirim sekali ke bot Anda.",
    "shell.discordPairing.descLinkAnother":
      "Kirim kode ini ke bot Anda di Discord untuk menautkan akun lain. Kode berlaku 10 menit.",
    "shell.discordPairing.descLinked":
      "Discord sudah tertaut. Buat kode baru untuk menautkan akun lain.",
    "shell.discordPairing.generateCode": "Buat kode pairing",
    "shell.discordPairing.getLinkingCode": "Ambil kode penautan",
    "shell.discordPairing.inviteToServer": "Undang bot ke server Anda",
    "shell.discordPairing.linkWithCode": "Tautkan dengan kode",
    "shell.discordPairing.needHelp": "Butuh bantuan?",
    "shell.discordPairing.newCode": "Kode baru",
    "shell.discordPairing.sendPrivate":
      "Kirim kode ini ke bot Anda lewat pesan pribadi Discord.",
    "shell.discordToken.botToken": "Token bot",
    "shell.discordToken.chooseApp": "Pilih aplikasi Anda, atau klik",
    "shell.discordToken.chooseAppAfter": ".",
    "shell.discordToken.howTo": "Cara mendapatkan token bot",
    "shell.discordToken.openPortal": "Buka Discord Developer Portal ↗",
    "shell.discordToken.openPortalAfter": ".",
    "shell.discordToken.openReset": "Buka",
    "shell.discordToken.openResetAfter": ", lalu salin tokennya.",
    "shell.discordToken.pasteToken": "Tempel token",
    "shell.discordToken.resetWarning":
      "Reset token menggantikan token lama. Perbarui aplikasi lain yang memakai bot ini.",
    "shell.discordToken.returnPaste": "Kembali ke sini dan tempel di bawah.",
    "shell.discordUsers.description":
      "Tambahkan snowflake ID pengguna Discord yang boleh memakai bot tanpa pairing.",
    "shell.discordUsers.empty": "Belum ada pengguna manual.",
    "shell.discordUsers.invalidId": "ID pengguna tidak valid.",
    "shell.discordUsers.invalidIds":
      "ID pengguna Discord harus berupa snowflake 17–20 digit.",
    "shell.discordUsers.placeholder":
      "ID pengguna atau beberapa ID dipisah koma",
    "shell.discordUsers.title": "Pengguna Discord yang diizinkan",
    "shell.integration.complete": "Selesai",
    "shell.integration.connectingLabel": "Menghubungkan",
    "shell.integration.connection": "Koneksi",
    "shell.integration.havingTrouble": "Ada kendala?",
    "shell.integration.hide": "Sembunyikan",
    "shell.integration.show": "Tampilkan",
    "shell.integration.startConnection": "Mulai koneksi",
    "shell.integration.startHint":
      "Mulai koneksi agar agen Anda bisa menerima pesan.",
    "shell.integration.starting": "Memulai…",
    "shell.integration.whoCanMessage":
      "Siapa yang bisa mengirim pesan ke agen ini?",
  },
});
