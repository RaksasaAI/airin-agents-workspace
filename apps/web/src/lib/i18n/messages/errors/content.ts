import { defineMessages } from "../../define";

/** Agent, skill, tool, memory, Company Vault and meeting errors (`errors.content.`). */
export default defineMessages({
  en: {
    "errors.content.acpCommand": "Enter the ACP agent command.",
    "errors.content.agentIdFormat":
      "The agent ID must start with a letter or number and use only letters, numbers, underscores and hyphens (up to 64 characters).",
    "errors.content.agentIdTaken": "The agent ID “{id}” is already taken.",
    "errors.content.agentName": "Enter a name for this agent.",
    "errors.content.airinUnavailable":
      "Airin isn't available in this organization.",
    "errors.content.bashOff": "Shell commands are turned off on this server.",
    "errors.content.builtInLocked":
      "Built-in items can't be changed or deleted.",
    "errors.content.catalogRemoved":
      "This model list was removed. Reload the page.",
    "errors.content.channelBash":
      "Shell commands aren't available in chats from WhatsApp, Telegram, Discord, Slack or Teams on this server.",
    "errors.content.chooseOrg": "Choose another organization.",
    "errors.content.copyBlocked":
      "This agent can't be copied, exported or imported here.",
    "errors.content.curatorDays":
      "Enter whole days for the skill cleanup. The stale period must come before archiving, up to 3650 days.",
    "errors.content.defaultAgent":
      "The default agent can only be deleted when the organization has at least 3 agents.",
    "errors.content.frontmatter":
      "The name in SKILL.md (“{name}”) must match the skill name “{skill}”.",
    "errors.content.groupMemoryFull":
      "The group memory is full. Replace or remove an entry first.",
    "errors.content.hostCodeOff":
      "Custom code is turned off on this server. Ask the operator to install it as a server-wide tool or skill.",
    "errors.content.meetBrowser":
      "Remove the connected browser before adding another.",
    "errors.content.meetBusy":
      "Wait for Google Meet recordings and transcripts to finish first.",
    "errors.content.meetDisabled": "Google Meet is turned off.",
    "errors.content.meetDuration":
      "The meeting length must be between 1 and 120 minutes.",
    "errors.content.meetExtension": "Update the Airin Meet extension to v0.3.",
    "errors.content.meetFile": "Choose a Markdown or audio file with content.",
    "errors.content.meetingActive":
      "A meeting is already being recorded in this organization.",
    "errors.content.meetingNotFound": "This meeting doesn't exist anymore.",
    "errors.content.meetLink":
      "Enter a Google Meet link, such as https://meet.google.com/abc-defg-hij.",
    "errors.content.meetStop":
      "Stop the transcription before deleting this meeting.",
    "errors.content.memoryBullet":
      "Each memory entry can be up to {count} characters.",
    "errors.content.memoryBulletEmpty": "Memory entries can't be empty.",
    "errors.content.memoryNoRevision": "There's no earlier version to restore.",
    "errors.content.memoryTooLarge":
      "The organization memory is too large. Remove some entries first.",
    "errors.content.moveBusy":
      "Wait for this agent's chats to finish before moving it.",
    "errors.content.noAgents":
      "This organization has no agents yet. Create an agent in the dashboard first.",
    "errors.content.noChanges": "There are no changes to save.",
    "errors.content.noSpeech": "No speech was found in this recording.",
    "errors.content.notAssigned": "This isn't assigned to this agent.",
    "errors.content.pairCode": "This code is wrong or has expired.",
    "errors.content.publishBlocked":
      "This agent uses team-only settings, tools, skills or knowledge, so it can't be shared yet.",
    "errors.content.quotaLimit":
      "Enter a monthly turn limit from 0 to 1,000,000.",
    "errors.content.quotaWarning": "Enter a warning percentage from 1 to 99.",
    "errors.content.recordingDownload":
      "The recording couldn't be downloaded. Try again.",
    "errors.content.recordingNotFound":
      "This recording wasn't found in your connected accounts.",
    "errors.content.recordingTooLarge":
      "This recording is too large. Recordings can be up to two hours.",
    "errors.content.sharedTeam": "Shared agents need a team.",
    "errors.content.skillChanged":
      "The skill code changed after the review was requested. Review it again.",
    "errors.content.skillDescription": "Enter a description for this skill.",
    "errors.content.skillExists":
      "A different skill named “{name}” already exists.",
    "errors.content.skillName": "Enter a name for this skill.",
    "errors.content.skillSource":
      "Enter a public GitHub URL or an npx skills add command with one skill, or upload a ZIP file.",
    "errors.content.skillSync":
      "The skill was saved but couldn't be loaded. Refresh and try again.",
    "errors.content.skillsShDown":
      "skills.sh is unavailable. Install from a GitHub URL instead.",
    "errors.content.sourceCount":
      "Attach up to {count} source files and links in total.",
    "errors.content.sourceTooLarge":
      "Each source file must be 1.5 MB or smaller.",
    "errors.content.sourceUpload":
      "The source file couldn't be uploaded. Try again.",
    "errors.content.sourceUrl": "Source links must start with https://.",
    "errors.content.teamName": "Enter a valid team name.",
    "errors.content.teamSetup": "The team couldn't be set up. Try again.",
    "errors.content.teamUnavailable": "This team isn't available.",
    "errors.content.toolDescription": "Enter a description for this tool.",
    "errors.content.toolExists": "A tool named “{name}” already exists.",
    "errors.content.toolKey":
      "This tool needs an API key. Set up the tool before using it.",
    "errors.content.toolKeyUnsupported":
      "Only custom JavaScript or Python tools use an API key.",
    "errors.content.toolName": "Enter a name for this tool.",
    "errors.content.toolSetupApproval":
      "Approve this tool's setup before using it.",
    "errors.content.toolSetupExpired":
      "This tool setup has expired. Start it again.",
    "errors.content.toolValue": "Enter a valid value for {name}.",
    "errors.content.vaultExists":
      "A Company Vault note with this name already exists.",
    "errors.content.vaultFull":
      "Company Vault is full ({count} notes). Archive or delete notes first.",
    "errors.content.vaultTitle": "Enter a title for this note.",
  },
  id: {
    "errors.content.acpCommand": "Masukkan perintah agen ACP.",
    "errors.content.agentIdFormat":
      "ID agen harus diawali huruf atau angka dan hanya berisi huruf, angka, garis bawah, dan tanda hubung (maksimal 64 karakter).",
    "errors.content.agentIdTaken": "ID agen “{id}” sudah dipakai.",
    "errors.content.agentName": "Masukkan nama agen ini.",
    "errors.content.airinUnavailable":
      "Airin tidak tersedia di organisasi ini.",
    "errors.content.bashOff": "Perintah shell dinonaktifkan di server ini.",
    "errors.content.builtInLocked":
      "Item bawaan tidak dapat diubah atau dihapus.",
    "errors.content.catalogRemoved":
      "Daftar model ini sudah dihapus. Muat ulang halaman.",
    "errors.content.channelBash":
      "Perintah shell tidak tersedia di chat dari WhatsApp, Telegram, Discord, Slack, atau Teams di server ini.",
    "errors.content.chooseOrg": "Pilih organisasi lain.",
    "errors.content.copyBlocked":
      "Agen ini tidak dapat disalin, diekspor, atau diimpor di sini.",
    "errors.content.curatorDays":
      "Masukkan jumlah hari bulat untuk pembersihan skill. Masa tidak aktif harus sebelum pengarsipan, maksimal 3650 hari.",
    "errors.content.defaultAgent":
      "Agen default hanya dapat dihapus jika organisasi memiliki minimal 3 agen.",
    "errors.content.frontmatter":
      "Nama di SKILL.md (“{name}”) harus sama dengan nama skill “{skill}”.",
    "errors.content.groupMemoryFull":
      "Memory grup sudah penuh. Ganti atau hapus salah satu entri terlebih dahulu.",
    "errors.content.hostCodeOff":
      "Kode kustom dinonaktifkan di server ini. Minta operator memasangnya sebagai tool atau skill untuk seluruh server.",
    "errors.content.meetBrowser":
      "Hapus browser yang terhubung sebelum menambahkan yang lain.",
    "errors.content.meetBusy":
      "Tunggu rekaman dan transkrip Google Meet selesai terlebih dahulu.",
    "errors.content.meetDisabled": "Google Meet dinonaktifkan.",
    "errors.content.meetDuration": "Durasi rapat harus antara 1 dan 120 menit.",
    "errors.content.meetExtension": "Perbarui ekstensi Airin Meet ke v0.3.",
    "errors.content.meetFile": "Pilih file Markdown atau audio yang berisi.",
    "errors.content.meetingActive":
      "Sudah ada rapat yang sedang direkam di organisasi ini.",
    "errors.content.meetingNotFound": "Rapat ini sudah tidak ada.",
    "errors.content.meetLink":
      "Masukkan link Google Meet, misalnya https://meet.google.com/abc-defg-hij.",
    "errors.content.meetStop":
      "Hentikan transkripsi sebelum menghapus rapat ini.",
    "errors.content.memoryBullet":
      "Setiap entri memory maksimal {count} karakter.",
    "errors.content.memoryBulletEmpty": "Entri memory tidak boleh kosong.",
    "errors.content.memoryNoRevision":
      "Tidak ada versi sebelumnya untuk dipulihkan.",
    "errors.content.memoryTooLarge":
      "Memory organisasi terlalu besar. Hapus beberapa entri terlebih dahulu.",
    "errors.content.moveBusy":
      "Tunggu chat agen ini selesai sebelum memindahkannya.",
    "errors.content.noAgents":
      "Organisasi ini belum memiliki agen. Buat agen di dashboard terlebih dahulu.",
    "errors.content.noChanges": "Tidak ada perubahan untuk disimpan.",
    "errors.content.noSpeech": "Tidak ada suara percakapan di rekaman ini.",
    "errors.content.notAssigned": "Item ini tidak ditetapkan ke agen ini.",
    "errors.content.pairCode": "Kode ini salah atau sudah kedaluwarsa.",
    "errors.content.publishBlocked":
      "Agen ini memakai pengaturan, tool, skill, atau pengetahuan khusus tim, jadi belum bisa dibagikan.",
    "errors.content.quotaLimit":
      "Masukkan batas giliran bulanan dari 0 sampai 1.000.000.",
    "errors.content.quotaWarning":
      "Masukkan persentase peringatan dari 1 sampai 99.",
    "errors.content.recordingDownload":
      "Rekaman tidak dapat diunduh. Coba lagi.",
    "errors.content.recordingNotFound":
      "Rekaman ini tidak ditemukan di akun yang terhubung.",
    "errors.content.recordingTooLarge":
      "Rekaman ini terlalu besar. Durasi rekaman maksimal dua jam.",
    "errors.content.sharedTeam": "Agen bersama membutuhkan tim.",
    "errors.content.skillChanged":
      "Kode skill berubah setelah review diminta. Review ulang.",
    "errors.content.skillDescription": "Masukkan deskripsi skill ini.",
    "errors.content.skillExists": "Skill lain bernama “{name}” sudah ada.",
    "errors.content.skillName": "Masukkan nama skill ini.",
    "errors.content.skillSource":
      "Masukkan URL GitHub publik atau perintah npx skills add dengan satu skill, atau unggah file ZIP.",
    "errors.content.skillSync":
      "Skill sudah disimpan tetapi tidak dapat dimuat. Muat ulang lalu coba lagi.",
    "errors.content.skillsShDown":
      "skills.sh tidak tersedia. Pasang dari URL GitHub saja.",
    "errors.content.sourceCount":
      "Lampirkan maksimal {count} file sumber dan link secara total.",
    "errors.content.sourceTooLarge": "Setiap file sumber maksimal 1,5 MB.",
    "errors.content.sourceUpload":
      "File sumber tidak dapat diunggah. Coba lagi.",
    "errors.content.sourceUrl": "Link sumber harus diawali https://.",
    "errors.content.teamName": "Masukkan nama tim yang valid.",
    "errors.content.teamSetup": "Tim tidak dapat disiapkan. Coba lagi.",
    "errors.content.teamUnavailable": "Tim ini tidak tersedia.",
    "errors.content.toolDescription": "Masukkan deskripsi tool ini.",
    "errors.content.toolExists": "Tool bernama “{name}” sudah ada.",
    "errors.content.toolKey":
      "Tool ini membutuhkan API key. Atur tool ini sebelum menggunakannya.",
    "errors.content.toolKeyUnsupported":
      "Hanya tool JavaScript atau Python kustom yang memakai API key.",
    "errors.content.toolName": "Masukkan nama tool ini.",
    "errors.content.toolSetupApproval":
      "Setujui pengaturan tool ini sebelum menggunakannya.",
    "errors.content.toolSetupExpired":
      "Pengaturan tool ini sudah kedaluwarsa. Mulai lagi.",
    "errors.content.toolValue": "Masukkan nilai yang valid untuk {name}.",
    "errors.content.vaultExists":
      "Catatan Company Vault dengan nama ini sudah ada.",
    "errors.content.vaultFull":
      "Company Vault sudah penuh ({count} catatan). Arsipkan atau hapus catatan terlebih dahulu.",
    "errors.content.vaultTitle": "Masukkan judul catatan ini.",
  },
});
