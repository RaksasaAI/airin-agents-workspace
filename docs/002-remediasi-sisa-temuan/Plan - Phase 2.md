# Plan — Phase 2: Autentikasi alternatif dan ACP

Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [002-remediasi-sisa-temuan](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md), [001 Phase 2](../001-remediasi-audit-prioritas/Plan%20-%20Phase%202.md)

## 1. Tujuan phase
Fitur: [F1](PRD.md#f1), [F2](PRD.md#f2), [F3](PRD.md#f3)

Menutup AUD-12, AUD-13, AUD-14.

**Dependensi eksplisit ke 001:** task [T2.1](#t2-1) dan [T2.2](#t2-2) menggunakan pola "grant sekali pakai 5 menit" yang didefinisikan di [001 TRD §5](../001-remediasi-audit-prioritas/TRD.md#s5) dan diimplementasikan di [001 Phase 2](../001-remediasi-audit-prioritas/Plan%20-%20Phase%202.md). 001 Phase 2 harus stabil sebelum phase ini dijalankan.

## 2. Daftar task
| ID | Judul | Bergantung pada |
|---|---|---|
| [T2.1](#t2-1) | Cabut sesi lain saat passkey enrolled | - |
| [T2.2](#t2-2) | Batalkan reset token saat ganti password | - |
| [T2.3](#t2-3) | ACP settings menghormati akses profile | - |
| [T2.4](#t2-4) | Integrasi phase | [T2.1](#t2-1), [T2.2](#t2-2), [T2.3](#t2-3) |

## 3. Verifikasi phase
- `bun test apps/server/src/http/platform-mfa.test.ts`
- `bun test apps/server/src/services/org-service.test.ts`
- `bun test apps/server/src/http/routes/profiles-member-agents.test.ts`

## 4. Keputusan terbuka
Tidak ada.

## 5. Detail task

<a id="t2-1"></a>
### T2.1 — Cabut sesi lain saat passkey enrolled
Bergantung pada: -
Sumber: [F1](PRD.md#f1), [TRD §3](TRD.md#s3), [001 F2](../001-remediasi-audit-prioritas/PRD.md#f2)
Scope: `apps/server/src/http/routes/auth.ts` (`POST /v1/auth/mfa/passkey/verify`), `apps/server/src/services/auth-service.ts`, `packages/db/src/adapters/sqlite.ts`.
Di luar scope: flow TOTP (sudah benar) dan enrollment pertama.
Acceptance criteria:
- Akun enrolled membutuhkan verifikasi password + grant 5 menit reuse pola 001 F2 sebelum passkey verify.
- Setelah commit, `revokeBrowserSessionsForUserExcept` mencabut sesi lain.
- Enrollment pertama (tidak ada faktor) tetap dapat langsung verify tanpa grant.
- Test: enroll dari sesi A, sesi B menjadi 401; enroll pertama tanpa faktor tetap lulus.
Verifikasi:
- `bun test apps/server/src/http/platform-mfa.test.ts`

<a id="t2-2"></a>
### T2.2 — Batalkan reset token saat ganti password
Bergantung pada: -
Sumber: [F2](PRD.md#f2), [TRD §3](TRD.md#s3)
Scope: `apps/server/src/services/org-service.ts` (`changePassword`), `packages/db/src/adapters/sqlite.ts`.
Di luar scope: alur reset password yang existing.
Acceptance criteria:
- `changePassword` memanggil adapter `consumeAllPasswordResetTokens(userId, now)` atomik dengan `updateUserPassword`.
- Token yang dibuat sebelum perubahan ditolak di `completePasswordReset`.
- Sesi lain tetap dicabut.
- Test: issue token, change password, verify token lama ditolak.
Verifikasi:
- `bun test apps/server/src/services/org-service.test.ts`

<a id="t2-3"></a>
### T2.3 — ACP settings menghormati akses profile
Bergantung pada: -
Sumber: [F3](PRD.md#f3), [TRD §3](TRD.md#s3)
Scope: `apps/server/src/http/routes/profiles.ts` (GET/PUT ACP), `apps/server/src/services/agent-service.ts` (helper akses).
Di luar scope: route profile lain yang sudah memiliki guard.
Acceptance criteria:
- GET dan PUT memanggil `assertCanManageProfile(orgId, profileId, user)`.
- Member yang bukan owner/admin profile private → 403.
- Instance ACP shared tetap read-only sesuai aturan existing.
- Test: member non-owner membaca/mengganti ACP profile private lain → 403; admin profile → 200.
Verifikasi:
- `bun test apps/server/src/http/routes/profiles-member-agents.test.ts`

<a id="t2-4"></a>
### T2.4 — Integrasi phase
Bergantung pada: [T2.1](#t2-1), [T2.2](#t2-2), [T2.3](#t2-3)
Sumber: [F1](PRD.md#f1), [F2](PRD.md#f2), [F3](PRD.md#f3)
Scope: task phase.
Di luar scope: perubahan fungsional lain.
Acceptance criteria:
- Semua verifikasi task phase lulus.
- `bun test apps/server/src/http/platform-mfa.test.ts apps/server/src/services/org-service.test.ts apps/server/src/http/routes/profiles-member-agents.test.ts`
Verifikasi:
- `bun test apps/server/src/http/platform-mfa.test.ts apps/server/src/services/org-service.test.ts apps/server/src/http/routes/profiles-member-agents.test.ts`

## 6. Progress
<!-- PHASE-PROGRESS:START -->
Status phase: PENDING

| ID | Status | Review | Catatan |
|---|---|---|---|
| [T2.1](#t2-1) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T2.2](#t2-2) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T2.3](#t2-3) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T2.4](#t2-4) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
<!-- PHASE-PROGRESS:END -->
