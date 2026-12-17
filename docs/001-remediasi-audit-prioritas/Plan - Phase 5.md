# Plan — Phase 5: Koneksi dan updater
Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [001-remediasi-audit-prioritas](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md), [UI-SPEC](UI-SPEC.md)

## 1. Tujuan phase
Fitur: [F5](PRD.md#f5), [F11](PRD.md#f11), [F6](PRD.md#f6)

Batasi tujuan MCP dan perintah updater. Pada updater opsional, rollback dan restore otomatis harus gagal tertutup serta mempertahankan jalan pemulihan.

## 2. Daftar task
| ID | Judul | Bergantung pada |
|---|---|---|
| [T5.1](#t5-1) | Periksa setiap tujuan redirect MCP | - |
| [T5.2](#t5-2) | Batasi grammar permintaan updater dan nama backup | - |
| [T5.3](#t5-3) | Pulihkan arsip tervalidasi tanpa start parsial | [T5.2](#t5-2) |
| [T5.4](#t5-4) | Integrasi phase | [T5.1](#t5-1), [T5.3](#t5-3) |

## 3. Verifikasi phase
- `bun run --cwd apps/server build`
- `bun run check:ci`
- `sh -n scripts/airin-updater.sh`
- `bun test apps/server/src/services/mcp-fetch.test.ts`
- `sh scripts/test-updater-recovery.sh`

Perintah dari root kecuali bila memakai --cwd; fixture disposable. Gate di atas ditambah semua Verifikasi task. Runner yang baru ditandai pada Catatan, bukan bukti lulus saat perencanaan.

## 4. Keputusan terbuka
| ID | Keputusan | Opsi | Rekomendasi | Alasan | Jawaban |
|---|---|---|---|---|---|
| P5-D1 | Harness updater [T5.2](#t5-2), [T5.3](#t5-3) | POSIX shell / Bun | Shell dengan adapter Docker lokal | Tidak memerlukan daemon privileged; sesuai interpreter produksi | Disetujui: POSIX sh terisolasi dengan adapter Docker tiruan dan berkas temporer nyata, tanpa socket host. |

## 5. Detail task
<a id="t5-1"></a>
### T5.1 — Periksa setiap tujuan redirect MCP
Bergantung pada: -
Sumber: [F5](PRD.md#f5), [TRD §3](TRD.md#s3), [TRD §5](TRD.md#s5), [TRD §9](TRD.md#s9)
Scope: `apps/server/src/services/mcp-fetch.ts`, `apps/server/src/services/{mcp-fetch,mcp-oauth}.test.ts`
Di luar scope: Tidak mengubah allowlist lokal, runner stdio atau membangun scanner jaringan.
Acceptance criteria:
- Transport terisolasi mencatat hanya tujuan yang diizinkan; DNS fixture IPv4/IPv6 link-local pada keputusan policy ditolak sebelum I/O. Loopback/private yang dikonfigurasi tetap dapat digunakan. Rantai relatif dalam batas 8 berhasil, loop/batas +1 gagal.
- Uji 303, 301/302 POST, 307/308 replayable, Request dan signal abort; lintas origin tidak membawa Authorization/Cookie/body sensitif. Location invalid/protokol non-HTTP atau stream tidak replayable gagal aman; lepas respons tiap hop. Tidak mengakses layanan metadata nyata.
Verifikasi:
- `bun test apps/server/src/services/mcp-fetch.test.ts apps/server/src/services/mcp-oauth.test.ts`
Catatan: Gunakan assertNotLinkLocal pada tiap tujuan dan fetch manual; tidak mereproduksi serangan pada host.

<a id="t5-2"></a>
### T5.2 — Batasi grammar permintaan updater dan nama backup
Bergantung pada: -
Sumber: [F11](PRD.md#f11), [TRD §3](TRD.md#s3), [TRD §5](TRD.md#s5), [TRD §8](TRD.md#s8)
Scope: `scripts/airin-updater.sh`, `scripts/test-updater-validation.sh` (baru)
Di luar scope: Tidak mengubah API atau hak mount socket Compose.
Acceptance criteria:
- Hanya tepat satu aksi upgrade/rollback dan versi numerik tiga bagian; input tak dikenal/lebih dari satu baris/field ekstra gagal sebelum operasi Docker terkait request dan status tetap JSON valid tanpa echo input. Fixture valid sampai ke adapter test.
- Basename archive harus cocok versi tervalidasi dan timestamp, bukan direktori/link. Perintah shell statis, semua nilai sebagai argumen data. Tidak ada operasi pada path lain; uji bentuk invalid abstrak dengan fake adapter, bukan payload eksekusi.
Verifikasi:
- `sh -n scripts/airin-updater.sh`
- `sh scripts/test-updater-validation.sh`
Catatan: Perintah harness baru dibuat task ini. Bedakan inspect startup dari Docker yang dipicu request; tak perlu socket asli.

<a id="t5-3"></a>
### T5.3 — Pulihkan arsip tervalidasi tanpa start parsial
Bergantung pada: [T5.2](#t5-2)
Sumber: [F6](PRD.md#f6), [TRD §3](TRD.md#s3), [TRD §4](TRD.md#s4), [TRD §9](TRD.md#s9)
Scope: `scripts/airin-updater.sh`, `scripts/test-updater-recovery.sh` (baru), konfigurasi Compose terkait bila diperlukan untuk interlock startup
Di luar scope: Tidak mengubah format archive atau mengganti engine Docker.
Acceptance criteria:
- Stage ekstraksi nyata di area privat dengan kuota, cek exit semua tahap, path aman, database SQLite sehat dan inventaris file/checksum sumber vs hasil; arsip missing/corrupt/out-of-space tidak menyentuh data live. Simpan snapshot lama tervalidasi offline sebelum promotion.
- Promosi gagal setelah sebagian copy → jangan start/prune, recovery copy utuh; penanda durable dan interlock cegah proses boot otomatis membaca data parsial. Restore otomatis maupun rollback manual hanya melapor rolled_back/done setelah verifikasi isi terpasang dan health versi benar; error recovery sekunder tetap failed. Restart di setiap batas tahap diuji.
Verifikasi:
- `sh scripts/test-updater-recovery.sh`
- `sh scripts/test-updater-validation.sh`
Catatan: Harness recovery baru dibuat task ini: jalankan fungsi/dispatch shell produksi dengan fake Docker dan file temp nyata; periksa byte hasil dan urutan start/prune, bukan exit status saja.

<a id="t5-4"></a>
### T5.4 — Integrasi phase
Bergantung pada: [T5.1](#t5-1), [T5.3](#t5-3)
Sumber: [F5](PRD.md#f5), [F6](PRD.md#f6), [F11](PRD.md#f11), [TRD §5](TRD.md#s5), [TRD §9](TRD.md#s9), [TRD §11](TRD.md#s11)
Scope: Skenario transport di `apps/server/src/services/mcp-fetch.test.ts`, lifecycle request/status pada `scripts/test-updater-recovery.sh`
Di luar scope: Tidak menyalakan Compose atau MCP remote asli.
Acceptance criteria:
- Jalur transport MCP yang sama dengan caller OAuth menerima redirect lokal yang diizinkan dan membatalkan koneksi lain sesuai policy. Tidak ada credential berpindah origin.
- Jalankan alur file request → dispatch → snapshot → stage → restore → status untuk upgrade yang gagal dan rollback manual, cek checksum fixture, versi, status akhir, serta tersedianya salinan baik. Input invalid dan disk penuh tidak memulai container data parsial.
Verifikasi:
- `bun test apps/server/src/services/mcp-fetch.test.ts apps/server/src/services/mcp-oauth.test.ts`
- `sh scripts/test-updater-validation.sh`
- `sh scripts/test-updater-recovery.sh`
Catatan: Kedua harness dari [T5.2](#t5-2)/[T5.3](#t5-3); artefak hanya fixture lokal disposable.


## 6. Progress
<!-- PHASE-PROGRESS:START -->
Status phase: PENDING

| ID | Status | Review | Catatan |
|---|---|---|---|
| [T5.1](#t5-1) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T5.2](#t5-2) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T5.3](#t5-3) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T5.4](#t5-4) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
<!-- PHASE-PROGRESS:END -->
