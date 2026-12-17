# Plan — Phase 5: Backoffice platform dan publik

Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [002-remediasi-sisa-temuan](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md), [UI-SPEC](UI-SPEC.md)

## 1. Tujuan phase
Fitur: [F12](PRD.md#f12), [F13](PRD.md#f13), [F14](PRD.md#f14), [F15](PRD.md#f15), [F16](PRD.md#f16), [F19](PRD.md#f19), [F20](PRD.md#f20)

Backoffice platform, pembatasan endpoint publik, rate-limit per akun, sanitasi error, demo credentials.

## 2. Daftar task
| ID | Judul | Bergantung pada |
|---|---|---|
| [T5.1](#t5-1) | UI audit log platform | - |
| [T5.2](#t5-2) | UI delete permanen org/user | [T5.1](#t5-1) |
| [T5.3](#t5-3) | Flag waitlist publik dan waitlist_entries summit | - |
| [T5.4](#t5-4) | Token setup dan ringkas /health | - |
| [T5.5](#t5-5) | Rate-limit login per akun dan dokumentasi proxy | - |
| [T5.6](#t5-6) | Sanitasi pesan error production | - |
| [T5.7](#t5-7) | Batasi /openapi.json dan /docs | - |
| [T5.8](#t5-8) | Pindahkan demo credentials ke env | - |
| [T5.9](#t5-9) | Integrasi phase | [T5.1](#t5-1), [T5.2](#t5-2), [T5.3](#t5-3), [T5.4](#t5-4), [T5.5](#t5-5), [T5.6](#t5-6), [T5.7](#t5-7), [T5.8](#t5-8) |

## 3. Verifikasi phase
- `bun test apps/server/src/http/rate-limit-middleware.test.ts`
- `bun test apps/server/src/http/routes/demo-waitlist.test.ts`
- `bun test apps/server/src/http/routes/setup-auth.test.ts`
- `bun test apps/web/src/pages/PlatformOverviewPage.test.tsx`
- Screenshot desktop/mobile UI audit dan delete dialog.

## 4. Keputusan terbuka
| ID | Keputusan | Opsi | Rekomendasi | Alasan | Jawaban |
|---|---|---|---|---|---|
| P5-D1 | Posisi tab audit (terkait [F12](PRD.md#f12)) | Tab di `/platform` / halaman `/platform/audit` | Tab baru di `/platform` | Lebih sedikit routing; konsisten dengan overview | DISETUJUI: tab baru di `/platform` |

## 5. Detail task

<a id="t5-1"></a>
### T5.1 — UI audit log platform
Bergantung pada: -
Sumber: [F12](PRD.md#f12), [TRD §3](TRD.md#s3), [UI1](UI-SPEC.md#ui1)
Scope: `apps/web/src/pages/PlatformOverviewPage.tsx`, `apps/web/src/hooks/use-platform-audit.ts` (baru), `packages/client/src/client-platform.ts` (tambah method).
Di luar scope: perubahan route server.
Acceptance criteria:
- Tab Audit muncul di `/platform` untuk platform admin.
- Tabel memuat event dari `GET /v1/platform/audit-events`, filter action/org, paginasi 200.
- Member non-platform-admin tidak dapat mengakses (tetap 403 server).
- Test: render tab sebagai admin → event muncul; sebagai org admin → redirect.
Verifikasi:
- `bun test apps/web/src/pages/PlatformOverviewPage.test.tsx`
- Screenshot desktop/mobile via `check-audit-ui` (script baru).

<a id="t5-2"></a>
### T5.2 — UI delete permanen org/user
Bergantung pada: [T5.1](#t5-1)
Sumber: [F12](PRD.md#f12), [TRD §3](TRD.md#s3), [UI2](UI-SPEC.md#ui2)
Scope: `apps/web/src/pages/PlatformOverviewPage.tsx`, `apps/web/src/components/platform/PermanentDeleteDialog.tsx` (baru), `packages/client/src/client-platform.ts`.
Di luar scope: route server.
Acceptance criteria:
- Tombol Delete permanen muncul hanya pada baris org yang `archivedAt` terisi atau user yang sudah disabled.
- Dialog memerlukan konfirmasi ketik slug/id.
- Setelah sukses, baris hilang dari daftar; toast muncul.
- Test: org aktif tidak menampilkan tombol; org archived menampilkan dialog; konfirmasi slug salah tidak mengirim request.
Verifikasi:
- `bun test apps/web/src/pages/PlatformOverviewPage.test.tsx`
- Screenshot desktop/mobile.

<a id="t5-3"></a>
### T5.3 — Flag waitlist publik dan waitlist_entries summit
Bergantung pada: -
Sumber: [F13](PRD.md#f13), [TRD §3](TRD.md#s3)
Scope: `apps/server/src/http/routes/demo-waitlist.ts`, `packages/db/src/adapters/sqlite.ts` (optional kolom), `apps/server/src/services/waitlist-service.ts` (baru bila perlu).
Di luar scope: UI waitlist admin.
Acceptance criteria:
- Env `AIRIN_ENABLE_PUBLIC_WAITLIST=true` menyalakan route; default 404.
- Summit menulis ke `waitlist_entries`, bukan `audit_events`.
- Test: tanpa flag → 404; dengan flag → 202, baris waitlist_entries bertambah, audit_events tidak.
Verifikasi:
- `bun test apps/server/src/http/routes/demo-waitlist.test.ts`

<a id="t5-4"></a>
### T5.4 — Token setup dan ringkas /health
Bergantung pada: -
Sumber: [F14](PRD.md#f14), [TRD §3](TRD.md#s3), [UI3](UI-SPEC.md#ui3)
Scope: `apps/server/src/http/routes/auth.ts` (`/v1/auth/setup`), `apps/server/src/http/routes/system.ts` (`/health`), `apps/server/src/index.ts` (cetak token), `apps/web/src/pages/SetupWizardPage.tsx`, `packages/client/src/client-system.ts`.
Di luar scope: setup import.
Acceptance criteria:
- Server mencetak token acak sekali ke stdout saat `humanUserCount === 0`; token tidak disimpan.
- `POST /v1/auth/setup` menerima `setupToken`; menolak bila token tidak cocok atau kosong ketika token tersedia.
- `GET /health` tidak lagi memuat field `userConfigured`; client dan SetupGuard menyesuaikan logika redirect.
- Test: request tanpa token ditolak saat token dicetak; `/health` tanpa login mengembalikan `{ok:true, ...}` tanpa `userConfigured`.
Verifikasi:
- `bun test apps/server/src/http/routes/setup-auth.test.ts`
- `bun test apps/server/src/http/routes/system-version.test.ts`

<a id="t5-5"></a>
### T5.5 — Rate-limit login per akun dan dokumentasi proxy
Bergantung pada: -
Sumber: [F15](PRD.md#f15), [TRD §3](TRD.md#s3)
Scope: `apps/server/src/http/rate-limit-middleware.ts`, `docs/website/content/docs/deployment-hardening.mdx`.
Di luar scope: route non-kredensial.
Acceptance criteria:
- Middleware menambah bucket per `userId`/email bila body login berhasil diparse; 10/menit per akun terpisah dari IP.
- Dokumentasi menjelaskan bahwa `AIRIN_TRUST_PROXY=true` mengatur kunci rate-limit ke IP terjauh dan menganjurkan budget per akun.
- Test: 10 login salah untuk email → 429 untuk email itu walau IP berbeda.
Verifikasi:
- `bun test apps/server/src/http/rate-limit-middleware.test.ts`

<a id="t5-6"></a>
### T5.6 — Sanitasi pesan error production
Bergantung pada: -
Sumber: [F16](PRD.md#f16), [TRD §3](TRD.md#s3)
Scope: `apps/server/src/http/routes/models.ts`, `apps/server/src/http/routes/composio.ts`, `apps/server/src/http/routes/agent-marketplace.ts`, helper baru `apps/server/src/http/provider-error.ts`.
Di luar scope: rute admin non-produksi; dev mode.
Acceptance criteria:
- Helper mencatat detail dan mengembalikan pesan generik `Provider error` + `requestId` di production.
- Dev mode tetap menampilkan detail.
- Test: mock provider error, response production tidak memuat URL/secret.
Verifikasi:
- `bun test apps/server/src/http/routes/models.test.ts` (existing atau baru)

<a id="t5-7"></a>
### T5.7 — Batasi /openapi.json dan /docs
Bergantung pada: -
Sumber: [F19](PRD.md#f19), [TRD §3](TRD.md#s3)
Scope: `apps/server/src/http/app.ts`, `apps/server/src/http/public-routes.ts`.
Di luar scope: `/healthz` dan `/readyz`.
Acceptance criteria:
- `/openapi.json` dan `/docs` mengembalikan 401 tanpa sesi; atau hanya dilayani di loopback.
- `/healthz` dan `/readyz` tetap publik.
- Test: GET `/openapi.json` tanpa cookie → 401; dengan sesi → 200.
Verifikasi:
- `bun test apps/server/src/http/routes/tools-catalog-auth.test.ts` (atau file baru)

<a id="t5-8"></a>
### T5.8 — Pindahkan demo credentials ke env
Bergantung pada: -
Sumber: [F20](PRD.md#f20), [TRD §3](TRD.md#s3)
Scope: `packages/core/src/demo-login.ts`, `apps/web/src/pages/LoginPage.tsx`, `apps/server/src/http/routes/auth.ts`.
Di luar scope: flow MFA demo existing.
Acceptance criteria:
- `DEMO_LOGIN_*` dibaca dari env runtime; default kosong sehingga build tidak memuat nilai.
- Build default tidak mengaktifkan prafill demo.
- Deployment demo menyetel env; perilaku di host tersebut tidak berubah.
- Test: tanpa env, `isDemoLoginHost()` false; dengan env, true.
Verifikasi:
- `bun test packages/core/src/demo-login.test.ts` (bila ada; tambahkan bila tidak)

<a id="t5-9"></a>
### T5.9 — Integrasi phase
Bergantung pada: [T5.1](#t5-1), [T5.2](#t5-2), [T5.3](#t5-3), [T5.4](#t5-4), [T5.5](#t5-5), [T5.6](#t5-6), [T5.7](#t5-7), [T5.8](#t5-8)
Sumber: [F12](PRD.md#f12), [F13](PRD.md#f13), [F14](PRD.md#f14), [F15](PRD.md#f15), [F16](PRD.md#f16), [F19](PRD.md#f19), [F20](PRD.md#f20)
Scope: task phase.
Di luar scope: perubahan lain.
Acceptance criteria:
- Semua verifikasi task phase lulus; screenshot UI audit dan delete dialog desktop/mobile tersedia.
Verifikasi:
- `bun test apps/web/src/pages/PlatformOverviewPage.test.tsx apps/server/src/http/rate-limit-middleware.test.ts apps/server/src/http/routes/demo-waitlist.test.ts apps/server/src/http/routes/setup-auth.test.ts`

## 6. Progress
<!-- PHASE-PROGRESS:START -->
Status phase: PENDING

| ID | Status | Review | Catatan |
|---|---|---|---|
| [T5.1](#t5-1) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T5.2](#t5-2) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T5.3](#t5-3) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T5.4](#t5-4) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T5.5](#t5-5) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T5.6](#t5-6) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T5.7](#t5-7) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T5.8](#t5-8) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T5.9](#t5-9) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
<!-- PHASE-PROGRESS:END -->
