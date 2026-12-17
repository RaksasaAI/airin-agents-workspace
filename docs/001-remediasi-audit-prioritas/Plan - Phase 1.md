# Plan — Phase 1: Key provider
Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [001-remediasi-audit-prioritas](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md), [UI-SPEC](UI-SPEC.md)

## 1. Tujuan phase
Fitur: [F12](PRD.md#f12)

Admin dapat menambah provider, memilih default dan mengedit key pada instance yang sama. Independen dari kebijakan tenant. Sebelum kode pada phase mana pun, maintainer menetapkan aturan kontribusi sesuai [TRD §2](TRD.md#s2).

## 2. Daftar task
| ID | Judul | Bergantung pada |
|---|---|---|
| [T1.1](#t1-1) | Pilih sumber key efektif per instance | - |
| [T1.2](#t1-2) | Pakai sumber yang sama untuk write, status dan runtime | [T1.1](#t1-1) |
| [T1.3](#t1-3) | Simpan dan perbaiki key dari kartu provider | [T1.2](#t1-2) |
| [T1.4](#t1-4) | Integrasi phase | [T1.3](#t1-3) |

## 3. Verifikasi phase
- `bun run --cwd apps/server build`
- `bun run --cwd apps/web build`
- `bun run check:ci`
- `bun test apps/server/src/services/agent-service-provider.test.ts`

Perintah dari root kecuali bila memakai --cwd; fixture disposable. Gate di atas ditambah semua Verifikasi task. Runner yang baru ditandai pada Catatan, bukan bukti lulus saat perencanaan.

## 4. Keputusan terbuka
| ID | Keputusan | Opsi | Rekomendasi | Alasan | Jawaban |
|---|---|---|---|---|---|
| P1-D1 | Prioritas pada upgrade [T1.1](#t1-1), [T1.2](#t1-2), [T1.3](#t1-3), [T1.4](#t1-4) | Langsung / legacy eksplisit | Legacy eksplisit | Hindari aktivasi ciphertext lama tanpa persetujuan | Disetujui: pertahankan env tipe efektif pada konflik lama sampai admin memilih Settings; pemilihan default bukan persetujuan mengganti key. |
| P1-D2 | Selector builtin [T1.3](#t1-3) | Duplikat / edit existing | Edit existing | Memisahkan kebijakan form dari resolver | Disetujui: edit key pada builtin yang ada, bukan membuat duplikat atau mewajibkan hapus. |

## 5. Detail task
<a id="t1-1"></a>
### T1.1 — Pilih sumber key efektif per instance
Bergantung pada: -
Sumber: [F12](PRD.md#f12), [TRD §3](TRD.md#s3), [TRD §4](TRD.md#s4), [TRD §8](TRD.md#s8)
Scope: `apps/server/src/services/managed-secrets.ts`, `packages/db/src/{migrate.ts,adapters/sqlite.ts,types.ts}`, `packages/db/sql/schema.sql` dan tes terkait
Di luar scope: Resolver tool, mail, Composio dan per-org keys.
Acceptance criteria:
- Untuk row baru, instance env menang atas DB; Settings menang atas env tipe; tanpa keduanya gunakan fallback atau missing. Direct dan _FILE, var tanpa mapping, keyless, bad master key tercakup. Simpan dua key berbeda dengan scope global/provider ID berbeda.
- Fixture lama dengan env tipe efektif + ciphertext: dua startup mempertahankan sumber dan satu penanda tanpa mengubah ID provider. Tanpa env tipe maupun env instance, sumber menjadi missing, bukan ciphertext. Memilih Settings secara eksplisit menghapus penanda dan mengaktifkan key tersimpan setelah restart. Jangan tandai instance dengan env khusus yang efektif, row tanpa ciphertext, atau instalasi baru. Tidak ada plaintext dalam config/row dump, error, atau audit.
Verifikasi:
- `bun test apps/server/src/services/managed-secrets.test.ts packages/db/src/migrate.test.ts`
Catatan: Gunakan API enkripsi dan peta nama existing; jangan menebak owner dari tipe provider saja.

<a id="t1-2"></a>
### T1.2 — Pakai sumber yang sama untuk write, status dan runtime
Bergantung pada: [T1.1](#t1-1)
Sumber: [F12](PRD.md#f12), [TRD §3](TRD.md#s3), [TRD §5](TRD.md#s5), [TRD §9](TRD.md#s9)
Scope: `apps/server/src/services/agent-service.ts`, `apps/server/src/http/routes/models.ts`, kontrak provider `packages/core`, caller `packages/client` dan tes provider
Di luar scope: Default policy provider lain dan duplikasi builtin pada UI.
Acceptance criteria:
- GET dan model request lokal menunjukkan key efektif yang sama sebelum/sesudah reload; create tanpa key, set, use-stored, clear, validate, discovery dan chat konsisten. PUT instance lock 409 berisi nama variabel aktual saja; type fallback writable. Non-admin 403.
- Pada API, dua OpenAI bertipe sama berbeda ID memakai credential masing-masing; OpenRouter dengan OPENROUTER_API_KEY tetap menerima typed key. Pada konflik lama, GET dan runtime sama-sama memakai env tipe; memilih default tidak mengubah sumber. Setelah env hilang, GET menyatakan missing dan tidak ada request memakai ciphertext; use-stored eksplisit mengaktifkannya tanpa mengubah default. Cache direfresh untuk kerja baru tanpa mereset request in-flight. Gagal validasi mempertahankan key sebelumnya.
Verifikasi:
- `bun test apps/server/src/services/agent-service-provider.test.ts apps/server/src/services/managed-secrets.test.ts packages/core/src/provider-resolution.test.ts`
Catatan: Transport uji memeriksa identitas key sintetis, bukan memanggil model live.

<a id="t1-3"></a>
### T1.3 — Simpan dan perbaiki key dari kartu provider
Bergantung pada: [T1.2](#t1-2)
Sumber: [F12](PRD.md#f12), [TRD §5](TRD.md#s5), [TRD §6](TRD.md#s6), [UI1](UI-SPEC.md#ui1)
Scope: `apps/web/src/hooks/{use-app-queries,use-provider-setup-form}.ts`, `apps/web/src/components/settings/` (kartu/dialog instance), tes hook/dialog, `scripts/check-audit-ui.ts`
Di luar scope: Tidak membuka duplikasi builtin dan tidak mengubah tampilan akun non-admin.
Acceptance criteria:
- Mobile satu kolom; desktop sumber dan aksi di kartu. Button/Input/dialog membedakan loading, empty, missing, saved, fallback editable dan lock readonly. Retry PUT 409 ke ID sama tanpa DELETE/POST ulang; refresh daftar walau POST saja berhasil, hindari default offline mengganti default valid pada kegagalan lain.
- Tambah OpenRouter bila belum ada, edit key instance lama bila sudah ada tanpa DELETE/POST metadata. Dengan A/B, pindahkan badge Default ke B dan reload; request ditolak mempertahankan badge server. Pada instance legacy, badge Default tidak mengubah “Using deployment key”; env tipe hilang → “Not configured”, bukan “Settings”. Hanya “Use Settings key” atau simpan key baru yang sukses menampilkan “Settings”; lock instance tidak menawarkan aksi ini. Screenshot desktop/mobile untuk state [UI1](UI-SPEC.md#ui1). Cancel/key invalid tidak bocor ke storage atau screenshot; Enter dua kali tidak menduplikasi provider.
Verifikasi:
- `bun run --cwd apps/web test src/hooks/use-app-queries.test.tsx src/components/settings/provider-instance-dialogs.test.tsx`
- `bun run scripts/check-audit-ui.ts providers`
Catatan: Perintah check-audit-ui baru dibuat task ini: start temp server/web, seed admin dan env dummy, pakai agent-browser CLI terpasang, assert state server, simpan screenshot 390×844 dan 1280×800 ke direktori bukti sementara. Jangan menambah Playwright.

<a id="t1-4"></a>
### T1.4 — Integrasi phase
Bergantung pada: [T1.3](#t1-3)
Sumber: [F12](PRD.md#f12), [TRD §9](TRD.md#s9), [TRD §10](TRD.md#s10), [TRD §11](TRD.md#s11), [UI1](UI-SPEC.md#ui1)
Scope: Fixture provider di `apps/server/src/services/agent-service-provider.test.ts`, skenario providers pada `scripts/check-audit-ui.ts`, catatan perubahan dalam `CHANGELOG.md`
Di luar scope: Jangan mengubah model tenant atau konfigurasi host.
Acceptance criteria:
- Admin menambah dua compatible, satu fallback dan satu Settings, memakai fake endpoint: kedua credential efektif sesuai; restart dan retry tidak menukar default atau menduplikasi ID. Akun biasa tetap tak dapat menulis.
- Dari A default, tambah B tanpa mengganti default; pilih B, reload/restart. Chat tanpa model khusus memakai transport B; profil/sesi yang memilih A eksplisit tetap memakai A. Pada fixture upgrade OpenRouter, transport lokal tetap menerima env tipe semula setelah pindah default; setelah pilihan Settings eksplisit dan restart, transport menerima key pilihan admin. ID/model/default tidak berubah saat edit key. Simpan bukti dua viewport; release note membedakan pemilihan provider dari pemilihan key.
Verifikasi:
- `bun run scripts/check-audit-ui.ts providers`
- `bun test apps/server/src/services/agent-service-provider.test.ts`
Catatan: Runner dari [T1.3](#t1-3); jangan mengubah env sungguhan.


## 6. Progress
<!-- PHASE-PROGRESS:START -->
Status phase: PENDING

| ID | Status | Review | Catatan |
|---|---|---|---|
| [T1.1](#t1-1) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T1.2](#t1-2) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T1.3](#t1-3) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T1.4](#t1-4) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
<!-- PHASE-PROGRESS:END -->
