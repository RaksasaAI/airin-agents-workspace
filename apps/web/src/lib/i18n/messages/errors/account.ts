import { defineMessages } from "../../define";

/** Sign-in, account, organization and member errors (`errors.account.`). */
export default defineMessages({
  en: {
    "errors.account.adminDetails":
      "Enter the organization and admin name and email.",
    "errors.account.adminExists":
      "An admin account already exists. Sign in instead.",
    "errors.account.adminOnly": "Only organization admins can do this.",
    "errors.account.alreadyMember":
      "This person is already a member of this organization.",
    "errors.account.archiveFirst": "Archive this first, then try again.",
    "errors.account.csrf":
      "Your page is out of date. Reload the page and try again.",
    "errors.account.currentPassword": "Your current password is incorrect.",
    "errors.account.dashboardOnly": "Sign in through the dashboard to do this.",
    "errors.account.disabled":
      "This account has been disabled. Contact your admin.",
    "errors.account.emailChangeLink":
      "This email change link is invalid or has expired.",
    "errors.account.emailChangeUnavailable":
      "Changing your email needs a confirmation email, but email sending isn't set up. Ask a platform admin to set up email, then try again.",
    "errors.account.emailDomain":
      "This email domain isn't allowed in this organization.",
    "errors.account.emailExists": "An account with this email already exists.",
    "errors.account.emailInvalid": "Enter a valid email address.",
    "errors.account.eraseSelf": "You can't delete your own account here.",
    "errors.account.hasAccount":
      "This person already has an Airin account. Send them an invite instead.",
    "errors.account.invalidCredentials": "Incorrect email or password.",
    "errors.account.inviteAccepted": "This invite has already been used.",
    "errors.account.inviteDomain":
      "Enter a valid email domain, such as example.com.",
    "errors.account.inviteExpired":
      "This invite has expired. Ask for a new invite.",
    "errors.account.inviteInvalid":
      "This invite is no longer valid. Ask for a new invite.",
    "errors.account.invitePassword": "Set a password to accept this invite.",
    "errors.account.invitePending":
      "An invite is already waiting for this email.",
    "errors.account.lastAdmin":
      "An organization needs at least one admin. Make someone else an admin first.",
    "errors.account.memberName": "Enter a valid member name.",
    "errors.account.mfaCode":
      "The verification code is incorrect. Check it and try again.",
    "errors.account.mfaDone": "Two-step verification is already set up.",
    "errors.account.mfaEnforce":
      "Turn on two-step verification for your account before requiring it.",
    "errors.account.mfaEnroll": "Set up two-step verification to continue.",
    "errors.account.mfaNotEnabled":
      "Two-step verification isn't turned on for this account.",
    "errors.account.mfaNotStarted": "Start two-step verification setup first.",
    "errors.account.orgContext":
      "We couldn't tell which organization to use. Refresh the page and try again.",
    "errors.account.orgName": "Enter an organization name.",
    "errors.account.orgNotFound":
      "This organization doesn't exist or you can't access it.",
    "errors.account.orgSlug":
      "That organization web address is already taken. Choose another one.",
    "errors.account.orgSlugFormat":
      "The organization web address can only use lowercase letters, numbers and hyphens.",
    "errors.account.passkeyExpired": "Passkey setup timed out. Start again.",
    "errors.account.passkeyFailed":
      "We couldn't verify your passkey. Try again.",
    "errors.account.passkeyRegistered": "This passkey is already registered.",
    "errors.account.passkeyRequired": "Confirm with your passkey to continue.",
    "errors.account.passwordShort": "Use a password of at least 8 characters.",
    "errors.account.quotaAdmin": "Only a platform admin can change the limit.",
    "errors.account.reauth": "For your security, sign in again to continue.",
    "errors.account.resetLink":
      "This password reset link is invalid or has expired. Ask for a new one.",
    "errors.account.role": "Choose a valid role.",
    "errors.account.userNotFound": "We couldn't find this user.",
  },
  id: {
    "errors.account.adminDetails":
      "Masukkan nama organisasi serta nama dan email admin.",
    "errors.account.adminExists": "Akun admin sudah ada. Silakan masuk.",
    "errors.account.adminOnly":
      "Hanya admin organisasi yang dapat melakukan ini.",
    "errors.account.alreadyMember":
      "Orang ini sudah menjadi anggota organisasi ini.",
    "errors.account.archiveFirst":
      "Arsipkan ini terlebih dahulu, lalu coba lagi.",
    "errors.account.csrf":
      "Halaman Anda sudah usang. Muat ulang halaman lalu coba lagi.",
    "errors.account.currentPassword": "Kata sandi Anda saat ini salah.",
    "errors.account.dashboardOnly":
      "Masuk melalui dashboard untuk melakukan ini.",
    "errors.account.disabled":
      "Akun ini telah dinonaktifkan. Hubungi admin Anda.",
    "errors.account.emailChangeLink":
      "Link perubahan email ini tidak valid atau sudah kedaluwarsa.",
    "errors.account.emailChangeUnavailable":
      "Mengubah email membutuhkan email konfirmasi, tetapi pengiriman email belum disiapkan. Minta admin platform menyiapkan email, lalu coba lagi.",
    "errors.account.emailDomain":
      "Domain email ini tidak diizinkan di organisasi ini.",
    "errors.account.emailExists": "Akun dengan email ini sudah ada.",
    "errors.account.emailInvalid": "Masukkan alamat email yang valid.",
    "errors.account.eraseSelf":
      "Anda tidak dapat menghapus akun Anda sendiri di sini.",
    "errors.account.hasAccount":
      "Orang ini sudah memiliki akun Airin. Kirimkan undangan saja.",
    "errors.account.invalidCredentials": "Email atau kata sandi salah.",
    "errors.account.inviteAccepted": "Undangan ini sudah digunakan.",
    "errors.account.inviteDomain":
      "Masukkan domain email yang valid, misalnya example.com.",
    "errors.account.inviteExpired":
      "Undangan ini sudah kedaluwarsa. Minta undangan baru.",
    "errors.account.inviteInvalid":
      "Undangan ini sudah tidak berlaku. Minta undangan baru.",
    "errors.account.invitePassword":
      "Buat kata sandi untuk menerima undangan ini.",
    "errors.account.invitePending":
      "Undangan untuk email ini masih menunggu diterima.",
    "errors.account.lastAdmin":
      "Organisasi harus memiliki minimal satu admin. Jadikan anggota lain admin terlebih dahulu.",
    "errors.account.memberName": "Masukkan nama anggota yang valid.",
    "errors.account.mfaCode":
      "Kode verifikasi salah. Periksa kembali lalu coba lagi.",
    "errors.account.mfaDone": "Verifikasi dua langkah sudah diatur.",
    "errors.account.mfaEnforce":
      "Aktifkan verifikasi dua langkah di akun Anda sebelum mewajibkannya.",
    "errors.account.mfaEnroll":
      "Siapkan verifikasi dua langkah untuk melanjutkan.",
    "errors.account.mfaNotEnabled":
      "Verifikasi dua langkah belum diaktifkan untuk akun ini.",
    "errors.account.mfaNotStarted":
      "Mulai pengaturan verifikasi dua langkah terlebih dahulu.",
    "errors.account.orgContext":
      "Organisasi yang digunakan tidak dapat dipastikan. Muat ulang halaman lalu coba lagi.",
    "errors.account.orgName": "Masukkan nama organisasi.",
    "errors.account.orgNotFound":
      "Organisasi ini tidak ada atau tidak dapat Anda akses.",
    "errors.account.orgSlug":
      "Alamat web organisasi tersebut sudah dipakai. Pilih yang lain.",
    "errors.account.orgSlugFormat":
      "Alamat web organisasi hanya boleh berisi huruf kecil, angka, dan tanda hubung.",
    "errors.account.passkeyExpired":
      "Waktu pengaturan passkey habis. Mulai lagi.",
    "errors.account.passkeyFailed":
      "Passkey Anda tidak dapat diverifikasi. Coba lagi.",
    "errors.account.passkeyRegistered": "Passkey ini sudah terdaftar.",
    "errors.account.passkeyRequired":
      "Konfirmasi dengan passkey Anda untuk melanjutkan.",
    "errors.account.passwordShort": "Gunakan kata sandi minimal 8 karakter.",
    "errors.account.quotaAdmin":
      "Hanya admin platform yang dapat mengubah batas ini.",
    "errors.account.reauth":
      "Demi keamanan, silakan masuk kembali untuk melanjutkan.",
    "errors.account.resetLink":
      "Link reset kata sandi ini tidak valid atau sudah kedaluwarsa. Minta link baru.",
    "errors.account.role": "Pilih peran yang valid.",
    "errors.account.userNotFound": "Pengguna ini tidak ditemukan.",
  },
});
