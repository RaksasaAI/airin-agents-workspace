import { defineMessages } from "../../define";

/** Personal MFA settings and passkeys (`admin.mfa.`, `admin.passkey.`). */
export default defineMessages({
  en: {
    "admin.mfa.addAuthenticator": "Add authenticator",
    "admin.mfa.approvePasskey": "Approve your passkey to continue.",
    "admin.mfa.authenticatorApp": "Authenticator app",
    "admin.mfa.authenticatorCode": "Authenticator code",
    "admin.mfa.authenticatorHint":
      "Use an authenticator app to generate verification codes.",
    "admin.mfa.backupCode": "Backup code",
    "admin.mfa.backupCodePlaceholder": "Enter a backup code",
    "admin.mfa.backupCodes": "Backup codes",
    "admin.mfa.backupCodesHint":
      "Codes are shown only when generated. Regenerate them if you no longer have them.",
    "admin.mfa.backupCodesOnce":
      "Each code works once. Save them before leaving this page.",
    "admin.mfa.continue": "Continue",
    "admin.mfa.disableAuthenticator": "Disable authenticator",
    "admin.mfa.disableBackupHint":
      "Enter an unused backup code to confirm disabling multi-factor authentication. The code will be consumed if it is valid.",
    "admin.mfa.disableConfirmBody":
      "Disabling multi-factor authentication removes the extra sign-in protection from this account. You will need to set it up again before using an authenticator. Continue?",
    "admin.mfa.disableConfirmTitle": "Disable multi-factor authentication?",
    "admin.mfa.disableMfa": "Disable MFA",
    "admin.mfa.disablePasskey": "Disable passkey",
    "admin.mfa.disablePasskeyHint":
      "Confirm with your passkey or an unused backup code.",
    "admin.mfa.disablePasskeyTitle": "Disable passkey?",
    "admin.mfa.disableTotpHint":
      "Enter the 6-digit code from your authenticator app to confirm disabling multi-factor authentication.",
    "admin.mfa.enterCode": "Enter the 6-digit code",
    "admin.mfa.generateCodes": "Generate codes",
    "admin.mfa.generateTitle": "Generate backup codes",
    "admin.mfa.notEnrolled": "Not enrolled",
    "admin.mfa.passkey": "Passkey",
    "admin.mfa.passkeyHint":
      "Use iCloud Keychain or another security key as your MFA method.",
    "admin.mfa.qrLabel": "Authenticator QR code",
    "admin.mfa.regenerateCodes": "Regenerate codes",
    "admin.mfa.regenerateHint":
      "Regenerating codes invalidates every existing backup code.",
    "admin.mfa.regenerateTitle": "Regenerate backup codes?",
    "admin.mfa.scanMe": "Scan me",
    "admin.mfa.scanTitle": "Scan with your authenticator app",
    "admin.mfa.subtitle":
      "Choose a passkey or authenticator app to protect this account.",
    "admin.mfa.title": "Multi-factor authentication",
    "admin.mfa.toastAuthenticatorDisabled": "Authenticator disabled.",
    "admin.mfa.toastAuthenticatorEnabled": "Authenticator enabled.",
    "admin.mfa.toastAuthenticatorEnabledCodes":
      "Authenticator enabled. Save these backup codes now.",
    "admin.mfa.toastBackupGenerated": "Backup codes generated. Save them now.",
    "admin.mfa.toastPasskeyDisabled": "Passkey disabled.",
    "admin.mfa.toastPasskeyEnabledCodes":
      "Passkey enabled. Save these backup codes now.",
    "admin.mfa.toastPasskeyEnabledKept":
      "Passkey enabled. Existing backup codes were kept.",
    "admin.mfa.useAuthenticatorCodeInstead":
      "Use an authenticator code instead",
    "admin.mfa.useAuthenticatorInstead": "Use authenticator code instead",
    "admin.mfa.useBackupInstead": "Use a backup code instead",
    "admin.mfa.usePasskey": "Use passkey",
    "admin.mfa.usePasskeyInstead": "Use passkey instead",
    "admin.mfa.verifyEnable": "Verify and enable",
    "admin.mfa.verifyIdentity": "Verify your identity",
    "admin.passkey.add": "Add passkey",
  },
  id: {
    "admin.mfa.addAuthenticator": "Tambah authenticator",
    "admin.mfa.approvePasskey": "Setujui passkey Anda untuk melanjutkan.",
    "admin.mfa.authenticatorApp": "Aplikasi authenticator",
    "admin.mfa.authenticatorCode": "Kode authenticator",
    "admin.mfa.authenticatorHint":
      "Gunakan aplikasi authenticator untuk membuat kode verifikasi.",
    "admin.mfa.backupCode": "Kode cadangan",
    "admin.mfa.backupCodePlaceholder": "Masukkan kode cadangan",
    "admin.mfa.backupCodes": "Kode cadangan",
    "admin.mfa.backupCodesHint":
      "Kode hanya ditampilkan saat dibuat. Buat ulang jika Anda tidak lagi memilikinya.",
    "admin.mfa.backupCodesOnce":
      "Setiap kode hanya berlaku sekali. Simpan sebelum meninggalkan halaman ini.",
    "admin.mfa.continue": "Lanjutkan",
    "admin.mfa.disableAuthenticator": "Nonaktifkan authenticator",
    "admin.mfa.disableBackupHint":
      "Masukkan kode cadangan yang belum dipakai untuk mengonfirmasi penonaktifan autentikasi multi-faktor. Kode akan terpakai jika valid.",
    "admin.mfa.disableConfirmBody":
      "Menonaktifkan autentikasi multi-faktor menghapus perlindungan masuk tambahan dari akun ini. Anda perlu mengaturnya lagi sebelum memakai authenticator. Lanjutkan?",
    "admin.mfa.disableConfirmTitle": "Nonaktifkan autentikasi multi-faktor?",
    "admin.mfa.disableMfa": "Nonaktifkan MFA",
    "admin.mfa.disablePasskey": "Nonaktifkan passkey",
    "admin.mfa.disablePasskeyHint":
      "Konfirmasi dengan passkey Anda atau kode cadangan yang belum dipakai.",
    "admin.mfa.disablePasskeyTitle": "Nonaktifkan passkey?",
    "admin.mfa.disableTotpHint":
      "Masukkan kode 6 digit dari aplikasi authenticator Anda untuk mengonfirmasi penonaktifan autentikasi multi-faktor.",
    "admin.mfa.enterCode": "Masukkan kode 6 digit",
    "admin.mfa.generateCodes": "Buat kode",
    "admin.mfa.generateTitle": "Buat kode cadangan",
    "admin.mfa.notEnrolled": "Belum terdaftar",
    "admin.mfa.passkey": "Passkey",
    "admin.mfa.passkeyHint":
      "Gunakan iCloud Keychain atau kunci keamanan lain sebagai metode MFA Anda.",
    "admin.mfa.qrLabel": "Kode QR authenticator",
    "admin.mfa.regenerateCodes": "Buat ulang kode",
    "admin.mfa.regenerateHint":
      "Membuat ulang kode membatalkan semua kode cadangan yang ada.",
    "admin.mfa.regenerateTitle": "Buat ulang kode cadangan?",
    "admin.mfa.scanMe": "Pindai",
    "admin.mfa.scanTitle": "Pindai dengan aplikasi authenticator Anda",
    "admin.mfa.subtitle":
      "Pilih passkey atau aplikasi authenticator untuk melindungi akun ini.",
    "admin.mfa.title": "Autentikasi multi-faktor",
    "admin.mfa.toastAuthenticatorDisabled": "Authenticator dinonaktifkan.",
    "admin.mfa.toastAuthenticatorEnabled": "Authenticator diaktifkan.",
    "admin.mfa.toastAuthenticatorEnabledCodes":
      "Authenticator diaktifkan. Simpan kode cadangan ini sekarang.",
    "admin.mfa.toastBackupGenerated": "Kode cadangan dibuat. Simpan sekarang.",
    "admin.mfa.toastPasskeyDisabled": "Passkey dinonaktifkan.",
    "admin.mfa.toastPasskeyEnabledCodes":
      "Passkey diaktifkan. Simpan kode cadangan ini sekarang.",
    "admin.mfa.toastPasskeyEnabledKept":
      "Passkey diaktifkan. Kode cadangan yang ada tetap disimpan.",
    "admin.mfa.useAuthenticatorCodeInstead": "Pakai kode authenticator saja",
    "admin.mfa.useAuthenticatorInstead": "Pakai kode authenticator saja",
    "admin.mfa.useBackupInstead": "Pakai kode cadangan saja",
    "admin.mfa.usePasskey": "Pakai passkey",
    "admin.mfa.usePasskeyInstead": "Pakai passkey saja",
    "admin.mfa.verifyEnable": "Verifikasi dan aktifkan",
    "admin.mfa.verifyIdentity": "Verifikasi identitas Anda",
    "admin.passkey.add": "Tambah passkey",
  },
});
