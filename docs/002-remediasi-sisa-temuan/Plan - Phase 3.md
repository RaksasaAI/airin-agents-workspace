# Plan — Phase 3: Data ephemeral, MCP, dan otomasi

Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [002-remediasi-sisa-temuan](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md), [001 Phase 5](../001-remediasi-audit-prioritas/Plan%20-%20Phase%205.md)

## 1. Tujuan phase
Fitur: [F4](PRD.md#f4), [F5](PRD.md#f5), [F6](PRD.md#f6), [F7](PRD.md#f7)

Menangani Cognito cleanup, MCP cancellation, dedup worker, dan updater count.

**Dependensi eksplisit ke 001:** task [T3.4](#t3-4) memanggil `scripts/test-updater-recovery.sh` yang dibuat di [001 Phase 5 T5.3](../001-remediasi-audit-prioritas/Plan%20-%20Phase%205.md#t5-3). 001 Phase 5 harus selesai lebih dulu. Task [T3.3](#t3-3) (AUD-17) menambahkan CAS occurrence claim dan lease worker; 001 tidak menangani AUD-17 dan tidak menambah tabel lease baru (fokus 001: transactional one-shot di [001 F9](../001-remediasi-audit-prioritas/PRD.md#f9)).

## 2. Daftar task
| ID | Judul | Bergantung pada |
|---|---|---|
| [T3.1](#t3-1) | Koordinasikan cleanup attachment Cognito | - |
| [T3.2](#t3-2) | Teruskan sinyal cancel ke MCP | - |
| [T3.3](#t3-3) | Lease dan claim occurrence automation | - |
| [T3.4](#t3-4) | Validasi baris count updater | [001 Phase 5 T5.3](../001-remediasi-audit-prioritas/Plan%20-%20Phase%205.md#t5-3) (script recovery) |
| [T3.5](#t3-5) | Integrasi phase | [T3.1](#t3-1), [T3.2](#t3-2), [T3.3](#t3-3), [T3.4](#t3-4) |

## 3. Verifikasi phase
- `bun test apps/server/src/services/ephemeral-session-store.test.ts`
- `bun test apps/server/src/services/mcp-tool-bridge.test.ts`
- `bun test packages/core/src/automation-worker.test.ts`
- `sh -n scripts/airin-updater.sh`

## 4. Keputusan terbuka
Tidak ada.

## 5. Detail task

<a id="t3-1"></a>
### T3.1 — Koordinasikan cleanup attachment Cognito
Bergantung pada: -
Sumber: [F4](PRD.md#f4), [TRD §3](TRD.md#s3)
Scope: `apps/server/src/services/ephemeral-session-store.ts`, `apps/server/src/services/agent-service.ts` (save attachment), `packages/agent/src/chat.ts`.
Di luar scope: cleanup sweep periodik.
Acceptance criteria:
- Saat delete, store menandai `deleteRequestedAt` dan membatalkan turn aktif via abort controller.
- Handler attachment save memeriksa tanda; jika sudah dihapus, file dan row DB dihapus.
- Test: hold image generation, delete session, release tool; assert row dan file tidak ada.
Verifikasi:
- `bun test apps/server/src/services/ephemeral-session-store.test.ts`

<a id="t3-2"></a>
### T3.2 — Teruskan sinyal cancel ke MCP
Bergantung pada: -
Sumber: [F5](PRD.md#f5), [TRD §3](TRD.md#s3)
Scope: `apps/server/src/services/mcp-tool-bridge.ts`, `apps/server/src/services/mcp-client-manager.ts`, `apps/server/src/services/mcp-service.ts`.
Di luar scope: batas deadline existing.
Acceptance criteria:
- `callTool` menerima `signal` dan meneruskan ke SDK.
- Fake MCP server menerima AbortError saat sinyal dipicu.
- Test: jalankan tool lambat, abort, assert cancel dipropagasi.
Verifikasi:
- `bun test apps/server/src/services/mcp-tool-bridge.test.ts`

<a id="t3-3"></a>
### T3.3 — Lease dan claim occurrence automation
Bergantung pada: -
Sumber: [F6](PRD.md#f6), [TRD §3](TRD.md#s3)
Scope: `apps/platform/automation/src/index.ts`, `packages/core/src/automation-worker.ts`, `apps/server/src/services/automation-runner.ts`, `packages/db/src/adapters/sqlite.ts`.
Di luar scope: webhook trigger dan manual run; tabel lease baru (tidak dibuat, mengikuti 001).
Acceptance criteria:
- Worker memanggil `acquire` sebelum scheduler start; bila gagal, berhenti.
- Dispatcher server memakai CAS `(automation_id, version, occurrence)` saat mencatat run.
- Dua worker tidak menghasilkan dua run untuk occurrence yang sama; test dispatch sekuensial.
- One-shot tetap menggunakan transaksi disable+insert run dari [001 F9](../001-remediasi-audit-prioritas/PRD.md#f9); tidak ada perubahan struktur lease untuk one-shot.
Verifikasi:
- `bun test packages/core/src/automation-worker.test.ts`

<a id="t3-4"></a>
### T3.4 — Validasi baris count updater
Bergantung pada: [001 Phase 5 T5.3](../001-remediasi-audit-prioritas/Plan%20-%20Phase%205.md#t5-3) (script recovery harus tersedia)
Sumber: [F7](PRD.md#f7), [TRD §3](TRD.md#s3)
Scope: `scripts/airin-updater.sh`.
Di luar scope: pipeline restore (sudah ada).
Acceptance criteria:
- `counts()` memanggil `docker exec` terpisah, memeriksa exit status, lalu mem-pipe ke sort.
- Output count dengan baris kurang dari jumlah tabel menghasilkan exit bukan nol.
- Fake docker exec gagal → upgrade berhenti, status `failed`.
- Script `scripts/test-updater-recovery.sh` dari 001 Phase 5 tetap berjalan; skenario count baru ditambahkan.
Verifikasi:
- `sh -n scripts/airin-updater.sh`
- `sh scripts/test-updater-recovery.sh` (skenario count)

<a id="t3-5"></a>
### T3.5 — Integrasi phase
Bergantung pada: [T3.1](#t3-1), [T3.2](#t3-2), [T3.3](#t3-3), [T3.4](#t3-4)
Sumber: [F4](PRD.md#f4), [F5](PRD.md#f5), [F6](PRD.md#f6), [F7](PRD.md#f7)
Scope: task phase.
Di luar scope: perubahan lain.
Acceptance criteria:
- Verifikasi task phase lulus.
Verifikasi:
- `bun test apps/server/src/services/ephemeral-session-store.test.ts apps/server/src/services/mcp-tool-bridge.test.ts packages/core/src/automation-worker.test.ts`
- `sh scripts/test-updater-recovery.sh`

## 6. Progress
<!-- PHASE-PROGRESS:START -->
Status phase: PENDING

| ID | Status | Review | Catatan |
|---|---|---|---|
| [T3.1](#t3-1) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T3.2](#t3-2) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T3.3](#t3-3) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T3.4](#t3-4) | PENDING | 0/3 | Menunggu `scripts/test-updater-recovery.sh` dari 001 Phase 5. |
| [T3.5](#t3-5) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
<!-- PHASE-PROGRESS:END -->
