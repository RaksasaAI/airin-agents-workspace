# Plan — Phase 1: Gate quality dasar

Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [002-remediasi-sisa-temuan](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md)

## 1. Tujuan phase
Fitur: [F9](PRD.md#f9), [F10](PRD.md#f10), [F17](PRD.md#f17), [F18](PRD.md#f18), [F21](PRD.md#f21), [F23](PRD.md#f23), [F24](PRD.md#f24), [F25](PRD.md#f25)

Menyiapkan gate quality sehingga perbaikan berikutnya dapat diverifikasi.

## 2. Daftar task
| ID | Judul | Bergantung pada |
|---|---|---|
| [T1.1](#t1-1) | Perbaiki enam test gagal berulang dan gate coverage baseline | - |
| [T1.2](#t1-2) | Type-check root untuk server dan package | - |
| [T1.3](#t1-3) | Satu versi Bun di seluruh repo | - |
| [T1.4](#t1-4) | Perbaharui advisory dependensi runtime | - |
| [T1.5](#t1-5) | Pertahankan billing di balik feature flag dan hapus unused code lain | - |
| [T1.6](#t1-6) | Keluarkan generated assets dari tree | - |
| [T1.7](#t1-7) | Ratchet ukuran file besar | - |
| [T1.8](#t1-8) | Integrasi phase | [T1.1](#t1-1), [T1.2](#t1-2), [T1.3](#t1-3), [T1.4](#t1-4), [T1.5](#t1-5), [T1.6](#t1-6), [T1.7](#t1-7) |

## 3. Verifikasi phase
- `bun run typecheck`
- `bun run test`
- `bun run knip`
- `bun audit --production --audit-level=high`
- `git ls-files generated_images docs/website/tsconfig.tsbuildinfo` (kosong)

## 4. Keputusan terbuka
Tidak ada.

## 5. Detail task

<a id="t1-1"></a>
### T1.1 — Perbaiki enam test gagal berulang dan gate coverage baseline
Bergantung pada: -
Sumber: [F17](PRD.md#f17), [F24](PRD.md#f24), [TRD §3](TRD.md#s3), [PRD-D2](PRD.md#keputusan-terbuka), [PRD-D6](PRD.md#keputusan-terbuka)
Scope: `apps/server/src/http/app-runtime.test.ts`, `apps/server/src/http/routes/data-portability.test.ts`, `packages/core/src/profiles.test.ts`, `packages/core/src/tools/extract-document-text.test.ts`, `apps/server/src/services/audio-transcription.test.ts`, file Whisper terkait, workflow quality (gate coverage).
Di luar scope: test lain yang hanya gagal di bawah beban; gate per file.
Acceptance criteria:
- `bun test apps/server/src/http/app-runtime.test.ts` lulus tanpa skip CSP lama; CSP assertion mengikuti header terbaru.
- Dua test export order di `data-portability.test.ts` memakai key stabil (alphabetical) dan lulus.
- `resolveProfileInput` pada test alias `super_airin` mengembalikan nilai sesuai definisi terbaru; test disesuaikan.
- `.xls` expectation di `extract-document-text.test.ts` sesuai parser sekarang.
- Whisper import timeout hanya dinaikkan bila test memang spawn proses; bila tidak, perbaiki mock.
- Setelah enam test di atas hijau, workflow quality menambahkan gate coverage level total (bukan per file) yang menolak PR yang menurunkan coverage dari baseline. Baseline diambil dari run hijau pertama setelah test suite F17 selesai.
Verifikasi:
- `bun test apps/server/src/http/app-runtime.test.ts apps/server/src/http/routes/data-portability.test.ts packages/core/src/profiles.test.ts packages/core/src/tools/extract-document-text.test.ts`

<a id="t1-2"></a>
### T1.2 — Type-check root untuk server dan package
Bergantung pada: -
Sumber: [F9](PRD.md#f9), [TRD §3](TRD.md#s3)
Scope: `tsconfig.json`, `package.json` root, `.github/workflows/quality.yml`.
Di luar scope: aplikasi web (sudah bekerja).
Acceptance criteria:
- `tsconfig.json` menambahkan `include` untuk `apps/server/src/**`, `apps/platform/*/src/**`, `packages/*/src/**`.
- Skrip `typecheck` root `tsc -p tsconfig.json --noEmit` berjalan tanpa error pada subset yang disetujui; baseline error terdokumentasi dan dijaga agar tidak bertambah.
- Workflow quality menjalankan `bun run typecheck`.
Verifikasi:
- `bun run typecheck`

<a id="t1-3"></a>
### T1.3 — Satu versi Bun di seluruh repo
Bergantung pada: -
Sumber: [F10](PRD.md#f10), [TRD §3](TRD.md#s3)
Scope: `.bun-version`, `Dockerfile`, `.github/workflows/*.yml`.
Di luar scope: patch file dependency.
Acceptance criteria:
- `.bun-version` di root menyimpan satu versi (mis. `1.4.4`).
- Dockerfile memakai tag `oven/bun:<versi>-slim`.
- Setiap `setup-bun` memakai `bun-version-file: .bun-version`; bila action tidak mendukung, memakai literal yang sama.
- `grep -R 'bun-version:' .github/workflows` tidak mengembalikan nilai berbeda.
Verifikasi:
- `cat .bun-version && grep -R 'bun-version' .github/workflows Dockerfile`

<a id="t1-4"></a>
### T1.4 — Perbaharui advisory dependensi runtime
Bergantung pada: -
Sumber: [F18](PRD.md#f18), [TRD §3](TRD.md#s3), PRD-D5
Scope: `bun.lock`, `.docker/runtime-deps/bun.lock`, `package.json` root dan `.docker/runtime-deps/package.json`.
Di luar scope: dependency docs website; `bun install --latest` massal.
Acceptance criteria:
- `bun audit --production --audit-level=high` pada root dan runtime tidak menemukan critical baru; high hanya pada paket yang tidak terjangkau.
- `react-router-dom` diperbarui ke 7.18.5 atau patch aman berikutnya secara terarah.
- `tar` diperbarui ke versi yang tidak mengandungi advisory tinggi, atau dilalui dengan catatan jangkauan.
- Manifest `.docker/runtime-deps/package.json` diperbarui mengikuti aturan runtime deps di AGENTS.md; `bun install --lockfile-only --os=linux --cpu='*'` dijalankan setelah edit.
Verifikasi:
- `bun audit --production --audit-level=high`
- `bun audit --cwd .docker/runtime-deps --audit-level=high`

<a id="t1-5"></a>
### T1.5 — Pertahankan billing di balik feature flag dan hapus unused code lain
Bergantung pada: -
Sumber: [F21](PRD.md#f21), [TRD §3](TRD.md#s3), [TRD-D3](TRD.md#s13)
Scope: `apps/server/src/billing/` (feature flag), `apps/web/src/components/IntegrationsTabs.tsx`, `packages/core/src/laundry-demo/tool-templates/*`, `@fontsource-variable/inter` di `package.json` web, konfigurasi knip root.
Di luar scope: modul lain yang masih dipakai; implementasi billing.
Acceptance criteria:
- `apps/server/src/billing/` dipertahankan; modul dibungkus feature flag nonaktif default (mis. `AIRIN_ENABLE_BILLING=false`). Saat flag off, route dan worker billing tidak mendaftar.
- Konfigurasi knip melalui entry/wiring feature flag yang benar (bukan ignore buta) sehingga billing module tidak dilaporkan sebagai unused.
- `IntegrationsTabs.tsx` dan tiga template demo dihapus bila memang unused.
- Dependency `@fontsource-variable/inter` dihapus dari `apps/web/package.json` bila tidak dipakai.
- `bun run knip` tidak melaporkan empat file unused, dependensi font, maupun billing module.
Verifikasi:
- `bun run knip`

<a id="t1-6"></a>
### T1.6 — Keluarkan generated assets dari tree
Bergantung pada: -
Sumber: [F23](PRD.md#f23), [TRD §3](TRD.md#s3)
Scope: `generated_images/`, `docs/website/tsconfig.tsbuildinfo`, `.gitignore`.
Di luar scope: histori git (tidak ditulis ulang).
Acceptance criteria:
- `git rm --cached -r generated_images docs/website/tsconfig.tsbuildinfo`.
- `.gitignore` menambahkan `generated_images/` dan `docs/website/tsconfig.tsbuildinfo`.
- `git ls-files generated_images docs/website/tsconfig.tsbuildinfo` kosong.
Verifikasi:
- `git ls-files generated_images docs/website/tsconfig.tsbuildinfo`

<a id="t1-7"></a>
### T1.7 — Ratchet ukuran file besar
Bergantung pada: -
Sumber: [F25](PRD.md#f25), [TRD §3](TRD.md#s3)
Scope: `scripts/check-file-size.ts` (atau skrip baru), baseline file besar.
Di luar scope: pemecahan file besar (dilakukan per task perbaikan di phase lain).
Acceptance criteria:
- Skrip menolak commit yang menambah total baris file yang sudah di atas ambang 5.000 token.
- Baseline file di atas ambang didokumentasikan dengan jumlah baris saat ini (mis. dalam file `scripts/file-size-baseline.json`).
- Test: commit yang menambah baris pada file di atas ambang ditolak; commit yang disertai pemecahan lulus.
Verifikasi:
- `bun run scripts/check-file-size.ts` (atau skrip baru)

<a id="t1-8"></a>
### T1.8 — Integrasi phase
Bergantung pada: [T1.1](#t1-1), [T1.2](#t1-2), [T1.3](#t1-3), [T1.4](#t1-4), [T1.5](#t1-5), [T1.6](#t1-6), [T1.7](#t1-7)
Sumber: [F9](PRD.md#f9), [F10](PRD.md#f10), [F17](PRD.md#f17), [F18](PRD.md#f18), [F21](PRD.md#f21), [F23](PRD.md#f23), [F24](PRD.md#f24), [F25](PRD.md#f25)
Scope: seluruh file phase.
Di luar scope: perubahan fungsional baru.
Acceptance criteria:
- Semua perintah verifikasi phase lulus.
- `bun run check:ci` lulus.
Verifikasi:
- `bun run typecheck`
- `bun run test`
- `bun run knip`
- `bun audit --production --audit-level=high`

## 6. Progress
<!-- PHASE-PROGRESS:START -->
Status phase: PENDING

| ID | Status | Review | Catatan |
|---|---|---|---|
| [T1.1](#t1-1) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T1.2](#t1-2) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T1.3](#t1-3) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T1.4](#t1-4) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T1.5](#t1-5) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T1.6](#t1-6) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T1.7](#t1-7) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T1.8](#t1-8) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
<!-- PHASE-PROGRESS:END -->
