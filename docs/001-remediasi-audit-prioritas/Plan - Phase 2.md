# Plan — Phase 2: Undangan dan faktor
Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [001-remediasi-audit-prioritas](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md), [UI-SPEC](UI-SPEC.md)

## 1. Tujuan phase
Fitur: [F1](PRD.md#f1), [F2](PRD.md#f2)

Samakan bukti autentikasi di semua penerimaan undangan serta perubahan faktor. Backend dapat dimulai independen; gerbang UI memakai runner [Plan - Phase 1](<Plan - Phase 1.md>).

## 2. Daftar task
| ID | Judul | Bergantung pada |
|---|---|---|
| [T2.1](#t2-1) | Verifikasi identitas sebelum menerima undangan | - |
| [T2.2](#t2-2) | Ikat enrollment faktor pada bukti segar | - |
| [T2.3](#t2-3) | Selesaikan MFA di halaman undangan | [T2.1](#t2-1) |
| [T2.4](#t2-4) | Konfirmasi perubahan dari Preferences | [T2.2](#t2-2) |
| [T2.5](#t2-5) | Integrasi phase | [T2.3](#t2-3), [T2.4](#t2-4) |

## 3. Verifikasi phase
- `bun run --cwd apps/server build`
- `bun run --cwd apps/web build`
- `bun run check:ci`
- `bun test apps/server/src/http/app-auth-flow.test.ts apps/server/src/http/platform-mfa.test.ts`

Perintah dari root kecuali bila memakai --cwd; fixture disposable. Gate di atas ditambah semua Verifikasi task. Runner yang baru ditandai pada Catatan, bukan bukti lulus saat perencanaan.

## 4. Keputusan terbuka
| ID | Keputusan | Opsi | Rekomendasi | Alasan | Jawaban |
|---|---|---|---|---|---|
| P2-D1 | Bukti step-up dan masa berlaku [T2.2](#t2-2), [T2.4](#t2-4) | Password / faktor lama; 5 / 15 menit | Password + grant 5 menit | Melindungi dari pencurian sesi saja, bukan bila password juga dicuri | Disetujui: grant satu kali, terikat sesi/user/tujuan; faktor baru tetap diverifikasi dan enrollment pertama tetap tersedia. |

## 5. Detail task
<a id="t2-1"></a>
### T2.1 — Verifikasi identitas sebelum menerima undangan
Bergantung pada: -
Sumber: [F1](PRD.md#f1), [TRD §3](TRD.md#s3), [TRD §4](TRD.md#s4), [TRD §5](TRD.md#s5)
Scope: `apps/server/src/http/routes/auth.ts`, `apps/server/src/services/org-service.ts`, `packages/db/src/{types.ts,adapters/sqlite.ts}`, kontrak auth core/client dan tes
Di luar scope: Pendaftaran faktor dan kebijakan org lain.
Acceptance criteria:
- TOTP/passkey/backup sah mengikuti verifier login; password saja pada akun enrolled menghasilkan MFA_REQUIRED tanpa cookie, membership atau consume invite. Wrong user, account disabled, backup/challenge bekas, org archived, expired invite ditolak.
- Jalur new user dan existing tanpa faktor pertahankan aturan pending enrollment; persaingan dua accept hanya membuat satu akun/membership/sesi, role berasal dari invite, bukan body.
Verifikasi:
- `bun test apps/server/src/services/org-service.test.ts apps/server/src/http/app-auth-flow.test.ts`
Catatan: Gunakan validasi password, domain, expiry, WebAuthn dan konsumsi step existing; endpoint OpenAPI dan typed client harus serentak.

<a id="t2-2"></a>
### T2.2 — Ikat enrollment faktor pada bukti segar
Bergantung pada: -
Sumber: [F2](PRD.md#f2), [TRD §4](TRD.md#s4), [TRD §5](TRD.md#s5), [TRD §9](TRD.md#s9)
Scope: Modul auth `apps/server/src/http/routes/auth.ts`, `packages/db` challenge/grant dan migrasi, kontrak auth core/client serta tes
Di luar scope: Revoke seluruh sesi setelah passkey (AUD-12) atau reset token (AUD-13).
Acceptance criteria:
- Akun enrolled: currentPassword salah/tidak ada pada start menolak TOTP/passkey tanpa mutasi. Start sah diikuti verify faktor baru hanya untuk sesi, user, purpose dan challenge itu. Expiry 5 menit, cancel, concurrent verify/reset atau replay tidak dapat menimpa faktor lama.
- Enrollment pertama tanpa password ulang tetap bekerja; dua enrollment pertama bersamaan tidak dapat membuat faktor kedua tanpa step-up. Pertahankan csrf dan rate limiting.
Verifikasi:
- `bun test apps/server/src/http/platform-mfa.test.ts packages/db/src/migrate.test.ts`
Catatan: Gunakan hash challenge/transaction SQLite, tidak menyimpan password konfirmasi.

<a id="t2-3"></a>
### T2.3 — Selesaikan MFA di halaman undangan
Bergantung pada: [T2.1](#t2-1)
Sumber: [F1](PRD.md#f1), [TRD §5](TRD.md#s5), [TRD §6](TRD.md#s6), [UI2](UI-SPEC.md#ui2)
Scope: `apps/web/src/pages/AcceptInvitePage.tsx`, helper login/passkey, `scripts/check-audit-ui.ts` dan tes web terkait
Di luar scope: Tidak mengubah cara login normal atau membocorkan email undangan.
Acceptance criteria:
- Desktop kartu max-w-sm/mobile penuh berpadding: Input/Button → pilihan metode server. Loading Joining, token kosong ke login, salah proof tetap di form dengan alert, sukses saja ke chat. Uji keyboard, cancel passkey, resubmit, repeat-click.
- Dengan TOTP atau passkey terdaftar, password saja tidak masuk; terapkan browser authenticator virtual lokal untuk passkey atau fixture WebAuthn test bridge dengan verifikasi signature server nyata. Simpan screenshot dua viewport, jangan simpan token di bukti.
Verifikasi:
- `bun run scripts/check-audit-ui.ts invite`
Catatan: Subperintah invite baru dalam task ini; basis runner [T1.3](<Plan - Phase 1.md#t1-3>).

<a id="t2-4"></a>
### T2.4 — Konfirmasi perubahan dari Preferences
Bergantung pada: [T2.2](#t2-2)
Sumber: [F2](PRD.md#f2), [TRD §5](TRD.md#s5), [TRD §6](TRD.md#s6), [UI3](UI-SPEC.md#ui3)
Scope: `apps/web/src/components/settings/MfaSettingsCard.tsx`, helper passkey, `scripts/check-audit-ui.ts`, tes UI akun
Di luar scope: Kartu kebijakan MFA platform dan manajemen anggota.
Acceptance criteria:
- Mobile satu kolom/desktop aksi sebaris: Input current-password dan Button muncul hanya jika enrolled. Empty setup awal tanpa prompt; loading disable submit; error wrong/expired bisa ulang; sukses refresh faktor. Batal tidak mengubah faktor sebelumnya.
- Simpan screenshot desktop/mobile untuk confirm, penolakan dan sukses. Assert focus, label, grant dibuang setelah cancel/expiry, tidak ada nilai key, QR atau backup di artefak.
Verifikasi:
- `bun run scripts/check-audit-ui.ts factors`
Catatan: Subperintah factors baru dalam task ini, menggunakan runner [T1.3](<Plan - Phase 1.md#t1-3>).

<a id="t2-5"></a>
### T2.5 — Integrasi phase
Bergantung pada: [T2.3](#t2-3), [T2.4](#t2-4)
Sumber: [F1](PRD.md#f1), [F2](PRD.md#f2), [TRD §9](TRD.md#s9), [TRD §11](TRD.md#s11), [UI2](UI-SPEC.md#ui2), [UI3](UI-SPEC.md#ui3)
Scope: Fixture lokal auth `apps/server/src/http/{app-auth-flow,platform-mfa}.test.ts` dan `scripts/check-audit-ui.ts`
Di luar scope: Account recovery dan akses org selain target.
Acceptance criteria:
- Terima undangan akun existing lewat MFA, masuk ke org yang benar, tambah passkey dengan bukti segar, login dengan faktor terdaftar. Cek tepat satu membership dan status sesi server, bukan hanya navigasi.
- Sesi berbeda tidak bisa menyelesaikan enrollment lama. Skenario akun baru dan existing tanpa faktor tidak buntu; screenshots dua viewport menyertai hasil uji.
Verifikasi:
- `bun run scripts/check-audit-ui.ts account-journey`
- `bun test apps/server/src/http/app-auth-flow.test.ts apps/server/src/http/platform-mfa.test.ts`
Catatan: Mode account-journey baru pada task ini, merangkai skenario sebelumnya dengan satu fixture.


## 6. Progress
<!-- PHASE-PROGRESS:START -->
Status phase: PENDING

| ID | Status | Review | Catatan |
|---|---|---|---|
| [T2.1](#t2-1) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T2.2](#t2-2) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T2.3](#t2-3) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T2.4](#t2-4) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T2.5](#t2-5) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
<!-- PHASE-PROGRESS:END -->
