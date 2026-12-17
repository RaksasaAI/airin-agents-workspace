# PRD — Remediasi Sisa Temuan Audit

Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [002-remediasi-sisa-temuan](PRD.md)
Dokumen terkait: [TRD](TRD.md), [UI-SPEC](UI-SPEC.md), [Plan - Phase 1](<Plan - Phase 1.md>), [Plan - Phase 2](<Plan - Phase 2.md>), [Plan - Phase 3](<Plan - Phase 3.md>), [Plan - Phase 4](<Plan - Phase 4.md>), [Plan - Phase 5](<Plan - Phase 5.md>), [Plan - Phase 6](<Plan - Phase 6.md>), [001](../001-remediasi-audit-prioritas/PRD.md)

Plan ini menutup 26 temuan audit yang belum masuk [001](../001-remediasi-audit-prioritas/PRD.md): AUD-12–26 dan AUD-28–38 (19 Medium, 7 Low). Fokusnya ialah akses autentikasi alternatif (passkey dan reset password), privasi data ephemeral Cognito, pembatalan tool MCP, deduplikasi worker otomasi, keandalan CI (script, type-check, Bun, bundle plugin), operasi backoffice platform, keamanan endpoint publik, rate-limit di belakang proxy, sanitasi pesan error, kualitas suite, dan kebersihan repo (kontributor, file generated, unused code). Plan ini tidak mengubah kode; keputusan AUD-29 didokumentasikan tanpa mengubah credential, API publik, atau data persisten; AUD-24 mengikuti isi `contributing.mdx` yang sudah ada, bukan mengarang pedoman baru.

## 1. Latar belakang dan masalah
[Audit](../repository-audit.md) mengidentifikasi 38 temuan. [001](../001-remediasi-audit-prioritas/PRD.md) telah memetakan 12 prioritas (AUD-01–11 dan AUD-27). Dokumen ini memetakan sisanya: 26 temuan Medium/Low yang sebagian besar menyangkut akses autentikasi alternatif, kebersihan repo, pipeline CI, backoffice platform tanpa UI, dan endpoint publik. Temuan sudah didukung bukti source/runtime di audit, tetapi tidak ada patch yang diasumsikan tersedia. Beberapa temuan (AUD-19, AUD-20, AUD-22, AUD-23, AUD-34, AUD-35) adalah quality-gate yang melindungi setiap perbaikan berikutnya.

## 2. Tujuan dan non-goal
**Tujuan**
- Menutup jalur autentikasi alternatif yang lolos dari revokasi sesi (AUD-12, AUD-13).
- Menjaga akses intra-org untuk ACP dan privasi chat Cognito (AUD-14, AUD-15).
- Menghentikan tool MCP yang tidak ter-cancel dan mencegah duplikasi cron (AUD-16, AUD-17).
- Membuat quality gate CI dapat dipercaya kembali (AUD-19, AUD-20, AUD-22, AUD-23, AUD-34, AUD-35).
- Menyediakan UI untuk tiga route platform admin yang masih API-only (AUD-28).
- Mempersempit serangan endpoint publik: waitlist anonim, setup tanpa token, rate-limit di belakang proxy, dan disclosure `/health`/`/openapi.json`/`/docs` (AUD-30, AUD-31, AUD-32, AUD-36).
- Membersihkan pesan error mentah (AUD-33), demo credential (AUD-37), dan unused code (AUD-38).
- Mendokumentasikan kontribusi (AUD-24) dan menghapus asset generated (AUD-25).
- Coverage tetap report-only sekarang; setelah test suite F17 (AUD-34) hijau, tambahkan gate coverage tidak boleh turun dari baseline — bukan gate per file (AUD-26).

**Non-goal**
- Mengubah credential, API publik, atau data persisten sebagai bagian dari keputusan AUD-29 — task [F26](PRD.md#f26) hanya menghasilkan dokumen keputusan, bukan kode.
- Mengarang pedoman kontribusi — AUD-24 mengikuti isi `docs/website/content/docs/contributing.mdx` yang sudah ada; task [T6.1](<Plan - Phase 6.md#t6-1>) memverifikasi bagian "Before you start building".
- Mengganti kebijakan full export atau menambah endpoint import scoped baru.
- Menjalankan full test suite di mesin planner untuk baseline ulang.
- Merencanakan per-org API key (provider AI tetap install-wide, dikelola platform admin).

## 3. Pengguna dan peran
- **Platform admin**: menjalankan tiga operasi backoffice yang sebelumnya API-only (AUD-28), mengelola setup token (AUD-31), membaca audit log baru, dan mengelola provider AI serta API key tingkat install (AUD-29).
- **Admin organisasi / member**: tidak membawa API key provider sendiri dan tidak melihat key; hak kelola ACP menjadi lebih ketat (AUD-14).
- **Pengguna individual**: sesi passkey dan password reset kini konsisten dengan TOTP (AUD-12, AUD-13).
- **Operator deployment**: menunggu dokumentasi `AIRIN_TRUST_PROXY` yang juga menjelaskan rate-limit (AUD-32), token setup (AUD-31), dan endpoint publik yang dibatasi (AUD-30, AUD-36).
- **Maintainer**: menyediakan isi CONTRIBUTING.md dari `contributing.mdx` existing (AUD-24) sebelum task terkait dieksekusi.

## 4. User journey utama
1. **Passkey baru** — pengguna yang sudah enrolled memverifikasi password, menerima bukti sekali pakai 5 menit, lalu mendaftarkan passkey. Sesi lain dicabut. (AUD-12)
2. **Reset password** — admin password change membatalkan token reset aktif dan sesi lain. Link lama tidak bisa dipakai lagi. (AUD-13)
3. **Cognito delete** — admin menghapus chat Cognito saat tool sedang berjalan; turn dihentikan, attachment baru yang muncul setelah cleanup dihapus otomatis. (AUD-15)
4. **Stop chat dengan MCP** — pengguna menekan Stop; sinyal diteruskan ke tool MCP sehingga request eksternal ikut dibatalkan (best effort). (AUD-16)
5. **Audit log platform** — admin membuka Platform dan melihat tabel event dengan filter action/org; tidak perlu curl lagi. (AUD-28)
6. **Install pertama** — server log menampilkan token setup sekali pakai; admin memasukkannya saat setup. Scanner tidak bisa mengambil alih. (AUD-31)
7. **Login di belakang proxy** — operator menyetel `AIRIN_TRUST_PROXY=true` dan dokumentasi menjelaskan bahwa flag ini sekaligus mengatur kunci rate-limit. (AUD-32)
8. **Multi-org dalam satu install** — beberapa perusahaan memakai satu install Airin; provider AI dan API key dikelola platform admin tingkat install; organisasi tidak membawa key sendiri dan tidak melihat key. (AUD-29)

## 5. Fitur

<a id="f1"></a>
### F1 — Passkey enrollment mencabut sesi lama (AUD-12)
Deskripsi: pendaftaran passkey pada akun enrolled mencabut sesi browser lain, menyamai perilaku TOTP.
User story: Sebagai pengguna yang baru mendaftarkan passkey, saya ingin sesi browser lama otomatis keluar, agar pencurian sesi tidak bertahan setelah saya mengamankan akun.
Acceptance criteria:
- Setelah passkey berhasil disimpan, sesi browser lain milik user itu dikembalikan 401.
- Sesi yang melakukan pendaftaran tetap hidup.
- Akun tanpa faktor sama sekali tetap boleh mendaftarkan passkey pertama tanpa bukti tambahan.
Prioritas: MUST

<a id="f2"></a>
### F2 — Password change membatalkan reset token aktif (AUD-13)
Deskripsi: mengganti password juga menonaktifkan token reset yang belum terpakai.
User story: Sebagai pengguna yang baru mengganti password, saya ingin link reset yang pernah saya terima tidak bisa dipakai lagi, agar orang yang menyimpan link lama tidak mengambil alih akun.
Acceptance criteria:
- Token yang dibuat sebelum change password dikembalikan 404/400 saat dipakai.
- Sesi lain dicabut seperti hari ini, tidak ada regresi.
Prioritas: MUST

<a id="f3"></a>
### F3 — ACP settings menghormati akses private profile (AUD-14)
Deskripsi: route ACP settings menggunakan pemeriksaan akses profile yang sama dengan route private-profile lain.
User story: Sebagai anggota yang tidak memiliki hak kelola sebuah profile, saya ingin tidak dapat membaca atau mengganti ACP draft profile tersebut.
Acceptance criteria:
- Member yang bukan owner/admin dari profile private menerima 403 pada GET dan PUT.
- Admin profile atau pemiliknya tetap bisa mengelola.
Prioritas: MUST

<a id="f4"></a>
### F4 — Cleanup attachment Cognito saat chat dihapus (AUD-15)
Deskripsi: penghapusan chat Cognito mengoordinasikan pembatalan turn dan attachment yang muncul setelahnya.
User story: Sebagai pengguna yang menghapus chat Cognito, saya ingin semua attachment yang dihasilkan percakapan ikut terhapus, termasuk yang disimpan tool setelah saya menekan delete.
Acceptance criteria:
- Turn aktif menerima sinyal berhenti saat chat dihapus.
- File attachment dan row DB yang muncul setelah cleanup dihapus oleh handler yang menyimpannya.
- Tidak ada attachment orphan yang hanya hilang saat sweep restart berikutnya.
Prioritas: MUST

<a id="f5"></a>
### F5 — Stop membatalkan MCP request (AUD-16)
Deskripsi: sinyal Stop diteruskan sampai SDK MCP.
User story: Sebagai pengguna yang menekan Stop, saya ingin request MCP yang sedang berjalan ikut dibatalkan sehingga efek eksternal tidak berlanjut.
Acceptance criteria:
- MCP server palsu menerima pembatalan saat abort dipicu.
- Tool mengembalikan error yang menunjukkan pembatalan, bukan hasil sukses.
Prioritas: SHOULD

<a id="f6"></a>
### F6 — Worker otomasi tidak menduplikasi cron (AUD-17)
Deskripsi: scheduler memperoleh lease tunggal dan occurrence diklaim secara durable sebelum eksekusi.
User story: Sebagai operator yang menjalankan worker otomatis, saya ingin setiap occurrence hanya dieksekusi sekali walau worker restart atau ada worker cadangan.
Acceptance criteria:
- Dua proses worker yang berbagi config dir menghasilkan satu lease holder.
- Satu occurrence yang sama tidak menghasilkan dua run; klaim kedua melewati.
Prioritas: MUST

<a id="f7"></a>
### F7 — Pipeline updater tidak menyembunyikan kegagalan count (AUD-18)
Deskripsi: baris count database divalidasi sebelum di-pipe ke sort.
User story: Sebagai operator yang menjalankan updater, saya ingin upgrade berhenti bila database tidak dapat dihitung.
Acceptance criteria:
- Docker exec gagal → upgrade tidak melanjutkan; log menampilkan pesan.
- Output parsial dengan jumlah baris lebih sedikit dari skema → upgrade berhenti.
Prioritas: MUST

<a id="f8"></a>
### F8 — Script PR tetap memicu CI (AUD-19)
Deskripsi: workflow unit-test dan quality tidak lagi mengabaikan `scripts/**`.
User story: Sebagai reviewer, saya ingin PR yang hanya mengubah skrip tetap menjalankan quality check yang relevan.
Acceptance criteria:
- PR yang hanya mengubah `scripts/airin-updater.sh` memicu workflow quality/unit baru.
- Workflow baru menjalankan shell syntax check dan fixture updater tanpa Docker socket.
Prioritas: MUST

<a id="f9"></a>
### F9 — Server dan package menjalani type-check di CI (AUD-20)
Deskripsi: skrip `typecheck` root menjalankan `tsc --noEmit` untuk server, platform worker, dan package, dengan baseline error yang disetujui.
User story: Sebagai pengembang, saya ingin tipe yang salah di server/ package ketahuan saat PR, bukan saat production.
Acceptance criteria:
- `bun run typecheck` lulus pada subset server+package dengan baseline error terdokumentasi dan tidak bertambah.
- Workflow quality menjalankan `bun run typecheck`.
Prioritas: MUST

<a id="f10"></a>
### F10 — Satu versi Bun di seluruh repo (AUD-22)
Deskripsi: `.bun-version` tunggal dipakai setiap workflow dan Dockerfile.
User story: Sebagai operator, saya ingin CI dan image memakai versi Bun yang sama agar perilaku konsisten.
Acceptance criteria:
- Hanya satu nilai versi ditemukan di repo.
- Dockerfile, knip, quality, unit-test, desktop, docs, dan dependency-audit membaca file yang sama.
Prioritas: MUST

<a id="f11"></a>
### F11 — Bundle plugin dibandingkan dengan source di CI (AUD-23)
Deskripsi: CI membangun plugin dan membandingkan hasilnya dengan berkas komit.
User story: Sebagai reviewer, saya ingin perubahan source tanpa rebuild plugin langsung gagal di CI.
Acceptance criteria:
- Mengedit `src` plugin tanpa rebuild membuat job gagal `git diff --exit-code`.
Prioritas: MUST

<a id="f12"></a>
### F12 — UI audit log platform dan penghapusan permanen (AUD-28)
Deskripsi: platform admin melihat event audit di UI, serta tombol delete permanen org dan user yang sudah diarsipkan/di-disable.
User story: Sebagai platform admin, saya ingin meninjau event audit dan menghapus data permanen tanpa curl.
Acceptance criteria:
- Tabel audit muncul di `/platform` dengan filter action dan org, paginasi 200.
- Dialog delete permanen memerlukan konfirmasi ketik slug/id.
- Member non-platform-admin tetap 403.
Prioritas: MUST

<a id="f13"></a>
### F13 — Waitlist publik dibatasi flag (AUD-30)
Deskripsi: rute `/v1/public/waitlist` dan summit hanya aktif bila flag deployment menyalakannya; summit menyimpan ke `waitlist_entries` (kolom existing, tanpa kolom JSON baru), bukan audit log.
User story: Sebagai operator, saya ingin install self-hosted saya menolak submission waitlist kecuali saya memang menjalankannya untuk pemasaran.
Acceptance criteria:
- Tanpa flag, kedua rute mengembalikan 404 dan tidak menulis apapun.
- Dengan flag, summit menyimpan ke `waitlist_entries`.
Prioritas: MUST

<a id="f14"></a>
### F14 — Setup token sekali pakai (AUD-31)
Deskripsi: server mencetak token setup ke stdout saat belum ada admin; env `AIRIN_SETUP_TOKEN` opsional; `/health` tidak lagi membocorkan `userConfigured`.
User story: Sebagai operator yang baru menjalankan container, saya ingin mengambil token dari log dan memakainya di wizard sehingga scanner tidak dapat mengambil alih setup.
Acceptance criteria:
- `/health` tanpa login tidak lagi mengembalikan `userConfigured`.
- `/v1/auth/setup` menolak permintaan tanpa token yang cocok bila token tersedia (dari log atau env).
- Token dicetak sekali di log; env `AIRIN_SETUP_TOKEN` opsional.
Prioritas: MUST

<a id="f15"></a>
### F15 — Rate-limit login per akun dan dokumentasi proxy (AUD-32)
Deskripsi: `/v1/auth/login` menambah budget per `userId`/email yang ditemukan, dan dokumentasi menjelaskan implikasi `AIRIN_TRUST_PROXY` untuk rate-limit.
User story: Sebagai operator di belakang proxy, saya ingin satu klien tidak mengunci login seluruh pengguna.
Acceptance criteria:
- 10 password salah untuk email yang sama tetap memicu 429 walau IP berganti.
- Satu IP proxy tidak menyebabkan seluruh login terblokir saat flag disetel.
Prioritas: MUST

<a id="f16"></a>
### F16 — Sanitasi pesan error (AUD-33)
Deskripsi: handler server melewati helper yang mencatat detail dan mengembalikan pesan generik di production.
User story: Sebagai pengguna, saya ingin melihat pesan error yang aman dan tidak membocorkan URL/ID internal dari provider.
Acceptance criteria:
- Jalur platform/admin tetap mendapat pesan terstruktur, tetapi URL/secret tidak muncul di respons.
- Development mode mempertahankan detail untuk debugging.
Prioritas: SHOULD

<a id="f17"></a>
### F17 — Test suite hijau (AUD-34)
Deskripsi: enam kegagalan berulang diperbaiki atau dihapus; timeout hanya dinaikkan untuk test yang memang spawn proses.
User story: Sebagai pengembang, saya ingin suite hijau sehingga regresi baru terlihat.
Acceptance criteria:
- `bun run test` di workspace terkait lulus lokal; 6 test yang gagal di audit tidak masuk daftar.
Prioritas: MUST

<a id="f18"></a>
### F18 — Advisory dependensi pada level aman (AUD-35)
Deskripsi: lockfile root dan `.docker/runtime-deps` diperbarui secara terarah per paket sesuai advisory; `bun audit` tidak menemukan critical/high yang dapat dicapai. Upgrade mengikuti manifest `.docker/runtime-deps` dan lockfile; override manual hanya bila tidak ada versi aman.
User story: Sebagai operator, saya ingin pemindaian keamanan tidak menandai Airin sebagai critical.
Acceptance criteria:
- `bun audit` pada kedua lockfile tidak menemukan critical di runtime dependency; high tersisa hanya pada paket yang tidak terjangkau.
- CI dependency-audit gagal bila ditemukan high/critical baru.
Prioritas: MUST

<a id="f19"></a>
### F19 — Endpoint publik dibatasi (AUD-36)
Deskripsi: `/health` dikembalikan ke `{ok:true}` atau dilindungi sesi; `/openapi.json` dan `/docs` memerlukan sesi atau hanya di loopback; `/healthz` dan `/readyz` tetap publik.
User story: Sebagai operator, saya ingin scanner tidak mendapatkan versi dan daftar API tanpa autentikasi.
Acceptance criteria:
- `/healthz` dan `/readyz` tetap publik.
- `/health`, `/openapi.json`, `/docs` memerlukan sesi atau hanya tersedia di loopback.
Prioritas: SHOULD

<a id="f20"></a>
### F20 — Demo credential dipindahkan ke konfigurasi deployment (AUD-37)
Deskripsi: demo host dan akun dibaca dari env deployment, bukan dari kode.
User story: Sebagai operator self-hosted, saya ingin kode demo tidak disertakan di build default.
Acceptance criteria:
- Build default tidak memuat email/host demo.
- Deployment demo tetap dapat menyalakan fitur dengan env.
Prioritas: SHOULD

<a id="f21"></a>
### F21 — Mengurus unused code dan dependensi (AUD-38)
Deskripsi: empat file unused dan dependensi `@fontsource-variable/inter` dihapus bila memang unused; modul billing dipertahankan di balik feature flag nonaktif default (karena ada rencana billing), dengan knip dikonfigurasi tidak melaporkannya sebagai unused melalui entry/wiring feature flag yang benar (bukan ignore buta).
User story: Sebagai pengembang, saya ingin `knip` bersih terhadap file dan dependensi yang benar-benar tidak dipakai, sementara modul billing yang direncanakan tidak dilaporkan sebagai noise.
Acceptance criteria:
- `bun run knip` tidak melaporkan empat file unused dan dependensi font setelah dihapus.
- `bun run knip` tidak melaporkan `apps/server/src/billing/` karena modul terbungkus feature flag nonaktif default dengan entry/wiring yang benar.
- Feature flag billing default nonaktif; modul tidak dieksekusi pada instalasi default.
Prioritas: SHOULD

<a id="f22"></a>
### F22 — Dokumentasi kontribusi tersedia (AUD-24)
Deskripsi: `CONTRIBUTING.md` memakai `docs/website/content/docs/contributing.mdx` existing sebagai sumber; `CONTRIBUTING.md` root menautkan atau menyalin isinya. Task memverifikasi bagian "Before you start building" yang dirujuk `AGENTS.md` ada; jika tidak ada, laporkan, jangan mengarang aturan.
User story: Sebagai kontributor, saya ingin menemukan panduan kontribusi sesuai rujukan di `AGENTS.md`.
Acceptance criteria:
- Setiap tautan ke `CONTRIBUTING.md` membuka dokumen yang berisi bagian "Before you start building" (atau tautan menunjuk ke `.mdx` yang memuatnya).
- Isi berasal dari `docs/website/content/docs/contributing.mdx`; bila bagian "Before you start building" tidak ada, task melaporkan tanpa mengarang.
Prioritas: MUST

<a id="f23"></a>
### F23 — Asset generated dikeluarkan dari tree (AUD-25)
Deskripsi: `generated_images/` dan `docs/website/tsconfig.tsbuildinfo` dikeluarkan dari tree dan ditambahkan ke `.gitignore`.
User story: Sebagai pengembang, saya ingin git hanya menyimpan artefak source.
Acceptance criteria:
- `git ls-files generated_images docs/website/tsconfig.tsbuildinfo` kosong setelah task.
- `.gitignore` memuat kedua pola.
Prioritas: SHOULD

<a id="f24"></a>
### F24 — Coverage gate (AUD-26)
Deskripsi: coverage saat ini report-only; setelah test suite F17 (AUD-34) hijau, tambahkan gate coverage tidak boleh turun dari baseline. Bukan gate per file.
User story: Sebagai pengembang, saya ingin coverage tidak turun diam-diam setelah suite kembali hijau.
Acceptance criteria:
- Workflow quality menambahkan gate yang menolak PR yang menurunkan coverage dari baseline, setelah F17/AUD-34 hijau.
- Gate berlaku pada level total, bukan per file.
- Baseline coverage diambil dari run hijau pertama setelah F17 selesai.
Prioritas: SHOULD

<a id="f25"></a>
### F25 — Kebijakan module size dilacak (AUD-21)
Deskripsi: size gate saat ini hanya memblokir file baru yang melintas ambang; file yang sudah besar tetap tumbuh. Ratchet baseline saat ini sehingga setiap commit yang menambah baris pada file di atas ambang wajib memisahkan tanggung jawab.
User story: Sebagai pengembang, saya ingin file yang sudah besar tidak bertambah tanpa disadari.
Acceptance criteria:
- Skrip `check-file-size.ts` (atau skrip baru) menolak commit yang menambah total baris file yang sudah di atas ambang 5.000 token, kecuali task tersebut secara eksplisit disertai pemecahan.
- Baseline file di atas ambang didokumentasikan dengan jumlah baris saat ini; ratchet mencegah pertumbuhan.
- Laporan rilis mencatat jumlah file yang masih di atas ambang dan trennya.
Prioritas: SHOULD

<a id="f26"></a>
### F26 — Keputusan desain isolasi tenant untuk resource bersama (AUD-29)
Deskripsi: satu install Airin dapat dipakai oleh beberapa perusahaan (organisasi) berbeda. Provider AI dan API key disediakan platform (dari kita) dan dikelola platform admin pada tingkat install; organisasi tidak membawa key sendiri dan tidak melihat key. Keputusan 001 (provider install-wide, default provider, satu builtin per tipe) tidak berubah. Resource berikut saat ini dipakai bersama tanpa `org_id`: `mcp_servers`, `skills`, `tools`, `workspace_settings`, `plugin_releases`, `platform_billing_settings`, kebijakan MFA, dan worker. Task ini menghasilkan dokumen keputusan (bukan perubahan kode) yang memetakan setiap resource bersama tersebut dan merekomendasikan mana yang tetap install-wide vs perlu isolasi per org, serta mengusulkan atribusi pemakaian provider per org sebagai dasar billing (yang selaras dengan rencana billing dan modul billing yang dipertahankan di [F21](PRD.md#f21)).
User story: Sebagai maintainer, saya ingin keputusan isolasi tenant didokumentasikan sebelum menjual Airin sebagai multi-tenant SaaS, agar perubahan berikutnya tidak diam-diam mengubah kepemilikan credential, API publik, atau data persisten; per-org API key tidak direncanakan.
Acceptance criteria:
- Dokumen keputusan (di folder fitur ini) memuat: (1) bukti aktual bahwa tabel `managed_secrets`, `mcp_servers`, `skills`, `tools`, `workspace_settings`, `plugin_releases`, dan `platform_billing_settings` tidak memiliki `org_id` (kutipan skema); (2) daftar resource install-wide lainnya (kebijakan MFA, worker, provider AI, API key); (3) rekomendasi per resource: tetap install-wide atau isolasi per org, dengan alasan — menegaskan bahwa provider AI dan API key tetap install-wide dan dikelola platform admin; (4) usulan atribusi pemakaian provider per org sebagai dasar billing (selaras dengan [F21](PRD.md#f21)); (5) analisis dampak terhadap credential existing, API publik, dan data persisten; (6) prasyarat migrasi bila opsi isolasi dipilih untuk suatu resource.
- Tidak ada perubahan kode, credential, API publik, atau data persisten sebagai hasil task ini.
- Per-org API key tidak direncanakan.
- Hasil dokumen masih perlu disetujui maintainer sebelum perubahan schema/API; ini dicatat sebagai keputusan lanjutan, bukan blocker dokumen ini.
Prioritas: MUST

## 6. Aturan bisnis
- **Passkey enrollment**: bukti password sekali pakai memiliki TTL 5 menit, terikat session/user/tujuan, dan hanya bisa dipakai satu kali. Pendaftaran passkey pertama tidak membutuhkan bukti. Enam kegagalan test (AUD-34/F17) diperbaiki pada Phase 1 sebagai prasyarat keandalan CI, tetapi phase lain tidak menunggu Phase 1 selesai kecuali dinyatakan di tabel phase TRD.
- **Password change**: pembatalan token reset atomik dengan pembaruan password; token yang sudah terpakai tidak diproses ulang.
- **ACP access**: anggota yang tidak memiliki hak kelola profile (owner/admin profile) dilarang membaca atau mengganti ACP draft, termasuk untuk profile private.
- **Cognito delete**: file attachment yang dibuat setelah cleanup menjadi tanggung jawab handler yang menyimpannya, bukan sweep periodik.
- **MCP cancel**: best effort; tool tidak mengklaim efek samping yang sudah terjadi di sisi remote dapat dibatalkan.
- **Automation lease**: satu lease per install; klaim occurrence harus durable dan idempoten. Worker lain yang mencoba claim yang sama dilewati tanpa error.
- **Updater count**: baris count harus memiliki jumlah entri sama dengan skema; kegagalan apapun membatalkan upgrade.
- **Script CI**: PR yang menyentuh `scripts/**` memicu minimal satu workflow shell syntax + fixture updater.
- **Type-check**: root script `bun run typecheck` memakai subset server+package dengan baseline error disetujui maintainer; baseline tidak boleh bertambah.
- **Bun version**: satu file `.bun-version` dipakai semua workflow; tidak ada nilai hard-coded.
- **Plugin bundle**: setiap perubahan `src` plugin wajib rebuild dan lolos `git diff --exit-code`.
- **UI platform**: operasi delete permanen hanya aktif untuk org yang sudah diarsip dan user yang sudah di-disable.
- **Waitlist**: default off; operator menyalakan via env deployment. Summit tidak lagi menulis audit log; memakai kolom existing `waitlist_entries` tanpa kolom JSON baru.
- **Setup token**: token acak 24 byte, dicetak sekali di log, tidak disimpan. Env `AIRIN_SETUP_TOKEN` opsional. `/health` tidak mengungkap `userConfigured`.
- **Rate-limit login**: budget 10/menit per IP dan tambahan 10/menit per `userId`/email yang berhasil diidentifikasi.
- **Error sanitization**: respons production tidak memuat URL/secret provider; pesan generik + request-id.
- **Test suite**: enam kegagalan lama diperbaiki di Phase 1; phase lain tidak diblokir oleh task ini karena tidak ada dependensi struktural ke Phase 1 kecuali yang tercantum di TRD.
- **Advisory**: critical di runtime lockfile tidak diperbolehkan; high hanya pada paket yang terbukti tidak terjangkau. Upgrade terarah per paket yang teridentifikasi di `bun audit`, mengikuti manifest `.docker/runtime-deps` dan lockfile; tanpa `bun install --latest` massal; override manual hanya bila tidak ada versi aman.
- **Demo credentials**: build default tidak menyertakan `demo@getairin.cloud`/`demo1234`.
- **Unused code**: billing module dipertahankan di balik feature flag nonaktif default (ada rencana billing); knip dikonfigurasi melalui entry/wiring feature flag yang benar sehingga tidak melaporkan billing. Empat file unused dan dependensi font dihapus bila memang unused.
- **Generated assets**: `generated_images/` dan `tsconfig.tsbuildinfo` di-gitignore; histori tidak ditulis ulang tanpa persetujuan maintainer.
- **Coverage**: report-only sekarang; setelah F17 (AUD-34) hijau, tambahkan gate coverage tidak boleh turun dari baseline (level total, bukan per file).
- **Isolasi tenant (AUD-29)**: satu install multi-perusahaan; provider AI dan API key tetap install-wide, dikelola platform admin; organisasi tidak membawa key sendiri dan tidak melihat key. Keputusan 001 tidak berubah. Task [F26](PRD.md#f26) mendokumentasikan rekomendasi per resource bersama (termasuk `mcp_servers`, `skills`, `tools`, `workspace_settings`, `plugin_releases`, `platform_billing_settings`, kebijakan MFA, worker) dan usulan atribusi pemakaian provider per org sebagai dasar billing. Tidak ada perubahan credential, API publik, atau data persisten sebagai hasil task ini; per-org API key tidak direncanakan.

## 7. Metrik keberhasilan
- 100% acceptance criteria di 32 task terpenuhi.
- Suite lokal untuk file yang disentuh kembali hijau untuk enam kegagalan yang tercatat di audit.
- `bun audit` pada lockfile runtime tidak menemukan critical baru selama 30 hari.
- Workflow script dan plugin-build berjalan pada setiap PR yang relevan selama 14 hari tanpa alarm palsu.
- UI platform admin dipakai oleh paling sedikit satu operator dalam review internal dan tidak ada laporan kebutuhan curl.
- Coverage tidak turun dari baseline setelah gate aktif.

## 8. Batasan
- [F26](PRD.md#f26) hanya menghasilkan dokumen keputusan isolasi; tidak ada perubahan credential, API publik, atau data persisten; per-org API key tidak direncanakan.
- [F21](PRD.md#f21) tidak menghapus modul billing karena ada rencana billing; hanya feature-flag dan konfigurasi knip.
- [F22](PRD.md#f22) memakai `docs/website/content/docs/contributing.mdx` existing sebagai sumber; task tidak mengarang pedoman baru.
- Tidak ada uji jaringan luar, provider asli, atau load test.
- Bahasa UI mengikuti pola existing (Inggris untuk label, Indonesia untuk panduan bila relevan).
- Semua perubahan harus kompatibel dengan instalasi existing; migrasi bersifat aditif kecuali dinyatakan lain.
- Task auditor tidak mengubah kode; task plan ini hanya akan dieksekusi setelah maintainer menyetujui.

## 9. Perubahan terhadap platform
- UI `/platform` mendapat tab audit log dan tombol delete permanen pada org/user yang sudah diarsipkan/dinonaktifkan.
- `AIRIN_ENABLE_PUBLIC_WAITLIST` (nama sementara) menjadi flag deployment baru; default off.
- `AIRIN_SETUP_TOKEN` opsional: bila tidak disetel, server mencetak token sekali pakai.
- `AIRIN_ENABLE_BILLING` (nama sementara) menjadi feature flag baru; default nonaktif. Modul billing existing dibungkus flag; knip dikonfigurasi tidak melaporkannya.
- Dokumentasi `AIRIN_TRUST_PROXY` ditambah catatan tentang rate-limit per akun.
- Tidak ada perubahan API publik; penambahan field `version` dan `status` pada response `GET /v1/platform/audit-events` tidak dilakukan, cukup UI yang mengonsumsi response existing.
- [F26](PRD.md#f26) tidak menghasilkan perubahan platform; hanya dokumen keputusan.

## 9a. Pemetaan AUD ke fitur, phase, dan task

| AUD | Fitur | Phase | Task |
|---|---|---|---|
| AUD-12 | [F1](PRD.md#f1) | 2 | [T2.1](<Plan - Phase 2.md#t2-1>) |
| AUD-13 | [F2](PRD.md#f2) | 2 | [T2.2](<Plan - Phase 2.md#t2-2>) |
| AUD-14 | [F3](PRD.md#f3) | 2 | [T2.3](<Plan - Phase 2.md#t2-3>) |
| AUD-15 | [F4](PRD.md#f4) | 3 | [T3.1](<Plan - Phase 3.md#t3-1>) |
| AUD-16 | [F5](PRD.md#f5) | 3 | [T3.2](<Plan - Phase 3.md#t3-2>) |
| AUD-17 | [F6](PRD.md#f6) | 3 | [T3.3](<Plan - Phase 3.md#t3-3>) |
| AUD-18 | [F7](PRD.md#f7) | 3 | [T3.4](<Plan - Phase 3.md#t3-4>) |
| AUD-19 | [F8](PRD.md#f8) | 4 | [T4.1](<Plan - Phase 4.md#t4-1>) |
| AUD-20 | [F9](PRD.md#f9) | 1 | [T1.2](<Plan - Phase 1.md#t1-2>) |
| AUD-21 | [F25](PRD.md#f25) | 1 | [T1.7](<Plan - Phase 1.md#t1-7>) (ratchet size) |
| AUD-22 | [F10](PRD.md#f10) | 1 | [T1.3](<Plan - Phase 1.md#t1-3>) |
| AUD-23 | [F11](PRD.md#f11) | 4 | [T4.2](<Plan - Phase 4.md#t4-2>) |
| AUD-24 | [F22](PRD.md#f22) | 6 | [T6.1](<Plan - Phase 6.md#t6-1>) |
| AUD-25 | [F23](PRD.md#f23) | 1 | [T1.6](<Plan - Phase 1.md#t1-6>) |
| AUD-26 | [F24](PRD.md#f24) | 1 | [T1.1](<Plan - Phase 1.md#t1-1>) |
| AUD-28 | [F12](PRD.md#f12) | 5 | [T5.1](<Plan - Phase 5.md#t5-1>), [T5.2](<Plan - Phase 5.md#t5-2>) |
| AUD-29 | [F26](PRD.md#f26) | 6 | [T6.2](<Plan - Phase 6.md#t6-2>) |
| AUD-30 | [F13](PRD.md#f13) | 5 | [T5.3](<Plan - Phase 5.md#t5-3>) |
| AUD-31 | [F14](PRD.md#f14) | 5 | [T5.4](<Plan - Phase 5.md#t5-4>) |
| AUD-32 | [F15](PRD.md#f15) | 5 | [T5.5](<Plan - Phase 5.md#t5-5>) |
| AUD-33 | [F16](PRD.md#f16) | 5 | [T5.6](<Plan - Phase 5.md#t5-6>) |
| AUD-34 | [F17](PRD.md#f17) | 1 | [T1.1](<Plan - Phase 1.md#t1-1>) |
| AUD-35 | [F18](PRD.md#f18) | 1 | [T1.4](<Plan - Phase 1.md#t1-4>) |
| AUD-36 | [F19](PRD.md#f19) | 5 | [T5.7](<Plan - Phase 5.md#t5-7>) |
| AUD-37 | [F20](PRD.md#f20) | 5 | [T5.8](<Plan - Phase 5.md#t5-8>) |
| AUD-38 | [F21](PRD.md#f21) | 1 | [T1.5](<Plan - Phase 1.md#t1-5>) |

<a id="keputusan-terbuka"></a>
## 10. Keputusan terbuka
| ID | Keputusan | Opsi | Rekomendasi | Alasan | Jawaban |
|---|---|---|---|---|---|
| PRD-D1 | Isi CONTRIBUTING.md (terkait [F22](PRD.md#f22)) | Maintainer menulis / pakai `.mdx` existing | Pakai `docs/website/content/docs/contributing.mdx` sebagai sumber; `CONTRIBUTING.md` root menautkan atau menyalin isinya; verifikasi bagian "Before you start building" ada | Audit bukan tempat mengarang pedoman; sumber sudah ada | DISETUJUI: pakai `contributing.mdx` existing; CONTRIBUTING.md root menautkan atau menyalin isinya; verifikasi bagian "Before you start building" yang dirujuk AGENTS.md ada; jika tidak ada, laporkan, jangan mengarang aturan |
| PRD-D2 | Perlakuan coverage setelah F17 hijau (terkait [F24](PRD.md#f24)) | Tetap report-only / gate baseline total | Report-only sekarang; setelah F17 hijau, gate coverage tidak boleh turun dari baseline (level total, bukan per file) | Gate baseline total menghindari false positive per file | DISETUJUI: report-only sekarang; setelah F17/AUD-34 test suite hijau, tambahkan gate coverage tidak boleh turun dari baseline. Bukan gate per file |
| PRD-D3 | Lokasi UI audit log (terkait [F12](PRD.md#f12)) | Tab baru di `/platform` / halaman terpisah `/platform/audit` | Tab baru di `/platform` | Tidak menambah routing baru | DISETUJUI: tab baru di `/platform` |
| PRD-D4 | Setup token (terkait [F14](PRD.md#f14)) | Wajib env / cetak sekali di log | Cetak sekali di log; env `AIRIN_SETUP_TOKEN` opsional | Self-hosted tidak perlu menyiapkan env manual | DISETUJUI: token dicetak sekali di log server; env `AIRIN_SETUP_TOKEN` opsional |
| PRD-D5 | Penanganan advisory dependensi (terkait [F18](PRD.md#f18)) | Patch minor per paket / override manual | Upgrade terarah per paket sesuai advisory; ikut manifest `.docker/runtime-deps` dan lockfile; override manual hanya bila tidak ada versi aman | Upgrade terarah, mengikuti aturan runtime deps; tanpa `bun install --latest` massal | DISETUJUI: upgrade per paket sesuai advisory, mengikuti manifest `.docker/runtime-deps` dan lockfile; override manual hanya bila tidak ada versi aman |
| PRD-D6 | Kebijakan coverage gate (terkait [F24](PRD.md#f24)) — disamakan dengan PRD-D2 | Report-only selamanya / gate baseline bertahap | Sama dengan PRD-D2 | Redundansi; disamakan | DISETUJUI: sama dengan PRD-D2 — report-only sekarang; setelah F17 hijau, gate baseline total |
| PRD-D7 | Model isolasi tenant (terkait [F26](PRD.md#f26)) | Satu install per pelanggan / satu install multi-tenant | Satu install multi-perusahaan; provider AI dan API key tetap install-wide dikelola platform admin; organisasi tidak membawa key sendiri dan tidak melihat key | Sudah menjadi pola penggunaan aktual; provider disediakan platform | DISETUJUI: satu install multi-perusahaan; provider AI dan API key milik platform tingkat install, dikelola platform admin; organisasi tidak membawa key sendiri dan tidak melihat key. Tidak mengubah keputusan 001 (provider install-wide, default provider, satu builtin per tipe). Task [T6.2](<Plan - Phase 6.md#t6-2>) memetakan setiap resource bersama lain yang saat ini tanpa `org_id` (`mcp_servers`, `skills`, `tools`, `workspace_settings`, `plugin_releases`, `platform_billing_settings`, kebijakan MFA, worker) dan merekomendasikan mana yang tetap install-wide vs perlu isolasi per org, plus atribusi pemakaian provider per org sebagai dasar billing. Hasil T6.2 masih perlu disetujui sebelum perubahan schema/API; catat itu sebagai keputusan lanjutan, bukan blocker dokumen ini. Jangan merencanakan per-org API key |
