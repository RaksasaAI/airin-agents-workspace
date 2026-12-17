# UI-SPEC — Remediasi Sisa Temuan Audit

Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [002-remediasi-sisa-temuan](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md), [Plan - Phase 5](<Plan - Phase 5.md>)

## 1. Fondasi visual
Mengikuti komponen `@airin/ui` existing (`Card`, `CardContent`, `Table`, `Dialog`, `Button`, `Input`, `Label`, `Badge`). Warna, tipografi, spacing, dan radius memakai token Tailwind yang sudah dipakai `PlatformOverviewPage`. Ikon memakai set existing (Lucide). Tidak menambah library komponen baru.

## 2. Breakpoint
Breakpoint mengikuti aplikasi: mobile (<640px), tablet (640–1024px), desktop (>1024px). Tab audit dan dialog delete permanen menyesuaikan padding dan lebar dialog; tombol aksi tetap dapat dijangkau di mobile.

## 3. Halaman

<a id="ui1"></a>
### UI1 — Tab Audit log platform
Route: `/platform` (tab baru "Audit")
Peran: platform admin
Fitur: [F12](PRD.md#f12)
Layout per breakpoint:
- Mobile: tab list di atas; tabel event menjadi kartu stacked (satu event per kartu).
- Tablet/desktop: tab di samping tab Overview/Billing/Waitlist; tabel standar dengan header Action, Actor, Resource, Org, Time, Request ID.
Komponen: `Card`, `Table`, `Badge`, pagination existing.
Data dan API: `GET /v1/platform/audit-events?limit=200&offset=...&action=...&orgId=...`.
State:
- Loading: skeleton baris 5.
- Empty: "Belum ada event audit."
- Error: Toast "Tidak dapat memuat audit. Coba lagi."
- Sukses: render baris; setiap baris menampilkan aksi dan metadata penting.
Interaksi dan validasi: filter action (select) dan org (select); klik baris membuka drawer detail.

<a id="ui2"></a>
### UI2 — Dialog delete permanen org/user
Route: `/platform` (tombol pada baris org/user yang sudah diarsipkan/di-disable)
Peran: platform admin
Fitur: [F12](PRD.md#f12)
Layout per breakpoint:
- Mobile: dialog penuh layar dengan heading, input konfirmasi, tombol batal/confirm.
- Desktop: dialog modal 480px.
Komponen: `Dialog`, `Input`, `Button`.
Data dan API: `DELETE /v1/platform/orgs/:orgId/permanent`, `DELETE /v1/platform/users/:userId`.
State:
- Idle: "Ketik <slug/id> untuk mengonfirmasi."
- Loading: tombol confirm disabled dengan spinner.
- Error: "Tidak dapat menghapus: <pesan>."
- Sukses: baris hilang dari daftar; toast "Org/user dihapus permanen."
Interaksi dan validasi: input teks harus tepat sama dengan slug/id; tombol confirm disabled sampai cocok; Enter tidak submit otomatis.

<a id="ui3"></a>
### UI3 — Setup wizard dengan token
Route: `/setup`
Peran: operator pertama
Fitur: [F14](PRD.md#f14)
Layout per breakpoint:
- Mobile/desktop: form existing; tambahan field "Setup token" pada step pertama bila server belum dikonfigurasi.
Komponen: `Input`, `Label`, `Button`.
Data dan API: `POST /v1/auth/setup` dengan field tambahan `setupToken`.
State:
- Idle: field opsional dengan label "Token dari log server (opsional)."
- Error: "Token tidak cocok atau tidak dibutuhkan."
- Sukses: redirect ke `/chat` seperti hari ini.
Interaksi dan validasi: field opsional; server menolak bila token diperlukan dan tidak cocok.

## 4. Komponen bersama baru
Tidak ada. UI memakai komponen existing.

## 5. Aksesibilitas
- Tab audit memiliki label jelas dan dapat difokuskan via keyboard; urutan tab mengikuti DOM.
- Dialog delete permanen menjebak fokus; Escape menutup; tombol batal menerima fokus awal.
- Kontras teks audit mengikuti token warna existing; badge memakai warna netral untuk aksi non-danger.
- Input setup token memiliki `autocomplete="one-time-code"` bila sesuai.

## 6. Bahasa dan format
- Tanggal audit memakai format relatif (mis. "5 menit yang lalu", "1 jam yang lalu") untuk waktu < 24 jam; setelah 24 jam, format absolut `YYYY-MM-DD HH:mm UTC`.
- Mata uang mengikuti preferensi existing.
- Angka paginasi memakai pemisah ribuan.

## 7. Daftar screenshot wajib
- Tab Audit di desktop dan mobile.
- Dialog delete permanen di desktop dan mobile.
- Setup wizard dengan field token di desktop.

## 8. Keputusan terbuka
| ID | Keputusan | Opsi | Rekomendasi | Alasan | Jawaban |
|---|---|---|---|---|---|
| UI-D1 | Posisi tab audit (terkait [F12](PRD.md#f12)) | Tab di `/platform` / halaman terpisah | Tab baru di `/platform` | Konsisten dengan overview; hemat routing | DISETUJUI: tab baru di `/platform` |
| UI-D2 | Format tanggal audit (terkait [F12](PRD.md#f12)) | Relatif saja / absolut saja / kombinasi | Relatif < 24 jam, lalu absolut | Balance konteks waktu | DISETUJUI: waktu relatif < 24 jam, lalu tanggal absolut `YYYY-MM-DD HH:mm UTC` |
