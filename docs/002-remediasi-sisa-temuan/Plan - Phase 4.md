# Plan — Phase 4: CI script dan plugin

Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [002-remediasi-sisa-temuan](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md)

## 1. Tujuan phase
Fitur: [F8](PRD.md#f8), [F11](PRD.md#f11)

Script PR memicu CI dan bundle plugin dibandingkan dengan source.

## 2. Daftar task
| ID | Judul | Bergantung pada |
|---|---|---|
| [T4.1](#t4-1) | Workflow CI untuk script shell | - |
| [T4.2](#t4-2) | Job CI untuk membandingkan bundle plugin | - |
| [T4.3](#t4-3) | Integrasi phase | [T4.1](#t4-1), [T4.2](#t4-2) |

## 3. Verifikasi phase
- `sh -n scripts/airin-updater.sh`
- CI dry-run di local: verifikasi manual di fork.

## 4. Keputusan terbuka
Tidak ada.

## 5. Detail task

<a id="t4-1"></a>
### T4.1 — Workflow CI untuk script shell
Bergantung pada: -
Sumber: [F8](PRD.md#f8), [TRD §3](TRD.md#s3)
Scope: `.github/workflows/scripts.yml` (baru), `.github/workflows/unit-tests.yml`, `.github/workflows/quality.yml`.
Di luar scope: workflow dependency-audit, docs, knip.
Acceptance criteria:
- `unit-tests.yml` dan `quality.yml` menghapus `scripts/**` dari `paths-ignore`.
- `scripts.yml` baru: job `shell-check` menjalankan `sh -n` pada setiap file executable di `scripts/`; job `updater-fixture` menjalankan `scripts/test-updater-recovery.sh` (dari [001 Phase 5 T5.3](../001-remediasi-audit-prioritas/Plan%20-%20Phase%205.md#t5-3)) dan `scripts/test-updater-validation.sh` dengan adapter Docker tiruan.
- PR script-only memicu workflow baru.
Verifikasi:
- `sh -n scripts/airin-updater.sh`
- `sh scripts/test-updater-recovery.sh`
- `sh scripts/test-updater-validation.sh`

<a id="t4-2"></a>
### T4.2 — Job CI untuk membandingkan bundle plugin
Bergantung pada: -
Sumber: [F11](PRD.md#f11), [TRD §3](TRD.md#s3)
Scope: `.github/workflows/quality.yml` (job baru `plugin-bundles`).
Di luar scope: workflow lain.
Acceptance criteria:
- Job menginstal dependency, menjalankan build plugin, lalu `git diff --exit-code packages/plugins`.
- Mengubah `src` tanpa rebuild membuat job gagal.
Verifikasi:
- `bun run --filter @airin/plugin-data-view build && bun run --filter @airin/plugin-supermemory build && bun run --filter @airin/plugin-workflows build && git diff --exit-code packages/plugins`

<a id="t4-3"></a>
### T4.3 — Integrasi phase
Bergantung pada: [T4.1](#t4-1), [T4.2](#t4-2)
Sumber: [F8](PRD.md#f8), [F11](PRD.md#f11)
Scope: task phase.
Di luar scope: perubahan lain.
Acceptance criteria:
- Verifikasi task phase lulus.
Verifikasi:
- `sh -n scripts/airin-updater.sh`
- `sh scripts/test-updater-recovery.sh`
- `sh scripts/test-updater-validation.sh`
- `bun run --filter @airin/plugin-data-view build && bun run --filter @airin/plugin-supermemory build && bun run --filter @airin/plugin-workflows build && git diff --exit-code packages/plugins`

## 6. Progress
<!-- PHASE-PROGRESS:START -->
Status phase: PENDING

| ID | Status | Review | Catatan |
|---|---|---|---|
| [T4.1](#t4-1) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T4.2](#t4-2) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T4.3](#t4-3) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
<!-- PHASE-PROGRESS:END -->
