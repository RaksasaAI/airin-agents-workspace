import { defineMessages } from "../../define";

/** Platform MFA policy, org archive, LLM quota (`admin.platformMfa.`, `admin.orgArchive.`, `admin.llmQuota.`). */
export default defineMessages({
  en: {
    "admin.llmQuota.loadingUsage": "Loading usage…",
    "admin.llmQuota.month": "Month",
    "admin.llmQuota.noLimitSummary":
      "This month: {turns} turns · {tokens} tokens · no limit",
    "admin.llmQuota.status": "Status",
    "admin.llmQuota.title": "LLM monthly quota",
    "admin.llmQuota.tokens": "Tokens",
    "admin.llmQuota.turns": "Turns",
    "admin.llmQuota.warningNote":
      "Warning at {percent}% · month resets at 00:00 UTC",
    "admin.orgArchive.confirmBody":
      "{name} will disappear from the switcher and chat. Members, profiles, and files stay on disk. Airin cannot restore it.",
    "admin.orgArchive.confirmTitle": "Delete organization?",
    "admin.orgArchive.title": "Delete organization",
    "admin.platformMfa.admins": "Admins",
    "admin.platformMfa.and": " and ",
    "admin.platformMfa.disableBody":
      "No user on this instance will be asked for a second factor when they sign in.",
    "admin.platformMfa.disableTitle": "Turn off MFA for all users?",
    "admin.platformMfa.for": "For",
    "admin.platformMfa.members": "Members",
    "admin.platformMfa.off": "Off",
    "admin.platformMfa.offHint": "Nobody is asked for a code.",
    "admin.platformMfa.optional": "Optional",
    "admin.platformMfa.optionalHint":
      "Users can add an authenticator in their own settings.",
    "admin.platformMfa.platformAdminsAlways": "(platform admins always)",
    "admin.platformMfa.require": "Require",
    "admin.platformMfa.requireBody":
      "Users in the selected roles must set up an authenticator before they can use Airin.",
    "admin.platformMfa.required": "Required",
    "admin.platformMfa.requiredHint":
      "Chosen roles must set one up before they can use Airin.",
    "admin.platformMfa.requireRolesBody":
      "{roles} must set up an authenticator before they can use Airin. Platform admins always need it.",
    "admin.platformMfa.requireTitle": "Require MFA to sign in?",
    "admin.platformMfa.rolesBody":
      "Users in the added roles must set up an authenticator before they can use Airin.",
    "admin.platformMfa.rolesTitle": "Require MFA for more roles?",
    "admin.platformMfa.title": "Two-factor sign-in",
    "admin.platformMfa.turnOff": "Turn off",
  },
  id: {
    "admin.llmQuota.loadingUsage": "Memuat pemakaian…",
    "admin.llmQuota.month": "Bulan",
    "admin.llmQuota.noLimitSummary":
      "Bulan ini: {turns} giliran · {tokens} token · tanpa batas",
    "admin.llmQuota.status": "Status",
    "admin.llmQuota.title": "Kuota LLM bulanan",
    "admin.llmQuota.tokens": "Token",
    "admin.llmQuota.turns": "Giliran",
    "admin.llmQuota.warningNote":
      "Peringatan di {percent}% · bulan direset pukul 00:00 UTC",
    "admin.orgArchive.confirmBody":
      "{name} akan hilang dari pemilih organisasi dan chat. Anggota, profil, dan file tetap ada di disk. Airin tidak bisa memulihkannya.",
    "admin.orgArchive.confirmTitle": "Hapus organisasi?",
    "admin.orgArchive.title": "Hapus organisasi",
    "admin.platformMfa.admins": "Admin",
    "admin.platformMfa.and": " dan ",
    "admin.platformMfa.disableBody":
      "Tidak ada pengguna di instans ini yang akan dimintai faktor kedua saat masuk.",
    "admin.platformMfa.disableTitle": "Matikan MFA untuk semua pengguna?",
    "admin.platformMfa.for": "Untuk",
    "admin.platformMfa.members": "Anggota",
    "admin.platformMfa.off": "Nonaktif",
    "admin.platformMfa.offHint": "Tidak ada yang dimintai kode.",
    "admin.platformMfa.optional": "Opsional",
    "admin.platformMfa.optionalHint":
      "Pengguna dapat menambahkan authenticator di pengaturan mereka sendiri.",
    "admin.platformMfa.platformAdminsAlways": "(admin platform selalu)",
    "admin.platformMfa.require": "Wajibkan",
    "admin.platformMfa.requireBody":
      "Pengguna dengan peran yang dipilih harus mengatur authenticator sebelum dapat memakai Airin.",
    "admin.platformMfa.required": "Wajib",
    "admin.platformMfa.requiredHint":
      "Peran yang dipilih harus mengaturnya sebelum dapat memakai Airin.",
    "admin.platformMfa.requireRolesBody":
      "{roles} harus mengatur authenticator sebelum dapat memakai Airin. Admin platform selalu memerlukannya.",
    "admin.platformMfa.requireTitle": "Wajibkan MFA untuk masuk?",
    "admin.platformMfa.rolesBody":
      "Pengguna dengan peran yang ditambahkan harus mengatur authenticator sebelum dapat memakai Airin.",
    "admin.platformMfa.rolesTitle": "Wajibkan MFA untuk lebih banyak peran?",
    "admin.platformMfa.title": "Masuk dua faktor",
    "admin.platformMfa.turnOff": "Matikan",
  },
});
