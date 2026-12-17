# Plan — Phase 4: Pengingat tahan gangguan
Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [001-remediasi-audit-prioritas](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md), [UI-SPEC](UI-SPEC.md)

## 1. Tujuan phase
Fitur: [F8](PRD.md#f8), [F9](PRD.md#f9)

Setelah [Plan - Phase 3](<Plan - Phase 3.md>), gunakan version/ownership yang sama untuk jadwal, recovery dan penulisan run. Poll tetap sumber kebenaran ketika hint hilang.

## 2. Daftar task
| ID | Judul | Bergantung pada |
|---|---|---|
| [T4.1](#t4-1) | Klaim runAt dan catat run dalam satu commit | - |
| [T4.2](#t4-2) | Ambil kembali occurrence yang belum ditangani | [T4.1](#t4-1) |
| [T4.3](#t4-3) | Bangunkan worker saat jadwal berubah | [T4.2](#t4-2) |
| [T4.4](#t4-4) | Integrasi phase | [T4.1](#t4-1), [T4.2](#t4-2), [T4.3](#t4-3) |

## 3. Verifikasi phase
- `bun run --cwd apps/platform/automation build`
- `bun run --cwd apps/server build`
- `bun run check:ci`
- `bun test packages/core/src/automation-scheduler.test.ts apps/server/src/services/automation.test.ts apps/server/src/http/routes/internal-automations.test.ts`

Perintah dari root kecuali bila memakai --cwd; fixture disposable. Gate di atas ditambah semua Verifikasi task. Runner yang baru ditandai pada Catatan, bukan bukti lulus saat perencanaan.

## 4. Keputusan terbuka
| ID | Keputusan | Opsi | Rekomendasi | Alasan | Jawaban |
|---|---|---|---|---|---|
| P4-D1 | Masa tangkap dan batch [T4.1](#t4-1), [T4.2](#t4-2), [T4.4](#t4-4) | Semua unclaimed / 1 jam + missed tercatat | Semua yang masih layak, maksimal 10/batch | Interval worker bisa melebihi grace tetap | Disetujui: tanpa cutoff usia; validasi ulang pada klaim, tanpa replay. Risiko reminder yang sangat terlambat tidak lagi berguna diterima. |

## 5. Detail task
<a id="t4-1"></a>
### T4.1 — Klaim runAt dan catat run dalam satu commit
Bergantung pada: -
Sumber: [F9](PRD.md#f9), [TRD §4](TRD.md#s4), [TRD §5](TRD.md#s5), [TRD §9](TRD.md#s9)
Scope: `packages/db/src/{types.ts,adapters/sqlite.ts,automation-store.ts}`, `apps/server/src/services/{automation-service,automation-runner}.ts` dan tes
Di luar scope: Tidak menambah lease cron atau mengulang side-effect eksternal.
Acceptance criteria:
- CAS id/org/profile/enabled/version/occurrence: update dan insert run di transaksi SQLite sinkron. Gagal insert → tidak ada run dan enabled true. Dua dispatch/ACK hilang → tepat satu run, disabled, version maju.
- Saat klaim, validasi ulang izin eksekusi, status org dan profil, enabled, version dan occurrence; timer usang setelah transfer atau reschedule tidak bisa mengklaim. Manual runAt tetap konsisten; cron/webhook retain claim/release existing. Tidak menahan transaksi saat menjalankan tool.
Verifikasi:
- `bun test apps/server/src/services/automation.test.ts apps/server/src/http/routes/internal-automations.test.ts`
Catatan: Pakai CAS [T3.2](<Plan - Phase 3.md#t3-2>); injeksi kegagalan DB nyata, bukan mock no-op transaction.

<a id="t4-2"></a>
### T4.2 — Ambil kembali occurrence yang belum ditangani
Bergantung pada: [T4.1](#t4-1)
Sumber: [F8](PRD.md#f8), [F9](PRD.md#f9), [TRD §5](TRD.md#s5), [TRD §7](TRD.md#s7), [TRD §9](TRD.md#s9)
Scope: `packages/core/src/{automation-scheduler,automation-validate}.ts`, kontrak jadwal core/client, `apps/server/src/http/routes/internal-automations.ts`, adapter dispatch worker dan tes
Di luar scope: Jadwal cron lama, interval per-org, dan HA di luar scope.
Acceptance criteria:
- Poll normal: `runAt` 10:01 dikirim sekali saat poll 10:05, offset +07:00 sama dengan UTC ekuivalen. Saat startup setelah outage, 11 reminder aktif, layak dan belum diklaim yang terlambat dua jam diproses 10 lalu 1. Jangan terapkan cutoff usia di list server maupun scheduler. Cek ulang izin eksekusi, status dan scope org/profil, enabled, versi dan occurrence pada klaim; jadwal usang atau org arsip/asing tidak dieksekusi.
- Dispatch membawa version/runAt sampai runner; response gagal sementara membersihkan marker untuk retry pada poll berikut, skip terminal/ack duplikat tidak mengulang kerja. Reload lama setelah reload baru tidak menghidupkan timer obsolete.
Verifikasi:
- `bun test packages/core/src/automation-validate.test.ts packages/core/src/automation-scheduler.test.ts apps/server/src/http/routes/internal-automations.test.ts apps/platform/automation/src/scheduler.test.ts`
Catatan: Gunakan clock terkontrol, jangan tidur selama interval poll produksi. Kode saat ini memberi grace 60 detik; perubahan panduan saat integrasi harus membedakan kondisi lama ini dari kebijakan baru.

<a id="t4-3"></a>
### T4.3 — Bangunkan worker saat jadwal berubah
Bergantung pada: [T4.2](#t4-2)
Sumber: [F8](PRD.md#f8), [TRD §3](TRD.md#s3), [TRD §7](TRD.md#s7), [TRD §9](TRD.md#s9)
Scope: `apps/server/src/index.ts`, `packages/core/src/automation-worker.ts`, `apps/platform/automation/src/{index,scheduler}.ts`, tes worker
Di luar scope: Tidak menambah broker, proses, atau mengurangi interval poll global.
Acceptance criteria:
- Server setelah commit mengganti marker di direktori worker; worker terpisah menerima hint dan reload ≤2 detik saat idle. 20 hint overlapping digabung, satu reload in-flight dan paling banyak satu susulan untuk state terakhir; tidak mengamati heartbeat sendiri.
- Tidak ada worker saat submit atau notifikasi hilang/gagal → hasil save tetap sukses dan startup/poll menemukan jadwal. Stop membersihkan watcher/timer, restart tidak kehilangan data. Tidak menulis credential ke marker.
Verifikasi:
- `bun test apps/platform/automation/src/scheduler.test.ts packages/core/src/automation-worker.test.ts`
Catatan: Gunakan getAutomationConfigDir; callback dalam proses saja tidak bisa membangunkan proses PM2 lain.

<a id="t4-4"></a>
### T4.4 — Integrasi phase
Bergantung pada: [T4.1](#t4-1), [T4.2](#t4-2), [T4.3](#t4-3)
Sumber: [F8](PRD.md#f8), [F9](PRD.md#f9), [TRD §5](TRD.md#s5), [TRD §9](TRD.md#s9), [TRD §11](TRD.md#s11)
Scope: `apps/server/src/http/routes/internal-automations.test.ts`, `apps/platform/automation/src/scheduler.test.ts`, fixture clock/SQLite bersama, `docs/panduan-pengguna/10-otomasi-dan-workflow.md`
Di luar scope: Worker HA dan pengiriman eksternal live.
Acceptance criteria:
- Dari create lewat HTTP sampai list/dispatch token lokal→row run: buat tepat sesudah poll dengan due +1 menit; hilangkan hint, maju ke +5 menit, inject failure insert, poll berikut berhasil. Tepat satu run dan disabled, juga setelah restart worker dan duplicate request.
- Restart setelah outage dua jam: 11 reminder layak menghasilkan 10 lalu 1 run baru; occurrence lain yang sudah diklaim tetap satu run. Cabut izin, arsipkan org/nonaktifkan profil, disable, transfer, dan ubah waktu pada fixture terpisah antara list dan klaim: nol run baru dari snapshot lama. Request tanpa token lokal dan org yang salah ditolak.
- Selaraskan panduan saat implementasi: jelaskan catch-up tanpa batas usia, maksimum 10 per batch, tidak ada replay dan risiko hasil yang sudah tidak relevan. Tinjau teks secara manual; tes integrasi memverifikasi perilakunya, bukan redaksi panduan.
Verifikasi:
- `bun test apps/server/src/http/routes/internal-automations.test.ts apps/platform/automation/src/scheduler.test.ts apps/server/src/services/automation.test.ts`
Catatan: Jangan mengukur latensi dengan menunggu lima menit; timer terkendali dan local transport.


## 6. Progress
<!-- PHASE-PROGRESS:START -->
Status phase: PENDING

| ID | Status | Review | Catatan |
|---|---|---|---|
| [T4.1](#t4-1) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T4.2](#t4-2) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T4.3](#t4-3) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T4.4](#t4-4) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
<!-- PHASE-PROGRESS:END -->
