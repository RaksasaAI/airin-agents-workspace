# Plan — Phase 3: Identitas dan data organisasi
Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [001-remediasi-audit-prioritas](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md), [UI-SPEC](UI-SPEC.md)

## 1. Tujuan phase
Fitur: [F3](PRD.md#f3), [F4](PRD.md#f4), [F7](PRD.md#f7)

Pertahankan hubungan organisasi, pemilik dan fakta saat migrasi atau penulisan bersamaan. Tidak mengubah tenancy provider.

## 2. Daftar task
| ID | Judul | Bergantung pada |
|---|---|---|
| [T3.1](#t3-1) | Hentikan pemberian owner admin saat migrasi Teams | - |
| [T3.2](#t3-2) | Tolak edit yang kalah terhadap transfer | - |
| [T3.3](#t3-3) | Pertahankan fakta berbeda saat add dan approve | - |
| [T3.4](#t3-4) | Bangun ulang konteks Teams tanpa hak warisan | [T3.1](#t3-1) |
| [T3.5](#t3-5) | Integrasi phase | [T3.2](#t3-2), [T3.3](#t3-3), [T3.4](#t3-4) |

## 3. Verifikasi phase
- `bun run --cwd apps/server build`
- `bun run --cwd packages/db build`
- `bun run check:ci`
- `bun test packages/db/src/migrate.test.ts apps/server/src/services/profile-service.test.ts apps/server/src/services/org-memory-service.test.ts`

Perintah dari root kecuali bila memakai --cwd; fixture disposable. Gate di atas ditambah semua Verifikasi task. Runner yang baru ditandai pada Catatan, bukan bukti lulus saat perencanaan.

## 4. Keputusan terbuka
| ID | Keputusan | Opsi | Rekomendasi | Alasan | Jawaban |
|---|---|---|---|---|---|
| P3-D1 | Owner Teams lama ambigu [T3.1](#t3-1), [T3.4](#t3-4) | Reset semua / verifikasi asal dan batasi hak sementara | Verifikasi asal | Nilai user_id sendiri bukan provenance | Disetujui: backup, preview dan koreksi terverifikasi; jangan kosongkan semua owner admin atau buang histori. Tolak hak pribadi/admin selama asal belum jelas. |

## 5. Detail task
<a id="t3-1"></a>
### T3.1 — Hentikan pemberian owner admin saat migrasi Teams
Bergantung pada: -
Sumber: [F3](PRD.md#f3), [TRD §3](TRD.md#s3), [TRD §4](TRD.md#s4), [TRD §9](TRD.md#s9)
Scope: `packages/db/src/migrate.ts`, `packages/db/src/migrate.test.ts`, modul maintenance DB untuk laporan/koreksi offline
Di luar scope: Tidak menghapus histori atau memilih owner manusia baru.
Acceptance criteria:
- Pada DB lama, Teams NULL tetap NULL; ID user terhapus jadi NULL; shared channel lain tetap aman dan fallback private non-Teams tetap seperti lama. Ulang migrasi menghasilkan data sama.
- Pada salinan offline, preview per session ID/org, bedakan mapping teams-thread terverifikasi dan sesi personal; backup → apply bersyarat nilai lama → hitung hasil. Unproven cukup dilaporkan, owner admin sah tidak terhapus. Tes fixture menunjukkan dua run maintenance tidak menduplikasi perubahan.
Verifikasi:
- `bun test packages/db/src/migrate.test.ts`
Catatan: Pakai pola applied_data_migrations; operator meninjau preview sebelum koreksi historis, bukan sebelum proteksi runtime aktif.

<a id="t3-2"></a>
### T3.2 — Tolak edit yang kalah terhadap transfer
Bergantung pada: -
Sumber: [F4](PRD.md#f4), [TRD §3](TRD.md#s3), [TRD §4](TRD.md#s4), [TRD §5](TRD.md#s5)
Scope: `apps/server/src/services/automation-service.ts`, `packages/db/src/{automation-store.ts,types.ts,adapters/sqlite.ts}`, route `apps/server/src/http/routes/automations.ts` dan tes
Di luar scope: Perubahan ACL umum atau schema version baru (version sudah ada).
Acceptance criteria:
- Pause edit A pada v4, transfer profil A→B, resume: 409, org B/nonaktif/versi baru dan secret yang seharusnya tetap utuh. Jangan lakukan upsert ketika row hilang. Dua edit v4 hanya satu commit.
- Cek profil tujuan dan kepemilikan di transaksi write, jangan hanya di pengecekan pra-await; pisahkan transfer increment version automation dari tabel lain tanpa kolom tersebut. Request org asing tanpa read awal tetap 404. Notifikasi setelah commit saja.
Verifikasi:
- `bun test apps/server/src/services/profile-service.test.ts apps/server/src/services/automation.test.ts apps/server/src/http/routes/automations.test.ts`
Catatan: Pertahankan grant runAsUserId dan perubahan webhook secret sebagai bagian commit konsisten.

<a id="t3-3"></a>
### T3.3 — Pertahankan fakta berbeda saat add dan approve
Bergantung pada: -
Sumber: [F7](PRD.md#f7), [TRD §3](TRD.md#s3), [TRD §8](TRD.md#s8), [TRD §9](TRD.md#s9)
Scope: `packages/core/src/soul/org-memory.ts`, tes core, `apps/server/src/services/org-memory-service.test.ts` dan tes route
Di luar scope: Tidak menambah ID fakta/automated semantic replacement baru.
Acceptance criteria:
- Fixture Alice/Bob dalam add langsung, pin dan approve: dua fakta tetap ada. Exact dedup memakai normalisasi existing termasuk whitespace. Persetujuan berulang tidak membuat entri ketiga.
- Dua add berurutan atau concurrent dalam org A tidak menimpa subjek berbeda; isi org B tidak berubah; edit/delete eksplisit tetap bekerja pada targetnya, history dan arsip mengikuti batas kapasitas seperti lama.
Verifikasi:
- `bun test packages/core/src/soul/org-memory.test.ts apps/server/src/services/org-memory-service.test.ts apps/server/src/http/routes/org-memory.test.ts`
Catatan: Buang helper overlap bila tidak lagi dipakai. Reuse locked(orgId)/commitMemory, jangan ubah aturan eviksi normal.

<a id="t3-4"></a>
### T3.4 — Bangun ulang konteks Teams tanpa hak warisan
Bergantung pada: [T3.1](#t3-1)
Sumber: [F3](PRD.md#f3), [TRD §3](TRD.md#s3), [TRD §4](TRD.md#s4), [TRD §9](TRD.md#s9)
Scope: `apps/server/src/services/{session-runtime,agent-service}.ts`, `apps/platform/teams/src/chat-handler.ts` bila diperlukan untuk klasifikasi, tes runtime/channel
Di luar scope: Bukan perubahan izin user yang memang terverifikasi di private channel lain.
Acceptance criteria:
- Fresh build, cache invalidation dan reload record Teams shared/ambigu tidak menggunakan userId, isPlatformAdmin, akun alat atau role admin lama. Record personal dengan bukti sah mempertahankan akses yang benar, tidak menebak dari user_id saja.
- Sesi lama yang belum ditinjau tidak memberi hak pribadi meski DB masih menyimpan owner; dua org dengan profil berbeda tidak bertukar tool context.
Verifikasi:
- `bun test apps/server/src/services/session-runtime.test.ts apps/platform/teams/src/chat-handler.channel.test.ts`
Catatan: Periksa execution context akhir, bukan hanya pluginOrgRole yang sudah dipaksa member.

<a id="t3-5"></a>
### T3.5 — Integrasi phase
Bergantung pada: [T3.2](#t3-2), [T3.3](#t3-3), [T3.4](#t3-4)
Sumber: [F3](PRD.md#f3), [F4](PRD.md#f4), [F7](PRD.md#f7), [TRD §8](TRD.md#s8), [TRD §11](TRD.md#s11)
Scope: Fixture lintas batas di `apps/server/src/services/{session-runtime,profile-service,org-memory-service}.test.ts`, `packages/db/src/migrate.test.ts`
Di luar scope: Tanpa bot Teams live atau perubahan UI.
Acceptance criteria:
- Buka DB fixture legacy dua org, migrasikan, rebuild Teams, periksa hak alat efektif; tidak ada hak admin warisan. Transfer profil sementara editor tertahan dan baca hasil dari kedua scope: yang lama tidak melihat mutasi, yang baru nonaktif.
- Simpan fakta Alice lalu approve Bob lewat service, buka ulang memory dari disk: dua fakta A, data B utuh; audit/history tidak berubah pada replay.
Verifikasi:
- `bun test apps/server/src/services/session-runtime.test.ts apps/server/src/services/profile-service.test.ts apps/server/src/services/org-memory-service.test.ts packages/db/src/migrate.test.ts`
Catatan: Gunakan adapter SQLite dan FS temp nyata, bukan assertion bentuk query.


## 6. Progress
<!-- PHASE-PROGRESS:START -->
Status phase: PENDING

| ID | Status | Review | Catatan |
|---|---|---|---|
| [T3.1](#t3-1) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T3.2](#t3-2) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T3.3](#t3-3) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T3.4](#t3-4) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T3.5](#t3-5) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
<!-- PHASE-PROGRESS:END -->
