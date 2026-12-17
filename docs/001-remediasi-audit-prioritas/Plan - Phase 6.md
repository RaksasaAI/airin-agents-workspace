# Plan — Phase 6: Ekspor berbatas
Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [001-remediasi-audit-prioritas](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md), [UI-SPEC](UI-SPEC.md)

## 1. Tujuan phase
Fitur: [F10](PRD.md#f10)

Ubah biaya ekspor user/org dari ukuran seluruh tenant menjadi biaya page, chunk dan metadata terikat. Pertahankan isi scope lama; bukan membuat fitur import scoped.

## 2. Daftar task
| ID | Judul | Bergantung pada |
|---|---|---|
| [T6.1](#t6-1) | Baca data ekspor per halaman dalam scope | - |
| [T6.2](#t6-2) | Tulis ZIP scoped ke berkas dengan budget | [T6.1](#t6-1) |
| [T6.3](#t6-3) | Kirim unduhan dengan cleanup pada semua terminal state | [T6.2](#t6-2) |
| [T6.4](#t6-4) | Integrasi phase | [T6.3](#t6-3) |

## 3. Verifikasi phase
- `bun run --cwd apps/server build`
- `bun run --cwd packages/db build`
- `bun run check:ci`
- `bun test apps/server/src/services/data-portability.test.ts apps/server/src/http/routes/data-portability.test.ts`

Perintah dari root kecuali bila memakai --cwd; fixture disposable. Gate di atas ditambah semua Verifikasi task. Runner yang baru ditandai pada Catatan, bukan bukti lulus saat perencanaan.

## 4. Keputusan terbuka
| ID | Keputusan | Opsi | Rekomendasi | Alasan | Jawaban |
|---|---|---|---|---|---|
| P6-D1 | Batas byte/entri [T6.2](#t6-2), [T6.3](#t6-3) | Reuse budget export full / env khusus scoped | Reuse limit portability | Sudah mencakup ZIP32, ukuran entri dan total expanded | Disetujui: limit existing, satu ekspor scoped per instalasi, baca per halaman, ZIP berbasis berkas; ukur RSS terhadap batas 512 MB, bukan klaim lulus. |

## 5. Detail task
<a id="t6-1"></a>
### T6.1 — Baca data ekspor per halaman dalam scope
Bergantung pada: -
Sumber: [F10](PRD.md#f10), [TRD §4](TRD.md#s4), [TRD §7](TRD.md#s7), [TRD §9](TRD.md#s9)
Scope: `packages/db/src/{types.ts,adapters/sqlite.ts}`, pembaca metadata artefak/profil, tes SQLite dan `apps/server/src/services/data-portability.test.ts`
Di luar scope: Tidak menambah cache global atau memakai listSessions seluruh instalasi.
Acceptance criteria:
- Page 100 dengan sort key stabil termasuk tie-breaker: sesi/pesan/lampiran, profile/artifact, membership, automation/workflow run dan step lengkap untuk scope. Uji 201 row dengan timestamp sama → 3 page, 0 hilang/duplikat, tidak ada data asing.
- Mutasi bersamaan tidak mencampur snapshot/tenant. Baca kolom yang diperlukan saja, batasi panjang row/entry sebelum materialisasi; jangan pindahkan Number.MAX_SAFE_INTEGER ke helper lain. Verifikasi plan indeks dan operasional banyak profil di org kecil.
Verifikasi:
- `bun test apps/server/src/services/data-portability.test.ts`
Catatan: Tambah tes perilaku dengan adapter SQLite nyata dan instrumentasi ukuran page, bukan string SQL.

<a id="t6-2"></a>
### T6.2 — Tulis ZIP scoped ke berkas dengan budget
Bergantung pada: [T6.1](#t6-1)
Sumber: [F10](PRD.md#f10), [TRD §3](TRD.md#s3), [TRD §4](TRD.md#s4), [TRD §7](TRD.md#s7)
Scope: `apps/server/src/services/data-portability.ts`, reader file attachment/artifact dan tes portability
Di luar scope: Tanpa perubahan format manifest, full backup atau importer; jangan memasukkan managed secret.
Acceptance criteria:
- Manifest JSON disusun inkremental, metadata/entries dibatasi, bytes file dibaca chunk 64 KiB ke ZIP file-backed; fixture nested runs/steps, attachment hilang (path null bila aturan lama demikian), file, soul/profile dan histori tetap setara isi lama. Dua tipe manifest dan nama file tetap.
- Jangan buffer satu file besar/semua JSON. Limit entries/actual bytes/entry/archive dan disk staging termasuk spool: batas persis lulus, +1 byte/entri ditolak sebelum publish. File berubah saat dibaca → gagal aman, orphan dibersihkan; traversal/symlink tidak memperluas scope.
Verifikasi:
- `bun test apps/server/src/services/data-portability.test.ts`
Catatan: Adaptasi pola writeExportArchive/fflate dari full export, bukan zipSync atau mengambil seluruh salinan platform.

<a id="t6-3"></a>
### T6.3 — Kirim unduhan dengan cleanup pada semua terminal state
Bergantung pada: [T6.2](#t6-2)
Sumber: [F10](PRD.md#f10), [TRD §5](TRD.md#s5), [TRD §7](TRD.md#s7), [TRD §9](TRD.md#s9)
Scope: `apps/server/src/http/routes/data-portability.ts`, service caller scoped, tes route dan startup cleanup export temp
Di luar scope: Tidak menambah route publik, perubahan UI atau endpoint restore scoped.
Acceptance criteria:
- GET platform-admin menghasilkan ZIP utuh dari file, MIME dan filename lama; non-admin ditolak sebelum staging. Unknown 404; quota 413; satu job aktif, request kedua 409; tak ada header sukses bila staging gagal. Cleanup EOF, cancel, deadline, gagal IO dan startup setelah crash.
- Slot meliputi pengiriman file, dilepas tepat sekali. Dalam dua org/user fixture, cancel download A tidak menghapus arsip aktif lain; stale orphan hanya prefix/direktori milik exporter, bukan data operator.
Verifikasi:
- `bun test apps/server/src/http/routes/data-portability.test.ts apps/server/src/services/data-portability.test.ts`
Catatan: Gunakan pola respons stream file full export, termasuk signal/deadline yang menutup file descriptor.

<a id="t6-4"></a>
### T6.4 — Integrasi phase
Bergantung pada: [T6.3](#t6-3)
Sumber: [F10](PRD.md#f10), [TRD §7](TRD.md#s7), [TRD §9](TRD.md#s9), [TRD §11](TRD.md#s11)
Scope: `apps/server/src/http/routes/data-portability.test.ts`, `apps/server/src/services/data-portability.test.ts`, `scripts/check-scoped-export-rss.ts` (baru)
Di luar scope: Tidak mengukur pada basis data pelanggan; tidak menyatakan target RAM tercapai tanpa angka.
Acceptance criteria:
- Unduh dua ZIP melalui GET pada fixture lintas-org dengan user multi-org, buka ZIP dan bandingkan manifest serta hash semua file dengan hasil yang diharapkan. Pastikan tidak ada password/hash/secret yang tidak termasuk kontrak; full export tetap berfungsi.
- Harness ukur idle/peak RSS proses server + worker fixture dan penggunaan disk sementara saat 1 ekspor, pelanggan kecil vs sampel file sintetis streaming (mis. 8 dan 64 MiB, data disk dibuat bertahap), page/chunk max dicatat. Hentikan dan catat gagal bila melampaui 512 MB, file temp bocor, atau bytes penuh bertumbuh di heap. Ulang cancel dan quota rendah. Jangan ekstrapolasi hasil sampel menjadi jaminan kapasitas produksi.
Verifikasi:
- `bun test apps/server/src/services/data-portability.test.ts apps/server/src/http/routes/data-portability.test.ts`
- `bun run scripts/check-scoped-export-rss.ts`
Catatan: Perintah RSS baru dibuat task ini; catat OS/runtime, fixture, baseline dan peak terukur, bandingkan dengan ceiling instalasi. Fixture isolasi memakai AIRIN_CONFIG_DIR temp.


## 6. Progress
<!-- PHASE-PROGRESS:START -->
Status phase: PENDING

| ID | Status | Review | Catatan |
|---|---|---|---|
| [T6.1](#t6-1) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T6.2](#t6-2) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T6.3](#t6-3) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T6.4](#t6-4) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
<!-- PHASE-PROGRESS:END -->
