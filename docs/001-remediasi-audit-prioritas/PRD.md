# PRD — Remediasi Audit Prioritas
Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [001-remediasi-audit-prioritas](PRD.md)
Dokumen terkait: [TRD](TRD.md), [UI-SPEC](UI-SPEC.md)

Pengguna harus dapat menerima undangan, menyimpan pengetahuan, menjadwalkan kerja, dan memakai provider tanpa kehilangan proteksi atau data. Operator harus dapat membatasi koneksi keluar, mengekspor data dan memulihkan instalasi tanpa mempertaruhkan data aktif. Cakupan persis: 11 High AUD-01–11 dan satu Medium AUD-27 dalam [audit](../repository-audit.md); ini rencana, bukan penutupan temuan.

## 1. Latar belakang dan masalah
[Ikhtisar produk](../product-technical-overview.md#a8) membedakan risiko yang terlihat di kode dari insiden. Di antara temuan dalam scope, hanya kegagalan menambah provider yang telah diamati saat runtime audit. Rencana awal `high-audit-remediation.md` telah dikonversi menjadi gerbang penerimaan di folder ini; berkas sumber tersebut tidak tersedia di checkout ini.

## 2. Tujuan dan non-goal
Pertahankan batas akses dan hasil kerja pada permintaan ulang, perubahan serentak, serta kegagalan parsial. Bukan desain SaaS baru, worker HA, retrofit seluruh CI, perombakan kebijakan backup, atau implementasi temuan Medium/Low lain. AUD-29 khususnya tidak mengubah kepemilikan provider di sini.

## 3. Pengguna dan peran
Penerima undangan hanya bergabung ke organisasi dan peran dalam undangan. Pemilik akun mengelola faktornya sendiri. Pengguna Teams tidak mewarisi identitas operator. Editor otomasi mengikuti izin profil/organisasi; admin organisasi mengelola memori. Hanya admin platform mengelola provider instalasi dan ekspor user/org. Operator host mengendalikan env dan updater Compose; token internal worker bukan sesi admin browser.

## 4. User journey utama
1. Admin menambah provider, memilih default dan mengedit key tanpa menghapus provider. Memilih default tidak menonaktifkan provider lain atau mengganti model yang sudah dipilih khusus untuk chat atau profil.
2. Anggota menerima undangan dengan bukti login yang semestinya, lalu mengelola faktor dari Preferences.
3. Tim bekerja lewat channel dan MCP, menyimpan dua fakta, memindahkan profil, lalu menjadwalkan pengingat. Hasil tetap terikat pada pemilik dan organisasi yang benar.
4. Admin mengunduh hanya data yang diminta. Operator memulihkan versi lama hanya dari salinan utuh; bila tidak aman, ia mendapat status gagal dan jalur pemulihan.

## 5. Fitur
<a id="f1"></a>
### F1 — Undangan setara login (AUD-01)
Deskripsi: Undangan tidak mengurangi bukti yang diwajibkan oleh login biasa.
User story: Sebagai anggota, saya ingin faktor saya tetap berlaku, agar tautan undangan bukan pintu masuk alternatif.
Acceptance criteria:
- Akun ber-TOTP atau passkey: password saja tidak membuat sesi penuh, keanggotaan, atau undangan terpakai. Bukti sah menghasilkan tepat satu keanggotaan pada org undangan; pengulangan tidak menerbitkan sesi lagi.
- Akun baru dan akun lama tanpa faktor tetap dapat masuk sesuai kebijakan enrollment; akun nonaktif/undangan kedaluwarsa tidak mendapat akses.
Prioritas: MUST

<a id="f2"></a>
### F2 — Bukti baru saat mengganti faktor (AUD-02)
Deskripsi: Sesi aktif bukan persetujuan untuk mengubah cara login berikutnya.
User story: Sebagai pemilik akun, saya ingin membuktikan kembali kepemilikan saya, agar faktor saya tidak diganti oleh pemegang sesi saja.
Acceptance criteria:
- Pada akun yang sudah memiliki faktor, mengganti TOTP atau menambah passkey memerlukan password saat ini. Konfirmasi berlaku satu kali selama lima menit untuk akun, sesi dan aksi itu; faktor baru tetap harus diverifikasi. Password salah, bukti kedaluwarsa atau dipakai ulang tidak mengganti faktor lama. Ini melindungi dari pencurian sesi saja, bukan bila password juga dicuri.
- Pendaftaran pertama tetap tersedia; pembatalan tidak mengunci akun.
Prioritas: MUST

<a id="f3"></a>
### F3 — Identitas Teams aman (AUD-03)
Deskripsi: Pemulihan histori tidak boleh memberi identitas admin pada chat bersama.
User story: Sebagai anggota channel, saya ingin chat bersama hanya memakai hak yang sesuai, agar alat pribadi admin tidak tersedia.
Acceptance criteria:
- Setelah upgrade dan restart, chat bersama atau yang asal kepemilikannya belum jelas tidak memakai hak pribadi/admin. Histori tetap tersedia sesuai izin. Operator mencadangkan data dan meninjau pratinjau; koreksi hanya untuk sesi yang asalnya terbukti, bukan mengosongkan semua owner admin.
Prioritas: MUST

<a id="f4"></a>
### F4 — Transfer mengalahkan edit usang (AUD-04)
Deskripsi: Pemindahan profil membatalkan perubahan berdasarkan keadaan sebelumnya.
User story: Sebagai admin, saya ingin otomasi ikut pindah dalam keadaan nonaktif, agar editor organisasi asal tidak dapat mengaktifkannya lagi.
Acceptance criteria:
- Saat A→B selesai sebelum simpan editor A, editor mendapat konflik; otomasi tetap di B, nonaktif, tanpa perubahan prompt atau kredensial. Dua edit pada versi sama tidak saling menimpa.
Prioritas: MUST

<a id="f5"></a>
### F5 — Kebijakan tujuan MCP tetap berlaku (AUD-05)
Deskripsi: Batas tujuan dan credential berlaku juga saat server memindahkan permintaan.
User story: Sebagai pengelola konektor, saya ingin setiap tujuan diperiksa, agar redirect tidak memperluas izin koneksi.
Acceptance criteria:
- Tujuan terlarang tidak menerima koneksi; perpindahan yang sah tetap berfungsi. Token untuk satu origin tidak sampai ke origin lain. Server lokal yang diizinkan tetap bisa dipakai.
Prioritas: MUST

<a id="f6"></a>
### F6 — Pemulihan menjaga salinan baik (AUD-06)
Deskripsi: Gagal memulihkan data berbeda dari berhasil menyalakan proses.
User story: Sebagai operator, saya ingin bisa kembali ke data utuh, agar kegagalan ekstraksi bukan kehilangan permanen.
Acceptance criteria:
- Arsip hilang, rusak, disk penuh atau ekstraksi parsial tidak menghasilkan status sukses/start dengan data parsial. Salinan baik tersedia. Arsip benar memulihkan versi serta isi yang cocok, baik rollback manual maupun pemulihan otomatis.
Prioritas: MUST

<a id="f7"></a>
### F7 — Tambah fakta tanpa menghapus subjek lain (AUD-07)
Deskripsi: Penambahan tidak berarti penggantian implisit.
User story: Sebagai admin organisasi, saya ingin menambah preferensi Bob tanpa menghapus preferensi Alice, agar memori tim lengkap.
Acceptance criteria:
- Penambahan langsung atau persetujuan proposal mempertahankan “Customer Alice prefers email” dan “Customer Bob prefers email”. Mengulang fakta identik menghasilkan satu entri; perubahan eksplisit tetap bisa melalui edit yang sudah ada.
Prioritas: MUST

<a id="f8"></a>
### F8 — Pengingat pendek tidak hilang (AUD-08)
Deskripsi: Pengingat adalah tugas satu kali untuk agen, bukan notifikasi keamanan atau tagihan. Contoh: “Besok pukul 09.00 ingatkan saya meninjau faktur.” Pengguna menjadwalkannya lewat chat atau API; worker memicu agen, hasil tersimpan di riwayat run. Hasil hanya dikirim ke kanal bila delivery dikonfigurasi dan kondisi notifikasinya terpenuhi. Risiko audit: pengingat pendek bisa terlewat di antara dua pembacaan jadwal.
User story: Sebagai anggota, saya ingin pengingat yang sudah diterima tetap ditangani, agar saya tidak perlu membuat ulang setelah restart.
Acceptance criteria:
- Pengingat 10:01 yang dibuat setelah poll 10:00 tetap ditangani pada poll sukses 10:05. Setelah outage/restart, 11 pengingat aktif yang terlambat dua jam dan belum diklaim ditangani dalam batch 10 lalu 1, tanpa batas usia satu jam. Pengingat yang sangat terlambat mungkin tidak lagi relevan; risiko ini diterima.
- Saat hendak mulai, izin eksekusi serta status organisasi dan profil harus masih sah, jadwal masih aktif, dan versi serta waktu pengingat harus cocok. Jadwal yang sudah diklaim tidak dijalankan kembali, termasuk setelah restart.
Prioritas: MUST

<a id="f9"></a>
### F9 — Mulai one-shot secara utuh (AUD-09)
Deskripsi: Status nonaktif dan catatan run merupakan satu keputusan.
User story: Sebagai pemilik otomasi, saya ingin kegagalan mencatat run bisa dicoba lagi, agar pekerjaan tidak berhenti tanpa jejak.
Acceptance criteria:
- Gagal membuat run: masih aktif, nol run. Retry sukses: nonaktif dan tepat satu run yang dapat dilacak; dua dispatch tidak menghasilkan dua run. Bukan jaminan exactly-once tindakan eksternal.
Prioritas: MUST

<a id="f10"></a>
### F10 — Ekspor terbatas dan sesuai scope (AUD-10)
Deskripsi: Ekspor satu user atau organisasi tetap dapat diunduh tanpa memuat seluruh arsip ke RAM.
User story: Sebagai admin platform, saya ingin mengunduh ZIP dengan isi lama yang sama, agar ekspor tenant besar tidak menghentikan instalasi.
Acceptance criteria:
- Ekspor A tidak memuat data B yang bukan bagian scope; user multi-org hanya mendapat data dalam definisi ekspor user lama. Nama entri, versi manifest, lampiran, riwayat dan urutan logis tetap sesuai.
- Satu ekspor user/org aktif per instalasi; permintaan kedua mendapat status sibuk. Batas portability yang berlaku tetap dipakai. Data melampaui batas ditolak sebelum ZIP parsial dikirim. Batal unduh atau disk penuh tidak meninggalkan salinan ekspor. Anggaran RSS instalasi 512 MB harus diukur, bukan dianggap tercapai.
Prioritas: MUST

<a id="f11"></a>
### F11 — Updater menerima permintaan terbatas (AUD-11)
Deskripsi: Updater opsional hanya menerima tindakan, versi, dan arsip yang dikenal.
User story: Sebagai operator, saya ingin input invalid berhenti sebelum operasi Docker, agar akses tulis volume permintaan tidak menjadi izin eksekusi.
Acceptance criteria:
- `rollback 0.4.74` dapat diproses jika arsipnya sah; aksi asing, versi tidak lengkap atau nama arsip di luar pola ditolak tanpa perubahan layanan, berkas atau versi. Tidak mengasumsikan serangan HTTP.
Prioritas: MUST

<a id="f12"></a>
### F12 — API key milik instance provider (AUD-27)
Deskripsi: Bedakan key yang dikunci operator dan default tipe yang boleh ditimpa dari Settings.
User story: Sebagai admin platform, saya ingin mengganti key OpenRouter atau memberi dua endpoint kompatibel key berbeda, agar tidak perlu mencabut env bersama.
Acceptance criteria:
- Tambah OpenRouter bila tipe itu belum ada. Bila sudah ada, edit key pada instance yang sama tanpa hapus/tambah ulang; ID, daftar model dan default tidak berubah. [ASUMSI] Batas satu per tipe berlaku pada form provider bawaan, bukan batas baru untuk API atau endpoint OpenAI-compatible/Ollama yang mendukung beberapa instance.
- Dengan A sebagai default, tambah B lalu pilih B sebagai default. Setelah reload B tetap bertanda Default; tanpa pilihan model khusus, chat memakai B. Pilihan eksplisit A tetap dapat memakai A. Mengedit key tidak otomatis memilih provider tersebut.
- Untuk konfigurasi baru, urutannya: env khusus instance (termasuk `_FILE`, terkunci) → key pilihan eksplisit admin di Settings → env tipe → belum dikonfigurasi. Penolakan menyebut nama variabel, bukan isi/path rahasia. Retry tidak membuat duplikat; akun non-admin tetap ditolak.
- Jika instalasi lama memakai env tipe walau sudah ada key tersimpan, upgrade dan pemilihan default tidak mengubah sumber key atau tagihan. Jika env tipe hilang, tampilkan belum dikonfigurasi; jangan aktifkan key tersimpan sampai admin memilih Settings. Sesudah pilihan itu, restart mempertahankannya tanpa mengubah ID, model, atau provider default.
Prioritas: MUST

## 6. Aturan bisnis
Satu undangan → paling banyak satu penerimaan; satu occurrence one-shot → paling banyak satu run yang diklaim. Dua fakta beda orang tetap dua entri, walau 3 dari 4 kata sama. Versi 4 yang diedit setelah transfer ke versi 5 tidak boleh menulis versi 5 lagi. Dua organisasi dalam satu instalasi memakai katalog provider yang sama, bukan dua salinan kredensial.

## 7. Metrik keberhasilan
Gerbang rilis: 12/12 temuan memiliki bukti regresi pada alur nyata; 0 sesi, credential, mutasi tenant, dan koneksi terlarang pada matriks penolakan; 0 kehilangan pengingat yang memenuhi kebijakan; 0 sukses pemulihan palsu; 100% isi fixture ekspor cocok, RSS instalasi ≤512 MB pada profil beban terdokumentasi. Angka ini target, bukan hasil audit.

## 8. Batasan
[ASUMSI] Satu server Bun/SQLite, satu worker jadwal aktif, web/Compose lama tetap didukung. Tidak ada tenggat, pagu biaya, atau sertifikasi regulasi yang ditetapkan. Tidak menggunakan key produksi, Docker socket host, data pelanggan, layanan model berbayar atau mengirim audit ke luar. Copy UI mengikuti bahasa aplikasi; dokumen keputusan berbahasa Indonesia.

## 9. Perubahan terhadap platform
Perilaku berubah pada auth undangan/enrollment, identitas Teams, konflik edit, redirect, recovery, dedup, dispatch, biaya ekspor, dan key provider. Hak admin, format backup/export, cron, serta model provider lintas organisasi tidak diubah. Rincian kompatibilitas: [TRD §10](TRD.md#s10).

## 10. Keputusan terbuka
| ID | Keputusan | Opsi | Rekomendasi | Alasan | Jawaban |
|---|---|---|---|---|---|
| PRD-D1 | Saat upgrade, instalasi lama punya key tersimpan dan env tipe aktif | Beralih langsung / pertahankan sumber aktif sampai admin memilih Settings | Pertahankan sumber aktif sampai admin memilih Settings | Memilih provider bukan memilih key untuk tagihan | Disetujui: pertahankan env tipe sampai admin memilih Settings; jika env hilang, jangan aktifkan key lama. |
| PRD-D2 | One-shot lama setelah outage | Jalankan semua / batasi 1 jam + catat lewat batas / abaikan | Jalankan yang belum diklaim dengan pembatasan laju | Poll dapat diatur sampai 24 jam; cutoff dapat membuang reminder valid | Disetujui: tanpa cutoff usia, maksimal 10 per batch; periksa kelayakan saat klaim. Risiko hasil yang sudah tidak relevan diterima. |
| PRD-D3 | Duplikasi provider bawaan | Izinkan semua / pertahankan kebijakan form | Satu per tipe bawaan; edit key instance yang ada | Tidak memerlukan penghapusan provider untuk mengganti key | Disetujui: satu per tipe bawaan di UI dan edit key; pengecualian existing dijelaskan di atas. |
