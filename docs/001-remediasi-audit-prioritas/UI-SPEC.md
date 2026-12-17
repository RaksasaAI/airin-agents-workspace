# UI-SPEC — Remediasi Audit Prioritas
Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [001-remediasi-audit-prioritas](PRD.md)
Dokumen terkait: [PRD](PRD.md), [TRD](TRD.md), [Plan - Phase 1](<Plan - Phase 1.md>), [Plan - Phase 2](<Plan - Phase 2.md>)

## 1. Fondasi visual
Pertahankan shell, theme terang/gelap, token background/foreground/muted/destructive/border, `@airin/ui` Button dan Input, dialog serta kartu Settings existing. Satu heading per aksi. Jangan buat wizard baru untuk error yang bisa dipulihkan dalam dialog yang sama. Tampilkan nama variabel dengan wrap; jangan tampilkan key lengkap, isi QR setup, kode cadangan atau lokasi file dalam bukti.

## 2. Breakpoint
[ASUMSI] Gunakan utility `md` (768px): di bawahnya satu kolom, aksi berurutan dan dialog dalam viewport dengan scroll internal; pada ≥768px sumber dan aksi boleh sebaris bila muat. Kartu undangan tetap `max-w-sm`, bukan dua kolom pada desktop. Uji 390×844 dan 1280×800; tanpa overflow horizontal pada zoom 200%.

## 3. Halaman
<a id="ui1"></a>
### UI1 — Sumber key AI Providers
Route: `/settings/providers`
Peran: Platform admin; non-admin ditolak server dan guard halaman seperti sebelumnya.
Fitur: [F12](PRD.md#f12)
Layout per breakpoint: Desktop pertahankan tabel Settings: satu baris per instance dengan nama, badge Default bila terpilih, sumber key, model, status dan aksi; dialog key terpusat. Mobile: dalam kartu Settings, label → sumber → aksi dan dialog satu kolom; nama env panjang membungkus.
Komponen: `ProviderSettingsCard`, `ProviderSelect`, provider instance card, edit/add dialog existing, `Input type=password`, Button. Model list/toggle visibilitas existing. Bedakan sumber dari hak edit, jangan disable hanya karena `secretSource=environment`.
Data dan API: daftar, create metadata, set/use-stored/clear secret; [TRD §5](TRD.md#s5). Refresh hasil server sesudah save atau partial success. Label lock hanya setelah ID/sumber diketahui.
State: Loading “Loading providers…”; empty “No providers”; sukses “Key saved” dan sumber “Settings”; fallback “Fallback: OPENROUTER_API_KEY” dengan input aktif; lock “Managed by AIRIN_PROVIDER_API_KEY_…” dengan input nonaktif dan tanpa aksi pilih Settings; missing “Not configured”. Konflik lama dengan env tipe aktif: “Using deployment key”; bila env itu hilang: “Not configured”. Pada kedua keadaan konflik tanpa lock instance, tawarkan “Use Settings key” untuk memilih key tersimpan tanpa menampilkannya. Aksi baru mengubah sumber setelah konfirmasi server, bukan saat membuka dialog atau memilih default. Gagal save: “Key not saved” + alasan aman, tombol retry untuk instance yang sama, tidak menampilkan sukses palsu.
Interaksi dan validasi: Pertahankan model yang dipilih dan ID yang sudah dibuat pada retry; password input dikosongkan saat dialog ditutup. Key kosong pada edit tidak dikirim sebagai penggantian. OpenRouter existing → Edit key, bukan hapus provider; compatible kedua tetap dapat ditambah. Pada 409 jelaskan nama variabel aktual; aksi Ganti/Save dinonaktifkan hanya untuk lock instance atau submit berjalan. Error lain jangan menyimpan key invalid sebagai aktif.

Pemilihan: gunakan `Add provider` untuk tipe yang belum ada atau instance compatible/Ollama baru. Untuk builtin yang sudah ada, edit key di barisnya. Dengan dua provider, aksi existing `Make <nama> default` muncul pada yang bukan default. Sukses memindah badge setelah server mengonfirmasi, bertahan saat reload; gagal menampilkan error dan mempertahankan badge lama. Satu provider tidak perlu aksi pemilihan. Jangan tampilkan switch “aktif” yang mematikan instance lain.

<a id="ui2"></a>
### UI2 — Penerimaan undangan dengan MFA
Route: `/accept-invite?token=…`
Peran: Penerima token; akun baru dan akun lama dibedakan server.
Fitur: [F1](PRD.md#f1)
Layout per breakpoint: Semua lebar: logo, heading, label Password, Input, tombol Join organization di satu kartu; saat ditantang ganti isi form dengan pilihan metode yang tersedia, kontrol kode/passkey, tombol verifikasi dan kembali. Mobile penuh dengan padding existing; desktop `max-w-sm` terpusat.
Komponen: `AcceptInvitePage`, Input, Button, error `role=alert`; reuse pemilihan metode login dan helper `lib/passkey`.
Data dan API: token dari query, `client.acceptOrgInvite` dan challenge passkey dari server; [TRD §5](TRD.md#s5). Tidak menyimpan token/proof di storage atau membawanya ke `/chat`.
State: Loading “Joining…”/“Verifying…”; empty token kembali ke `/login`; challenge “Verify your identity”; gagal “Verification failed” atau undangan tak berlaku, pertahankan opsi yang sah; sukses refresh session dan ganti route ke `/chat`, bukan sesudah password saja.
Interaksi dan validasi: Login tanpa MFA tetap satu submit. Bila ditantang, masukkan TOTP/backup atau gunakan passkey dengan dialog browser; batalkan lalu coba lagi tanpa bergabung. Submit ganda dinonaktifkan, expired challenge dapat dimulai lagi selama invite masih berlaku. Jangan tampilkan metode/email sebelum server menerima password.

<a id="ui3"></a>
### UI3 — Konfirmasi perubahan faktor akun
Route: `/settings/preferences` (kartu keamanan akun)
Peran: Pengguna login, hanya faktor akun sendiri.
Fitur: [F2](PRD.md#f2)
Layout per breakpoint: Desktop action pada baris faktor saat ini → dialog/kartu konfirmasi → setup lama; mobile label faktor → tombol → current password → lanjut/batal satu kolom. Jangan sembunyikan aksi batal di luar area scroll.
Komponen: `MfaSettingsCard`, Input current-password, Button, kontrol TOTP/passkey dan QR existing. Tidak mengubah kartu kebijakan MFA platform.
Data dan API: status MFA akun dan `start`/`verify` existing dengan proof sementara; [TRD §5](TRD.md#s5).
State: Loading “Checking…”; empty/no factors “Add authenticator” atau “Add passkey” tanpa step-up; enrolled “Confirm your password”; password salah/expired “Verify your password again”; sukses “Authenticator enabled”/“Passkey added” dan daftar faktor hasil refresh.
Interaksi dan validasi: Start dinonaktifkan selama submit; salah password tidak menerbitkan QR/challenge baru. Grant hanya untuk akun, sesi dan aksi terpilih, sekali pakai selama lima menit. Buang saat batal/sukses/kedaluwarsa; setelah lima menit mulai ulang dengan password. Selesai memerlukan verifikasi faktor baru. Batal/browser tidak mendukung passkey tidak mencabut faktor lama.

## 4. Komponen bersama baru
Tidak berlaku — komposisikan dialog/kartu/Button/Input yang ada; jangan menambah design system atau field credential persisten.

## 5. Aksesibilitas
Setiap input punya label dan autocomplete sesuai jenisnya (`current-password`, `one-time-code`). Fokus pertama ke kontrol pertama pada challenge, error terhubung `aria-describedby`, alert terbaca screen reader, Esc menutup dan fokus kembali ke pemicu. Tab: judul konteks → input/metode → aksi utama → batal. Status bukan warna saja; kontras teks minimal 4.5:1. Logo `alt=Airin`; deskripsi QR menyediakan jalur setup nonvisual yang sudah ada, tanpa membeberkannya di screenshot.

## 6. Bahasa dan format
Copy contoh EN mengikuti layar existing; gunakan mekanisme locale yang sudah dipakai oleh komponen, ID bila tersedia. Nama variabel/produk literal tidak diterjemahkan. Tidak ada mata uang/tanggal baru. Jangan normalisasi leading zero pada kode numerik.

## 7. Daftar screenshot wajib
Kedua viewport untuk setiap kasus: [UI1](#ui1) tambah provider, badge setelah pindah default, edit key OpenRouter tanpa hapus, type fallback editable, instance read-only dan 409; konflik lama dengan env aktif, env hilang, lalu sesudah memilih Settings; [UI2](#ui2) pilihan MFA, error yang dapat dipulihkan dan landing sesudah join; [UI3](#ui3) step-up sebelum setup, penolakan dan status setelah sukses. Runner lokal menghapus/redaksi token URL, password, nama akun nyata, QR, backup code dan secret; bukti hanya fixture sintetis. Uji keyboard, role dan data persisten lewat assertion, bukan screenshot saja.

## 8. Keputusan terbuka
| ID | Keputusan | Opsi | Rekomendasi | Alasan | Jawaban |
|---|---|---|---|---|---|
| UI-D1 | `apps/web/src/lib/models.ts` membatasi builtin ke satu pada form, helper server dan audit juga membahas instance kedua | Edit OpenRouter existing + tambah ulang bila dihapus / buka duplikasi builtin | Pertahankan form, uji dua OpenAI via API dan dua compatible via UI | Menutup AUD-27 tanpa mengubah aturan katalog atau memaksa penghapusan | Disetujui: satu per tipe bawaan pada form dan edit key di tempat; [ASUMSI] kompatibilitas API serta multi-instance compatible/Ollama tetap seperti sekarang. |
