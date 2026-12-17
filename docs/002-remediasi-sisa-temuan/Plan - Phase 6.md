# Plan — Phase 6: Dokumentasi kontribusi dan desain tenant

Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [002-remediasi-sisa-temuan](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md)

## 1. Tujuan phase
Fitur: [F22](PRD.md#f22), [F26](PRD.md#f26)

Menyediakan `CONTRIBUTING.md` berdasarkan `docs/website/content/docs/contributing.mdx` yang sudah ada, serta menyiapkan dokumen keputusan isolasi tenant untuk AUD-29 (satu install multi-perusahaan; provider AI/API key install-wide; organisasi tidak membawa key sendiri). Isi kedua dokumen ditetapkan/dikonfirmasi maintainer; task ini hanya mengeksekusi keputusan mereka.

## 2. Daftar task
| ID | Judul | Bergantung pada |
|---|---|---|
| [T6.1](#t6-1) | Sediakan CONTRIBUTING.md dari contributing.mdx existing | - |
| [T6.2](#t6-2) | Dokumen keputusan isolasi tenant dan atribusi pemakaian per org (AUD-29) | - |
| [T6.3](#t6-3) | Integrasi phase | [T6.1](#t6-1), [T6.2](#t6-2) |

## 3. Verifikasi phase
- `grep -R 'CONTRIBUTING.md' . --exclude-dir=node_modules --exclude-dir=.git` menunjuk ke file valid.
- Dokumen keputusan tenant tersedia di folder fitur.
- Semua tautan di PRD/TRD/UI-SPEC ke task Phase 6 menunjuk anchor yang benar.

<a id="keputusan-terbuka"></a>
## 4. Keputusan terbuka
| ID | Keputusan | Opsi | Rekomendasi | Alasan | Jawaban |
|---|---|---|---|---|---|
| P6-D1 | Isi dan sumber CONTRIBUTING.md (terkait [F22](PRD.md#f22)) | Maintainer menulis / salin dari `.mdx` | Pakai `docs/website/content/docs/contributing.mdx` sebagai sumber; `CONTRIBUTING.md` root menautkan atau menyalin isinya | Sumber sudah ada; audit bukan tempat mengarang | DISETUJUI: pakai `docs/website/content/docs/contributing.mdx` yang sudah ada sebagai sumber; `CONTRIBUTING.md` root menautkan atau menyalin isinya; verifikasi bagian "Before you start building" yang dirujuk `AGENTS.md` ada; jika tidak ada, laporkan, jangan mengarang aturan |

## 5. Detail task

<a id="t6-1"></a>
### T6.1 — Sediakan CONTRIBUTING.md dari contributing.mdx existing
Bergantung pada: -
Sumber: [F22](PRD.md#f22), [TRD §3](TRD.md#s3), [PRD-D1](PRD.md#keputusan-terbuka), [P6-D1](#keputusan-terbuka)
Scope: `CONTRIBUTING.md` (root), `AGENTS.md`, `docs/sprint-backlog-p1.md`, `docs/organization-teams-shared-foundation-plan.md`, `docs/website/content/docs/contributing.mdx`.
Di luar scope: mengarang isi pedoman baru.
Acceptance criteria:
- `CONTRIBUTING.md` root menautkan atau menyalin isi `docs/website/content/docs/contributing.mdx`.
- `AGENTS.md` dan dua dokumen sprint mengarah ke `CONTRIBUTING.md` root (atau langsung ke `.mdx` bila maintainer memilih).
- Bagian "Before you start building" yang dirujuk `AGENTS.md` ada di `.mdx` atau di `CONTRIBUTING.md` hasil; bila tidak ada, task melaporkan ketiadaan ini tanpa mengarang aturan.
- `grep -R 'CONTRIBUTING.md' . --exclude-dir=node_modules --exclude-dir=.git` hanya menunjuk ke file valid.
Verifikasi:
- `grep -R 'CONTRIBUTING.md' . --exclude-dir=node_modules --exclude-dir=.git`
- Pemeriksaan manual bagian "Before you start building" di `docs/website/content/docs/contributing.mdx`.

<a id="t6-2"></a>
### T6.2 — Dokumen keputusan isolasi tenant dan atribusi pemakaian per org (AUD-29)
Bergantung pada: -
Sumber: [F26](PRD.md#f26), [TRD §3](TRD.md#s3), [PRD-D7](PRD.md#keputusan-terbuka), [TRD-D6](TRD.md#s13)
Scope: `docs/002-remediasi-sisa-temuan/tenancy-decision.md` (baru).
Di luar scope: perubahan kode, credential, API publik, atau data persisten; per-org API key (tidak direncanakan).
Acceptance criteria:
- Dokumen memuat: (1) bukti aktual bahwa tabel `managed_secrets`, `mcp_servers`, `skills`, `tools`, `workspace_settings`, `plugin_releases`, dan `platform_billing_settings` tidak memiliki `org_id` (kutipan skema); (2) daftar resource install-wide lainnya (kebijakan MFA, worker, provider AI, API key); (3) rekomendasi per resource: tetap install-wide atau isolasi per org, dengan alasan — menegaskan bahwa provider AI dan API key tetap install-wide dikelola platform admin, dan organisasi tidak membawa key sendiri serta tidak melihat key; (4) usulan atribusi pemakaian provider per org sebagai dasar billing (selaras dengan rencana billing dan modul billing yang dipertahankan di [F21](PRD.md#f21)); (5) analisis dampak tiap opsi terhadap credential existing, API publik, dan data persisten; (6) prasyarat migrasi bila opsi isolasi dipilih untuk suatu resource.
- Dokumen menegaskan bahwa keputusan 001 (provider install-wide, default provider, satu builtin per tipe) tidak berubah.
- Tidak ada perubahan kode sebagai hasil task ini.
- Per-org API key tidak direncanakan.
- Dokumen mencatat bahwa hasil keputusan ini masih perlu disetujui maintainer sebelum perubahan schema/API dilaksanakan; ini adalah keputusan lanjutan, bukan blocker dokumen ini.
Verifikasi:
- Dokumen tersedia di folder fitur dan ditinjau maintainer.

<a id="t6-3"></a>
### T6.3 — Integrasi phase
Bergantung pada: [T6.1](#t6-1), [T6.2](#t6-2)
Sumber: [F22](PRD.md#f22), [F26](PRD.md#f26)
Scope: task phase.
Di luar scope: perubahan lain.
Acceptance criteria:
- Tautan `CONTRIBUTING.md` valid; tidak ada broken link.
- Dokumen keputusan tenant lengkap, konsisten dengan PRD-D7/TRD-D6, dan terverifikasi.
- Semua rujukan dari PRD/TRD/UI-SPEC ke task Phase 6 menunjuk anchor yang benar (T6.1 → CONTRIBUTING, T6.2 → tenancy, T6.3 → integrasi).
Verifikasi:
- `grep -R 'CONTRIBUTING.md' . --exclude-dir=node_modules --exclude-dir=.git`
- `grep -R 'Plan - Phase 6' docs/002-remediasi-sisa-temuan` menunjuk anchor yang valid.

## 6. Progress
<!-- PHASE-PROGRESS:START -->
Status phase: PENDING

| ID | Status | Review | Catatan |
|---|---|---|---|
| [T6.1](#t6-1) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T6.2](#t6-2) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
| [T6.3](#t6-3) | PENDING | 0/3 | Belum ada bukti lulus untuk perilaku lengkap. |
<!-- PHASE-PROGRESS:END -->
