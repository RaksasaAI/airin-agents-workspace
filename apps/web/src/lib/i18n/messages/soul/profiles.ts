import { defineMessages } from "../../define";

/** Profile export/import, behavior settings and skill proposals (`soul.profiles.`). */
export default defineMessages({
  en: {
    "soul.profiles.behavior.automations": "Automations",
    "soul.profiles.behavior.automationsDescription":
      "Run this agent's tasks on a schedule.",
    "soul.profiles.behavior.createGroups": "Create groups",
    "soul.profiles.behavior.createGroupsDescription":
      "Let this agent create group chats for you.",
    "soul.profiles.behavior.groups": "Groups",
    "soul.profiles.behavior.scheduling": "Scheduling",
    "soul.profiles.behavior.skillLearning": "Skill learning",
    "soul.profiles.cancel": "Cancel",
    "soul.profiles.export.action": "Export",
    "soul.profiles.export.description":
      "This downloads a profile pack for {name}.",
    "soul.profiles.export.ready": "Profile pack ready.",
    "soul.profiles.export.title": "Export profile?",
    "soul.profiles.import.checking": "Checking file…",
    "soul.profiles.import.chooseFile": "Choose a profile pack file",
    "soul.profiles.import.confirm": "Confirm",
    "soul.profiles.import.customToolsWarning":
      "Includes executable custom tool code. Import only packs you trust.",
    "soul.profiles.import.description":
      "Upload a profile pack (.zip) exported from Airin.",
    "soul.profiles.import.dropHere": "Drag and drop your .zip file here",
    "soul.profiles.import.imported": 'Imported "{name}".',
    "soul.profiles.import.included": "Included",
    "soul.profiles.import.orBrowse": "or click to browse",
    "soul.profiles.import.skipped": "Skipped — not found in this org",
    "soul.profiles.import.title": "Import profile",
    "soul.profiles.import.willCreate": "Will create",
    "soul.profiles.override.useOrgDefault": "Use org default",
    "soul.profiles.proposals.action.create": "Create",
    "soul.profiles.proposals.action.delete": "Delete",
    "soul.profiles.proposals.action.edit": "Edit",
    "soul.profiles.proposals.action.patch": "Patch",
    "soul.profiles.proposals.action.removeFile": "Remove file",
    "soul.profiles.proposals.action.reviewCode": "Review code",
    "soul.profiles.proposals.action.writeFile": "Write file",
    "soul.profiles.proposals.approve": "Approve",
    "soul.profiles.proposals.approved": 'Approved {action} for "{skill}".',
    "soul.profiles.proposals.binaryFile": "{path} (binary, {bytes} bytes)",
    "soul.profiles.proposals.curator": "Skill curator",
    "soul.profiles.proposals.deleteSkill": 'Delete skill "{skill}"',
    "soul.profiles.proposals.dialogTitle": "{action} skill “{skill}”?",
    "soul.profiles.proposals.empty": "No pending skill proposals.",
    "soul.profiles.proposals.loading": "Loading proposals…",
    "soul.profiles.proposals.reject": "Reject",
    "soul.profiles.proposals.rejected": "Proposal rejected.",
    "soul.profiles.proposals.removeFile":
      'Remove supporting file "{path}" from skill "{skill}"',
    "soul.profiles.proposals.replace": "Replace:",
    "soul.profiles.proposals.review": "Review",
    "soul.profiles.proposals.reviewPath": "Review {path}:",
    "soul.profiles.proposals.warning": "Warning: {warnings}",
    "soul.profiles.proposals.with": "With:",
    "soul.profiles.proposals.write": "Write {path}:",
    "soul.profiles.saved": "Saved.",
    "soul.profiles.skills.curatorDescription":
      "Combine similar skills and keep them short and clear.",
    "soul.profiles.skills.curatorLabel": "Merge similar skills",
    "soul.profiles.skills.postTurnDescription":
      "After each reply, look for ways to get better at its skills.",
    "soul.profiles.skills.postTurnLabel": "Learn from chats",
    "soul.profiles.skills.writeApprovalDescription":
      "Check with you before this agent adds or changes a skill.",
    "soul.profiles.skills.writeApprovalLabel": "Ask me before saving a skill",
  },
  id: {
    "soul.profiles.behavior.automations": "Otomasi",
    "soul.profiles.behavior.automationsDescription":
      "Jalankan tugas agen ini sesuai jadwal.",
    "soul.profiles.behavior.createGroups": "Buat grup",
    "soul.profiles.behavior.createGroupsDescription":
      "Izinkan agen ini membuat chat grup untuk Anda.",
    "soul.profiles.behavior.groups": "Grup",
    "soul.profiles.behavior.scheduling": "Penjadwalan",
    "soul.profiles.behavior.skillLearning": "Pembelajaran skill",
    "soul.profiles.cancel": "Batal",
    "soul.profiles.export.action": "Ekspor",
    "soul.profiles.export.description":
      "Ini mengunduh paket profil untuk {name}.",
    "soul.profiles.export.ready": "Paket profil siap.",
    "soul.profiles.export.title": "Ekspor profil?",
    "soul.profiles.import.checking": "Memeriksa file…",
    "soul.profiles.import.chooseFile": "Pilih file paket profil",
    "soul.profiles.import.confirm": "Konfirmasi",
    "soul.profiles.import.customToolsWarning":
      "Berisi kode custom tool yang dapat dijalankan. Impor hanya paket yang Anda percayai.",
    "soul.profiles.import.description":
      "Upload paket profil (.zip) yang diekspor dari Airin.",
    "soul.profiles.import.dropHere": "Tarik dan lepas file .zip Anda di sini",
    "soul.profiles.import.imported": '"{name}" berhasil diimpor.',
    "soul.profiles.import.included": "Disertakan",
    "soul.profiles.import.orBrowse": "atau klik untuk menelusuri",
    "soul.profiles.import.skipped":
      "Dilewati — tidak ditemukan di Organisasi ini",
    "soul.profiles.import.title": "Impor profil",
    "soul.profiles.import.willCreate": "Akan membuat",
    "soul.profiles.override.useOrgDefault": "Pakai default Organisasi",
    "soul.profiles.proposals.action.create": "Buat",
    "soul.profiles.proposals.action.delete": "Hapus",
    "soul.profiles.proposals.action.edit": "Ubah",
    "soul.profiles.proposals.action.patch": "Patch",
    "soul.profiles.proposals.action.removeFile": "Hapus file",
    "soul.profiles.proposals.action.reviewCode": "Tinjau kode",
    "soul.profiles.proposals.action.writeFile": "Tulis file",
    "soul.profiles.proposals.approve": "Setujui",
    "soul.profiles.proposals.approved":
      'Usulan untuk skill "{skill}" disetujui ({action}).',
    "soul.profiles.proposals.binaryFile": "{path} (biner, {bytes} byte)",
    "soul.profiles.proposals.curator": "Kurator skill",
    "soul.profiles.proposals.deleteSkill": 'Hapus skill "{skill}"',
    "soul.profiles.proposals.dialogTitle": "{action} skill “{skill}”?",
    "soul.profiles.proposals.empty": "Tidak ada usulan skill yang menunggu.",
    "soul.profiles.proposals.loading": "Memuat usulan…",
    "soul.profiles.proposals.reject": "Tolak",
    "soul.profiles.proposals.rejected": "Usulan ditolak.",
    "soul.profiles.proposals.removeFile":
      'Hapus file pendukung "{path}" dari skill "{skill}"',
    "soul.profiles.proposals.replace": "Ganti:",
    "soul.profiles.proposals.review": "Tinjau",
    "soul.profiles.proposals.reviewPath": "Tinjau {path}:",
    "soul.profiles.proposals.warning": "Peringatan: {warnings}",
    "soul.profiles.proposals.with": "Dengan:",
    "soul.profiles.proposals.write": "Tulis {path}:",
    "soul.profiles.saved": "Tersimpan.",
    "soul.profiles.skills.curatorDescription":
      "Gabungkan skill yang mirip dan buat tetap singkat dan jelas.",
    "soul.profiles.skills.curatorLabel": "Gabungkan skill yang mirip",
    "soul.profiles.skills.postTurnDescription":
      "Setelah setiap balasan, cari cara untuk meningkatkan skill-nya.",
    "soul.profiles.skills.postTurnLabel": "Belajar dari chat",
    "soul.profiles.skills.writeApprovalDescription":
      "Tanyakan ke Anda sebelum agen ini menambah atau mengubah skill.",
    "soul.profiles.skills.writeApprovalLabel":
      "Tanya saya sebelum menyimpan skill",
  },
});
