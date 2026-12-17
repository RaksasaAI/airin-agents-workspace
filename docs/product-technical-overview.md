# Product & Technical Overview

**Airin — platform agen AI untuk tim**

| Informasi dokumen | Nilai |
| --- | --- |
| Repositori | `RaksasaAI/new-airin` |
| Baseline kode | `ba8cb4006caf73f4feeceb9e48c11809dca06add` |
| Versi root package | `0.4.74` |
| Tanggal kajian | 16 Desember 2026 |
| Pembaca | Pimpinan produk, pemilik bisnis, engineering, security, dan operasional |
| Dasar penyusunan | Deep scan berbasis risiko, audit source, test suite dan check statis, uji keamanan runtime pada instance terisolasi, penelusuran setiap menu |
| Screenshot | Hanya di versi PDF: setiap menu dan fitur yang diuji, serta halaman bukti pengujian |
| Klasifikasi | Internal; memuat ringkasan temuan keamanan |
| Dokumen pendamping | [Laporan audit lengkap](./repository-audit.md) · [PDF audit](./repository-audit.pdf) |

Dokumen ini disusun **setelah audit repositori dan pengujian runtime**. Aplikasi dijalankan pada instance terisolasi (data sementara, akun uji palsu, tanpa key provider asli). Setiap menu dibuka sebagai platform admin dan sebagai member. Fitur yang sudah diuji dibedakan dari fitur yang hanya ditemukan di kode. Rekomendasi adalah usulan berdasarkan audit, bukan komitmen roadmap resmi.

## Daftar Isi

**A. Gambaran Umum**

- [A1. Ringkasan Eksekutif](#a1)
- [A2. Tentang Platform Ini](#a2)
- [A3. Product Capabilities](#a3)
- [A4. Cara Kerja Platform Ini](#a4)
- [A5. Pengguna & Peran](#a5)
- [A6. Fitur per Menu](#a6)
- [A7. Kondisi Saat Ini](#a7)
- [A8. Temuan Utama & Dampak Bisnis](#a8)
- [A9. Rekomendasi & Roadmap](#a9)

**B. Referensi Teknis / Engineering**

- [B1. Arsitektur & Tech Stack](#b1)
- [B2. Struktur Repositori & Kualitas Kode](#b2)
- [B3. Alur Pemrosesan Pesan: Webhook sampai Balasan](#b3)
- [B4. Model Akses & Keamanan](#b4)
- [B5. Referensi Teknis per Modul](#b5)
- [B6. Daftar Temuan Teknis](#b6)
- [B7. Rekomendasi Engineering](#b7)

**C. Lampiran**

- [C1. Glosarium](#c1)
- [C2. Metodologi & Batasan](#c2)

## A. Gambaran Umum

<a id="a1"></a>
### A1. Ringkasan Eksekutif

Airin menyediakan satu tempat untuk menggunakan dan mengelola agen AI bersama tim. Pengguna dapat berbicara dengan agen melalui dashboard, terminal, desktop, atau channel pesan. Setiap agen memiliki identitas, instruksi, model, memory, dan kemampuan yang dipilih melalui konfigurasi.

Nilai produk terletak pada **satu runtime dengan beberapa organisasi**, bukan sekadar antarmuka chat. Agen dapat membaca pengetahuan, menggunakan tool, berhubungan dengan aplikasi eksternal, dan menjalankan otomasi. Tim tetap menentukan tujuan, akses, persetujuan, dan tindakan yang berisiko.

Hasil kajian menunjukkan fondasi implementasi yang luas: aplikasi web dan API bersama, pemisahan organisasi, riwayat persisten, worker channel, plugin, serta mekanisme backup. Audit mencatat **38 temuan: 11 high, 20 medium, dan 7 low**. Prioritasnya ialah jalur autentikasi alternatif, identitas tenant/pemilik, keutuhan data saat recovery, dan keandalan otomasi (AUD-01–19). Kajian framework dan struktur repo menambah tujuh temuan (AUD-20–26). Issue AI Providers yang dilaporkan pengguna sudah direproduksi (AUD-27).

**Hasil pengujian runtime.** Batas utama antar organisasi dan peran bertahan: 28 uji akses lintas organisasi dan peran lulus, serta tidak ditemukan jalur CSRF, SSRF, path traversal, atau stored XSS. Pengujian menemukan sebelas temuan baru (AUD-28–38). Yang paling penting untuk instalasi yang terbuka ke internet: request anonim dapat menulis ke audit log keamanan (AUD-30), instalasi yang belum disetup dapat diambil alih (AUD-31), dan satu orang dapat memblokir semua login di belakang proxy (AUD-32). Test suite juga merah: 6 test gagal secara konsisten (AUD-34).

**Model platform.** Airin adalah **multi-workspace dalam satu instalasi**, bukan multi-tenant SaaS penuh. Data dipisahkan per organisasi, tetapi AI provider dan key-nya, katalog tool/skill/MCP, plugin, serta pengaturan model dipakai bersama oleh semua organisasi (AUD-29).

**Kesimpulan keputusan:** gunakan hasil ini untuk menentukan gerbang kesiapan dan urutan perbaikan. Jangan menyebut platform telah hardened, semua integrasi lulus uji, atau target RAM telah tercapai. Tidak ada kode aplikasi yang diubah dalam pekerjaan ini.

Rujukan: [README](../README.md), [arsitektur](../ARCHITECTURE.md), [audit](./repository-audit.md).

<a id="a2"></a>
### A2. Tentang Platform Ini

**Masalah yang ditangani.** Tim memerlukan agen dengan tugas dan akses berbeda, pengetahuan yang dapat digunakan kembali, serta kanal interaksi yang tidak bergantung pada satu operator. Airin memusatkan konfigurasi dan eksekusi tersebut pada satu server.

**Konsep produk utama:**

- **Organization:** ruang kerja (workspace) di dalam satu instalasi. Batas data pada level aplikasi, bukan tenant SaaS yang terpisah penuh.
- **Profile/agent:** identitas dan konfigurasi agen; bukan pengguna manusia atau proses tersendiri untuk setiap chat.
- **Session:** percakapan dengan pemilik, channel, konfigurasi, dan riwayatnya.
- **Capability:** tool, skill, connector, atau plugin yang boleh digunakan agen.
- **Automation:** pekerjaan terjadwal, sekali-jalan, atau dipicu webhook; memiliki catatan run dan hasil.

**Pilihan penggunaan.** Repositori mendukung self-hosting berbasis Bun, image Docker, dan aplikasi desktop Electron. README juga menyebut managed hosting, tetapi layanan hosting tersebut tidak diperiksa. CLI dan channel adalah klien dari API yang sama, bukan runtime model terpisah.

**Batas produk.** Pemisahan organisasi tidak sama dengan sandbox sistem operasi. Tool shell, custom code, plugin, dan stdio MCP dapat menggunakan hak service account. Deployment standar memakai satu server, SQLite, dan filesystem lokal; high availability multi-node tidak dibuktikan oleh desain ini.

**Model multi-workspace.** Satu instalasi memiliki satu database SQLite, satu `config.ini`, dan satu service account. Hanya ada satu operator, yaitu **platform admin** (`users.is_platform_admin`). Tidak ada lapisan tenant di atas organisasi, dan satu akun user dapat menjadi anggota beberapa organisasi.

| Dipisah per organisasi | Dipakai bersama semua organisasi |
| --- | --- |
| Agent/profile, session, memory, file, Vault | AI provider dan API key (`config.ini` + `managed_secrets` scope global); hanya platform admin yang dapat mengubahnya |
| Member dan role, undangan, kuota LLM | Katalog `mcp_servers`, `skills`, `tools`; organisasi hanya memilih item per agen |
| Automation, channel, Composio | `workspace_settings` (model vision/transcription/image), `plugin_releases`, billing, kebijakan MFA |
| | Worker PM2, filesystem, dan service account |

**Arti bisnisnya:** model ini cocok untuk **satu instalasi per pelanggan**. Bila satu instalasi melayani beberapa pelanggan, setiap pelanggan tidak dapat memakai key, model, atau MCP sendiri, dan biaya LLM tercampur di level provider (AUD-29). Keputusan model produk perlu dibuat sebelum dijual sebagai SaaS multi-tenant.

<!-- pdf-shots: workspace-model -->

<a id="a3"></a>
### A3. Product Capabilities

| Kapabilitas | Yang ditemukan dalam implementasi | Nilai bagi pengguna / batas penting |
| --- | --- | --- |
| Identitas agen | Profile, model, system prompt, `SOUL.md`, `STYLE.md`, `INSTRUCTIONS.md`, `MEMORY.md` | Tugas dan gaya kerja berbeda per agen |
| Percakapan | Chat streaming, riwayat, branch, child chat, Cognito, questionnaire, todo | Interaksi berkelanjutan; Cognito tidak menyimpan riwayat session normal |
| Pengetahuan & memory | Knowledge base, memory profile/organisasi, Vault, skill review | Konteks tim dapat digunakan ulang; correctness memory perlu perbaikan AUD-07 |
| Tool execution | Builtin, custom JavaScript/Python, shell, MCP, Composio | Mengubah chat menjadi aksi; akses harus dibatasi sesuai kebutuhan |
| Kolaborasi agen | Group chat, `send_to_bot`, sub-agent, aturan per turn kind | Pembagian tugas tanpa memberikan semua tool pada setiap turn |
| Otomasi | Cron, `runAt`, signed webhook, run/step history, delivery | Pekerjaan rutin; AUD-08/09/17 memengaruhi ketepatan eksekusi |
| Channel | Workspace Telegram, WhatsApp, Discord, Slack, Teams | Akses dari aplikasi pesan; transport dan dukungan file berbeda per channel |
| Ekstensi | Plugin, skills, connector, halaman UI plugin yang diaktifkan | Menambah kemampuan tanpa menaruh semuanya di core |
| Administrasi | Organisasi, anggota, undangan, auth/MFA, worker, usage, audit, export/import | Kontrol akses dan operasi; bukan bukti kepatuhan atau billing lengkap |
| Media & meeting | Menu Design dan Google Meet; adapter/provider terkait | Bergantung pada konfigurasi, izin, provider, dan proses tambahan |

Status tabel adalah **tersedia dalam source**, bukan hasil uji integrasi live. Tidak ada klaim semua provider, channel, atau model bekerja pada setiap instalasi.

<a id="a4"></a>
### A4. Cara Kerja Platform Ini

1. **Siapkan organisasi dan provider.** Admin menentukan model, kredensial, anggota, serta kebijakan akses.
2. **Pilih atau konfigurasikan agen.** Profile menentukan instruksi, memory, skill, dan tool yang boleh digunakan.
3. **Mulai interaksi.** Pesan datang dari web/CLI/desktop atau bridge channel. Sistem memeriksa identitas dan konteks organisasi.
4. **Jalankan satu turn.** Server mengambil session, memasang lock, menyusun prompt, lalu menjalankan loop model dan tool yang diizinkan.
5. **Simpan dan tampilkan hasil.** Riwayat normal disimpan di SQLite. Web menerima event streaming; bridge menyesuaikan hasil untuk channel tujuan.
6. **Kelola pekerjaan berulang dan hasilnya.** Worker menjalankan otomasi, mengirim notifikasi, dan melaporkan status. Admin memantau usage, worker, backup, dan audit.

Pengguna tidak perlu melihat susunan modul tersebut untuk memakai chat. Namun admin harus memahami bahwa penugasan tool merupakan pemberian wewenang nyata, terutama untuk filesystem, shell, akun SaaS, dan channel eksternal.

Perbedaan penting: respons awal webhook dapat berarti **pesan diterima**, bukan **pekerjaan selesai**. Penjelasan teknis terdapat pada B3.

<a id="a5"></a>
### A5. Pengguna & Peran

| Aktor | Tanggung jawab utama | Batas akses |
| --- | --- | --- |
| Platform admin | Seluruh instalasi: organisasi, provider bersama, user, backup, plugin; halaman **Platform** (`/platform`) | Tetap mengikuti guard route; audit log, hapus org permanen, dan erase user belum ada UI (AUD-28) |
| Organization admin | Mengelola organisasi, anggota, sumber daya dan konfigurasi yang diizinkan | Tidak otomatis berhak mengelola tenant lain atau semua konfigurasi platform |
| Member | Menggunakan agen, kolaborasi, integrasi pribadi, dan resource yang boleh diakses | Kepemilikan/sharing resource tetap berlaku; bukan akses penuh ke semua agen |
| Pemilik profile | Mengelola bagian agen yang menjadi miliknya, sesuai kebijakan | Ini hubungan kepemilikan, bukan role organisasi tambahan |
| Pengguna channel | Mengirim pesan melalui akun/channel yang telah dipasangkan | Identitas channel berbeda dari user Airin; pairing dan allowlist harus benar |
| Operator deployment | Host, TLS, secret key, backup, resource dan pemulihan | Hak host lebih luas daripada role aplikasi |

**Mode Simple dan Advanced bukan role keamanan.** Simple menonjolkan daftar tim/agen, Marketplace, Vault, dan menu akun. Advanced menampilkan navigasi konfigurasi dan pekerjaan lebih lengkap. Menyembunyikan menu tidak menggantikan pemeriksaan izin di server.

**Hasil uji peran (runtime):** member yang membuka `/platform`, `/settings/providers`, `/workers`, atau `/settings/tools` diarahkan kembali ke `/chat`. Pemeriksaan server juga menolak request API yang sama (403), jadi pembatasan tidak hanya di menu.

<!-- pdf-shots: roles -->

Rujukan: [org guards](../apps/server/src/http/org-guards.ts), [navigasi](../apps/web/src/lib/navigation.ts), [sidebar Simple](../apps/web/src/components/OwnerTeamSidebar.tsx).

<a id="a6"></a>
### A6. Fitur per Menu

Nama menu dapat berubah menurut bahasa, mode UI, role, dan plugin yang aktif. Tabel merujuk route serta navigasi source, bukan semata tampilan screenshot.

| Menu / halaman | Route utama | Fungsi dan batas akses |
| --- | --- | --- |
| New chat / Chat | `/chat`, `/chat/:profileId/:sessionId` | Memulai/melanjutkan session, mengirim pesan, menerima jawaban; harus berhak atas agen/session |
| Agent | `/profiles?profile=<id>` | Konfigurasi profile dan capability; tab mengikuti role, kepemilikan, dan jenis agen |
| Groups | `/groups`, `/groups/:groupId` | Percakapan beberapa agen; akses organisasi/resource tetap berlaku |
| Marketplace | `/marketplace` | Melihat dan memasang agen dari katalog; aksi mengikuti peran/kebijakan |
| Plugins / Connectors hub | `/connectors`, `/integrations` | Hub plugin, skills, dan connector; member melihat subset yang diizinkan |
| Plugin terpasang | `/plugins/:pluginId` | Halaman kontribusi plugin yang enabled dan mempunyai UI; bukan daftar tetap |
| Design | `/design` | Membuat media melalui provider yang dikonfigurasikan; akses mengikuti kebijakan integrasi |
| Automations | `/automations` | Kelola trigger, pekerjaan, run dan hasil; tampil berbeda menurut mode |
| Company Vault | `/vault` | Catatan organisasi dan relasi pengetahuan; scope organisasi |
| Browse Files | `/files` | Melihat/mengelola artifact sesuai scope resource dan pembuat |
| Organization | `/organization`, `/organization/teams/:teamId` | Anggota, tim dan pengaturan organisasi; hak baca tidak berarti hak semua mutasi |
| Google Meet | `/google-meet` | Capture/transkrip meeting; bergantung izin dan integrasi |
| Notifications | `/notifications` | Inbox notifikasi pengguna |
| Guide / Panduan | `/guide`, `/guide/:slug` | Panduan pengguna yang sudah login |
| Settings hub | `/settings` | Titik masuk konfigurasi; kartu/menu mengikuti akses |
| Preferences | `/settings/preferences` | Tampilan, bahasa, personalisasi, session, MFA dan preferensi akun |
| AI Providers | `/settings/providers` | Konfigurasi provider dan model; route UI platform-admin-only |
| Tools | `/settings/tools` | Daftar/konfigurasi tool untuk admin organisasi/platform |
| Tool Playground | `/system/playground/:toolId` | Uji tool yang diizinkan; akses admin, bukan tool bebas bagi semua member |
| Skills | `/settings/skills` | Pengelolaan skills untuk admin; detail `/profiles/skills/:skillId` memakai guard platform admin |
| Custom connectors / MCP | `/settings/mcp` | Pengelolaan server MCP untuk admin organisasi/platform |
| Plugin management | `/settings/plugins`, `/settings/plugins/:pluginId` | Instalasi/lifecycle organisasi; pengelolaan rilis memiliki hak platform tersendiri |
| Usage | `/settings/usage` | Penggunaan token/biaya untuk admin; bukan sistem invoice yang telah diaudit |
| Workers | `/workers` | Status/kontrol proses worker untuk admin organisasi/platform |
| Integration settings | `/settings/connections/:section` | Composio, notifikasi, coding agents, error tracking; hak akses berbeda per section |
| Platform overview | `/platform` | Platform admin: total organisasi, user, token, estimasi biaya, tabel per organisasi, trial days, waitlist. Belum ada audit log (AUD-28) |

**Tab detail agen:** Prompt, Channels, Behavior, Tools, Connectors, Skills, dan Tests dibangun secara kondisional. Prompt/Channels mempertimbangkan pemilik/admin; Channels tidak muncul untuk super profile; Tests mengikuti akses integrasi.

**Hasil uji menu (runtime):** semua menu pada tabel dibuka sebagai platform admin di mode Simple dan Advanced, termasuk tujuh tab agen dan tiga bagian integrasi. Semua halaman terbuka tanpa error yang terlihat. `/tasks` mengarah ke `/automations`, `/status` ke `/workers`, `/system` ke `/settings/tools`, dan `/integrations` ke `/connectors`. Chat menjawab dalam mode offline karena tidak ada key provider. Nama agen berisi HTML ditampilkan sebagai teks biasa. Halaman plugin dan Google Meet hanya dibuka; integrasinya tidak diuji.

<!-- pdf-shots: menu-gallery -->

Rujukan: [route web](../apps/web/src/App.tsx), [navigation/access predicates](../apps/web/src/lib/navigation.ts), [profile tabs](../apps/web/src/pages/profiles/profile-config-tab.tsx), [peta panduan](./panduan-pengguna/00-peta-halaman.md).

<a id="a7"></a>
### A7. Kondisi Saat Ini

| Dimensi | Kondisi yang ditemukan | Yang belum dibuktikan |
| --- | --- | --- |
| Cakupan produk | Web, API, CLI, desktop, channel, tool, memory, otomasi, plugin ada di repo | Penerimaan pengguna dan setiap integrasi end-to-end |
| Multi-workspace | Middleware org, role guard, ownership, scoped persistence; 28 uji akses lintas org dan peran lulus di runtime | Isolasi provider/katalog per pelanggan (AUD-29); AUD-03/04/14 menunjukkan pengecualian |
| Autentikasi | Session, password, MFA/passkey, undangan dan recovery tersedia | Kesetaraan proteksi seluruh entry point; AUD-01/02/12/13 masih terbuka |
| Persistensi | SQLite, migrasi, files, riwayat session, export/import | Semua skenario migrasi/restore lama aman saat runtime |
| Keandalan | Lock, deadline, heartbeat, run history, retry/dedupe tertentu tersedia | Exactly-once menyeluruh atau distribusi kerja multi-node |
| Resource | Target repo 512 MB; cache chat tersimpan memiliki batas idle eviction | RSS aktual, kapasitas tenant, throughput, dan beban worker penuh |
| Quality gates | Dijalankan: 5.195 test (5.159 lulus, 20 gagal; 6 gagal konsisten), `knip` merah, `bun audit` 48 advisory | Suite hijau (AUD-34); type check server (AUD-20); coverage aktual |
| Keamanan runtime | CSRF, revocation session, isolasi org, blok SSRF image proxy, escape XSS bertahan | Endpoint publik menulis audit log (AUD-30), setup tanpa token (AUD-31), lockout login (AUD-32) |
| Dokumentasi | README, arsitektur, threat model, panduan dan backlog tersedia | Semua dokumen selalu sama dengan source; `CONTRIBUTING.md` root tidak ditemukan |

**Status audit:** temuan masih berupa backlog lokal. Tidak ada remediasi, deployment, atau penutupan issue dalam tugas ini. Tidak ada skor maturity numerik karena tidak ada rubric dan data operasional yang cukup untuk menghitungnya.

<a id="a8"></a>
### A8. Temuan Utama & Dampak Bisnis

Dampak berikut merupakan **inferensi dari jalur kode**, bukan catatan insiden atau kerugian terukur.

| Tema risiko | ID audit | Dampak bisnis potensial |
| --- | --- | --- |
| Pengambilalihan akun / faktor login | AUD-01, 02, 12, 13 | Akses tidak sah, pemulihan akun berulang, dan hilangnya kepercayaan pengguna |
| Identitas tenant dan agen | AUD-03, 04, 14 | Pekerjaan memakai identitas/hak yang salah; biaya investigasi dan koreksi akses |
| Recovery dan updater | AUD-06, 11, 18 | Data tidak utuh, pemulihan lebih lama, gangguan operasi; AUD-11 memerlukan akses tulis volume updater |
| Memory salah | AUD-07 | Agen kehilangan fakta yang masih benar; jawaban dan keputusan kerja dapat memburuk |
| Otomasi hilang / ganda | AUD-08, 09, 17 | Pengingat terlewat, notifikasi berulang, atau aksi eksternal dijalankan dua kali |
| Network dan pembatalan tool | AUD-05, 16 | Permintaan menuju tujuan terlarang atau tetap berjalan setelah pengguna menekan Stop |
| Privasi dan kapasitas | AUD-10, 15 | Export dapat menghabiskan RAM; attachment Cognito dapat tertinggal sampai restart sweep |
| Jangkauan CI | AUD-19 | Perubahan script recovery/deploy dapat lolos tanpa workflow kualitas utama |
| Framework dan struktur repo | AUD-20–26 | Error tipe dan bundle plugin yang tidak sesuai source dapat lolos ke rilis; perubahan di modul besar lebih lambat dan berisiko |
| Konfigurasi AI Providers | AUD-27 | Admin tidak dapat menambah provider dengan key sendiri bila env tipe terpasang; terbukti di runtime |
| Model produk dan backoffice | AUD-28, 29 | Satu instalasi belum dapat memisahkan key/model per pelanggan; admin memakai API manual untuk audit dan hapus data |
| Instalasi publik | AUD-30, 31, 32, 36 | Audit log dapat dibanjiri data palsu; instalasi baru dapat diambil alih; semua login dapat diblokir |
| Kesehatan engineering | AUD-33–35, 37, 38 | Suite merah menutupi regresi; advisory dependency muncul pada scan keamanan pembeli; kode mati |

Tidak ada estimasi rupiah, SLA, frekuensi insiden, atau probabilitas eksploitasi yang dihitung. Temuan high berarti perlu ditangani lebih dulu, bukan bukti bahwa seluruh deployment sudah tereksploitasi.

<a id="a9"></a>
### A9. Rekomendasi & Roadmap

Roadmap berikut adalah **usulan urutan berbasis gerbang hasil**, bukan janji tanggal rilis. Perbaikan keamanan dan correctness didahulukan sebelum perluasan fitur.

| Tahap | Hasil yang dituju | Lingkup audit | Pemilik yang disarankan | Gerbang selesai |
| --- | --- | --- | --- | --- |
| 1. Amankan identitas | Semua jalur login, faktor dan ownership setara | 01–05, 11–14 | Security + backend | Uji allow/deny lulus; state/credential lama yang terdampak diperiksa |
| 2. Jaga data dan pekerjaan | Memory, one-shot, transfer dan recovery tidak kehilangan state | 06–09, 18 | Backend + operator | Failure injection, interleaving, dan restore drill terisolasi lulus |
| 3. Batasi resource dan lifecycle | Export bounded; stop dan cleanup selesai; scheduler tunggal | 10, 15–17 | Runtime + integrations | Uji cancel/late-save/lease lulus; peak RSS diukur pada dataset representatif |
| 4. Perkuat delivery | Script, tipe dan bundle diperiksa; versi Bun seragam; bukti rilis dapat diulang | 19, 20, 22, 23 + validasi operasional | DevEx + QA + operator | Type check server/package, check bundle dan script aktif; smoke deployment dan bukti backup/restore tersedia |
| 5. Perbaiki AI Providers | Provider kedua dengan tipe sama dapat menyimpan key sendiri | 27 | Backend + web | Uji dengan env tipe terpasang lulus; pesan error menyebut nama variabel |
| 6. Tutup celah instalasi publik | Tidak ada tulis anonim; setup butuh token; login tidak dapat diblokir massal | 30–33, 36 | Backend + operator | Uji runtime bagian 6.3 audit diulang dan lulus |
| 7. Hijaukan check | Suite dan `knip` hijau; advisory high/critical runtime ditangani | 34, 35, 38 | Engineering | `bun run test`, `knip`, `bun audit` bersih di CI |
| 8. Tetapkan model produk | Keputusan satu instalasi per pelanggan atau SaaS bersama; backoffice sesuai | 28, 29 | Produk + engineering | Keputusan tertulis; audit log dan aksi hapus ada di UI |
| 9. Kurangi utang struktur | Modul besar mengecil saat disentuh; repo bersih | 21, 24–26, 37 | Engineering | Jumlah baris modul inti turun per rilis; artefak generate tidak lagi di-commit |

**Arah produk sesudah gerbang tersebut:** perjelas status “diterima / diproses / selesai / gagal” untuk pekerjaan asynchronous; tampilkan batas dukungan per channel; gunakan konfigurasi aman sebagai default. Ini rekomendasi, bukan klaim fitur baru telah dibuat.

## B. Referensi Teknis / Engineering

<a id="b1"></a>
### B1. Arsitektur & Tech Stack

![Arsitektur Airin](./assets/product-overview-architecture.svg)

*Diagram 1. Diagram arsitektur disusun dari source dan batas modul. Worker bersifat opsional; satu organisasi tidak memperoleh sandbox proses tersendiri.*

**Prinsip desain:** klien tipis memakai HTTP/SSE bersama; server merakit runtime; package menyediakan kontrak, agent loop, persistence, dan helper. `SessionRuntime` mengelola chat/cache, `TurnRunner` mengelola lifecycle satu turn, dan `AgentService` merakit profile/provider/capability.

| Lapisan | Teknologi yang dideklarasikan | Peran |
| --- | --- | --- |
| Runtime / workspace | Bun, TypeScript, Bun workspaces | Eksekusi server, scripts, build, tests |
| API | Hono, Zod OpenAPI | Route, middleware, validasi, `/openapi.json`, JSON dan SSE |
| Web | React 19, Vite, React Router, TanStack React Query, Zustand, Tailwind | UI, routing, cache dan state lokal |
| Data | `bun:sqlite`, SQLite, filesystem | Record relasional dan file terkelola |
| Desktop | Electron, electron-updater | Window desktop dan bundled runtime |
| Integrasi model | SDK OpenAI, Anthropic, Google, OpenRouter | Adapter provider; model ditentukan konfigurasi |
| Tool / ekstensi | MCP SDK, Composio, custom JS/Python, plugin | Kapabilitas eksternal dan proses tambahan |
| Worker | PM2 opsional; adapter platform | Channel, scheduler, plugin worker |
| Quality | Bun tests, TypeScript, Biome/Ultracite, oxlint, Knip, jscpd | Check yang didefinisikan, bukan hasil eksekusi audit |

**Deployment:** port default server `4310`, web dev `3003`. Docker menetapkan `AIRIN_CONFIG_DIR=/airin/data`, database file di `/airin/data/sqlite/airin.sqlite`, dan UID `1000`. Compose mempublikasikan port host; reverse proxy/TLS/firewall adalah tanggung jawab operator. Updater opsional memiliki Docker socket dan harus dianggap privileged.

**State:** `sessions` dan `session_messages` menyimpan riwayat normal; attachment memiliki record dan file. Soul, memory, Vault, knowledge base, artifact, serta data plugin memakai filesystem. Secrets settings menggunakan managed-secret storage; key pemulihan harus disimpan terpisah. Cognito tidak membuat riwayat session normal, tetapi lifecycle attachment tetap harus dikelola.

Rujukan: [server manifest](../apps/server/package.json), [web manifest](../apps/web/package.json), [Dockerfile](../Dockerfile), [Compose](../docker-compose.yaml), [schema](../packages/db/sql/schema.sql).

<a id="b2"></a>
### B2. Struktur Repositori & Kualitas Kode

| Path | Tanggung jawab |
| --- | --- |
| `apps/server` | API, auth/org context, service assembly, adapter provider, worker management |
| `apps/web` | Dashboard React, route, navigasi dan state UI |
| `apps/cli`, `apps/desktop` | Klien terminal dan desktop |
| `apps/platform/*` | Automation dan bridge Telegram/WhatsApp/Discord/Slack/Teams |
| `packages/core` | Kontrak, config, soul, skill, tool dan helper channel |
| `packages/agent` | Prompt, chat session, tool loop, compaction |
| `packages/db` | Schema, migration, adapter, seed |
| `packages/client`, `packages/ui` | HTTP/SSE client dan komponen UI bersama |
| `packages/plugins/*` | Kapabilitas plugin seperti workflows, Supermemory dan data-view |
| `scripts`, `.github/workflows` | Operasi/build dan otomasi CI/release |
| `docs` | Dokumen produk, engineering, panduan dan website |

**Kekuatan yang terlihat:** pemisahan klien/runtime sudah jelas; service dan adapter banyak digunakan ulang; ada tests di area kritis; dependency dan image runtime memakai lockfile; threat model menjelaskan residual risk. Aplikasi boleh bergantung pada package, bukan sebaliknya menurut aturan arsitektur.

**Area yang perlu dijaga:** beberapa modul pusat besar dan menampung banyak tanggung jawab. Ukuran berikut dihitung dari file yang dikenal, bukan skor maintainability otomatis atau temuan kerentanan baru.

| File | Baris source saat kajian |
| --- | --- |
| `apps/server/src/services/agent-service.ts` | 7.741 |
| `packages/db/src/adapters/sqlite.ts` | 8.301 |
| `packages/db/src/migrate.ts` | 2.858 |
| `apps/server/src/services/org-service.ts` | 2.722 |

Ukuran saja bukan alasan rewrite. Pisahkan tanggung jawab ketika memperbaiki jalur yang memang berubah, dengan test kontrak dan clean cutover. Jangan menambah lapisan hanya untuk mengurangi panjang file.

**Quality gates:** `bun run check:ci` menjalankan lint; web `build` mencakup `tsc --noEmit`; `bun run knip` memeriksa unused exports; konfigurasi jscpd menetapkan threshold duplikasi 3% pada path source tertentu. Coverage workflow bersifat advisory (`continue-on-error`), bukan bukti coverage minimum (AUD-26). Script-only PR dikecualikan dari workflow unit/quality utama (AUD-19).

**Hasil menjalankan check (16 Desember 2026):**

| Check | Hasil |
| --- | --- |
| `bun run test` | 5.195 test di 525 file: 5.159 lulus, 16 skip, 20 gagal. Diulang terisolasi: 6 gagal konsisten (CSP test usang, urutan key export, resolusi profile, teks `.xls`, timeout Whisper) (AUD-34) |
| Type check | Web `src` bersih (3 error hanya di file test). Root `tsconfig.json` tanpa `include` sehingga tidak bisa dipakai; server dan package belum memiliki type check (AUD-20) |
| `bun run knip` | Merah: 4 file, 1 dependency, 75 export, 41 type tidak dipakai; mayoritas modul billing DOKU yang tidak terhubung (AUD-38) |
| `bun audit` | Root: 48 advisory (1 critical, 29 high). Runtime Docker: 12 (1 critical, 3 high). Banyak yang tidak terjangkau runtime (AUD-35) |
| Secret scan file + 3.529 commit | Tidak ada secret asli; semua hit adalah placeholder atau fixture test |
| Pola kode berbahaya | Tidak ada `eval`, CORS `*`, SQL atau shell dari input request; ~45 handler mengembalikan pesan error mentah (AUD-33) |

<!-- pdf-shots: static-checks -->

**Temuan framework dan struktur (AUD-20–26):**

- **Type check hanya untuk web (AUD-20).** Server, worker dan packages di-build dengan `bun build` dan diuji dengan `bun test`; keduanya tidak memeriksa tipe. Root `tsconfig.json` sudah `strict`, tetapi tidak dipakai script atau workflow mana pun.
- **Modul inti sangat besar (AUD-21).** 78 file source melewati batas 5.000 token. Gate pre-commit hanya memblokir file baru atau file yang baru melewati batas, jadi file besar tetap dapat bertambah.
- **Versi Bun tidak seragam (AUD-22).** Docker memakai 1.4.4; unit test dan quality 1.4.0; Knip dan duplication 1.3.14; workflow docs tanpa pin.
- **Bundle plugin tidak dicek (AUD-23).** Tujuh file hasil build (sekitar 580 KB) di-commit di `packages/plugins/*` tanpa langkah CI yang membandingkannya dengan `src`.
- **Kebersihan repo (AUD-24–25).** `CONTRIBUTING.md` yang wajib dibaca tidak ada di root; `generated_images/` (11 MB) dan `tsconfig.tsbuildinfo` ikut di-commit.

Batas arsitektur tetap terjaga: tidak ditemukan import dari `packages/*` ke `apps/*`.

Rujukan: [root manifest](../package.json), [quality workflow](../.github/workflows/quality.yml), [unit workflow](../.github/workflows/unit-tests.yml), [duplication config](../.jscpd.json), [file-size gate](../scripts/check-file-size.ts).

<a id="b3"></a>
### B3. Alur Pemrosesan Pesan: Webhook sampai Balasan

**Contoh konkret: Microsoft Teams.** Tidak semua channel memakai webhook. Diagram memisahkan respons HTTP awal dari jawaban agen yang dikirim kemudian.

![Alur webhook Teams sampai balasan](./assets/product-overview-message-flow.svg)

*Diagram 2. Alur source Teams. ACK awal bukan bukti keberhasilan model, tool, persistensi seluruh turn, atau pengiriman balasan akhir.*

1. **Ingress publik.** Microsoft mengirim activity ke `POST /v1/channels/teams/:profileId/messages`. Route menentukan pemilik dari profile pada path, bukan dari `orgId` dalam body/header pengguna.
2. **Validasi proxy.** API memeriksa profile, organisasi aktif, konfigurasi dan status worker. Payload dibatasi 100 KiB. Proxy hanya meneruskan `Authorization` dan `Content-Type` ke loopback `/api/messages`, menolak redirect, dan memakai timeout 20 detik.
3. **Autentikasi SDK dan penerimaan.** Worker memakai Teams SDK dengan unauthenticated requests dinonaktifkan. Validasi token Microsoft berada di SDK, bukan dilakukan ulang oleh proxy. Handler SDK melepas pemrosesan secara asynchronous sehingga ACK tidak menunggu jawaban model. Batas background work: 16 global, 4 per conversation.
4. **Pemetaan activity.** Handler menerima personal chat atau channel mention yang memenuhi syarat; memeriksa tenant dan paired-user allowlist; menolak bot/format yang tidak didukung. Jalur ini menormalisasi teks dan **tidak mengingest attachment**.
5. **Urutan dan deduplikasi.** Dedupe memakai pasangan conversation/activity ID di memory dengan batas 500. Lock mengurutkan chat; `!stop` membatalkan work aktif/antrean yang ditangani registry. Dedupe bukan durable ledger lintas restart.
6. **Session channel.** Mapping disimpan dalam `chat-sessions.json`. Personal memakai key `teams:<conversationId>`; thread channel memasukkan sender ID agar session berbeda per pengirim. Session dipakai ulang bila masih sesuai profile.
7. **Panggilan API bersama.** `AirinClient.forOrg(...)` membuat/menggunakan session channel, lalu `sendStream()` memanggil `POST /v1/sessions/:sessionId/messages?stream=true`. Server memeriksa akses dan menyerahkan eksekusi ke `TurnRunner`.
8. **Agent turn.** Runner mengambil lock session, memperoleh chat, memasang abort/deadline, dan menyiarkan event. Profile/soul/skill/memory serta tool yang diizinkan membentuk konteks model. Riwayat normal dipersistensikan oleh lapisan session.
9. **Balasan.** Worker mengumpulkan SSE deltas, lalu mengirim teks akhir melalui Teams SDK. Hasil dipecah menjadi chunk sampai 6.000 karakter sebelum dikirim. Ini bukan token streaming langsung ke Teams.
10. **Gagal atau berhenti.** Error API/provider dipetakan oleh handler; abort dapat menyertakan teks parsial dan penanda berhenti. Kegagalan outbound setelah ACK dicatat pada background promise dan tidak dapat mengubah respons webhook awal.

**Transport channel lain:**

| Channel | Mekanisme inbound yang ditemukan | Arti penerimaan / balasan |
| --- | --- | --- |
| Telegram | grammY long polling; startup menghapus webhook | Bukan webhook HTTP pada jalur ini; balasan lewat Bot API |
| WhatsApp | Baileys socket/session | Bukan webhook HTTP inbound; pengiriman melalui socket |
| Discord | Gateway WebSocket melalui discord.js | Slash interaction dapat di-defer lebih dulu; balasan mengikuti API/gateway |
| Slack | Socket Mode WebSocket | Envelope memiliki ACK; bukan endpoint webhook Teams |
| Teams | HTTP Bot Framework ke proxy dan SDK worker | ACK awal; proses agent dan pengiriman akhir terpisah |

**Webhook otomasi adalah alur lain:** `POST /v1/automations/:automationId/webhook` memakai HMAC `X-Hub-Signature-256` atas raw body, batas 256 KiB, JSON, dan delivery ID. GitHub ping menerima `200` tanpa run; pekerjaan diterima mengembalikan `202 { runId }`; hasil skipped dikembalikan sebagai `409`. Delivery ledger/run history tidak sama dengan dedupe memory milik Teams.

Rujukan: [Teams ingress](../apps/server/src/http/routes/teams.ts), [Teams SDK adapter](../apps/platform/teams/src/teams-app.ts), [Teams handler](../apps/platform/teams/src/chat-handler.ts), [client chat](../packages/client/src/client-chat.ts), [session route](../apps/server/src/http/routes/sessions.ts), [turn runner](../apps/server/src/services/turn-runner.ts), [automation webhook](../apps/server/src/http/routes/automation-webhooks.ts).

<a id="b4"></a>
### B4. Model Akses & Keamanan

![Model akses dan batas kepercayaan](./assets/product-overview-access.svg)

*Diagram 3. Model kontrol yang dimaksud. Diagram bukan klaim semua guard bebas celah; temuan implementasi berada pada B6 dan laporan audit.*

**Rantai pemeriksaan:** autentikasi principal → organisasi aktif dan status membership → role → akses resource/pemilik/sharing → capability profile dan turn kind. `X-Org-Id` bukan bukti hak akses; middleware harus mencocokkannya dengan sumber kebenaran. Platform route memakai guard platform; endpoint publik tertentu memakai kredensial khusus seperti HMAC webhook atau token Microsoft pada SDK.

**Kontrol yang ada:** rate limit sebelum auth; body limits; CSRF untuk alur browser terkait; role/resource guards; validasi archive; secret encryption; tool/provider deadlines pada jalur tertentu; audit event terpilih; artifact HTML dalam sandbox opaque-origin dengan `allow-scripts` tanpa `allow-same-origin`. Cache React Query dibersihkan saat identitas berubah; API tidak disimpan oleh strategi service worker yang ditinjau.

**Batas kepercayaan dan residual risk:**

- Host/service UID dipercaya. Penugasan bash, plugin, custom code, stdio MCP, atau coding agent memberikan hak eksekusi berarti.
- Prompt injection tidak diselesaikan hanya dengan memisahkan role pesan. Tool berdampak tinggi memerlukan pembatasan dan persetujuan yang tepat.
- Data yang dikirim ke provider/channel/SaaS mengikuti kebijakan eksternal, yang tidak diaudit di sini.
- Public artifact share adalah bearer link; pemilik link dapat mengakses snapshot sampai dicabut sesuai mekanisme yang tersedia.
- Secret key, volume, backup, HTTPS, egress dan Docker socket adalah bagian tanggung jawab operator.
- Target RAM 512 MB adalah tujuan desain; bukan hard cap proses, total worker, atau biaya per organisasi.

Jangan menyebut audit log sebagai rekaman lengkap seluruh aksi host/tool. Jangan menyamakan per-request limit dengan quota tenant atau perlindungan penuh terhadap beban bersama.

**Hasil uji keamanan runtime.** Instance terisolasi dengan tiga akun uji: platform admin dan member di org A, admin org B.

| Area uji | Hasil |
| --- | --- |
| Akses lintas organisasi dan peran (28 uji) | Lulus: 403/404 untuk baca agen/soul/history/avatar org lain, route `/v1/platform/*` oleh non-platform-admin, promosi diri, undangan admin oleh member |
| Session dan CSRF | Lulus: cookie dicabut setelah logout dan ganti password; POST tanpa/dengan token CSRF palsu ditolak; cookie HttpOnly + SameSite=Lax |
| Setup pertama | Lulus untuk race: 8 request paralel menghasilkan 1 admin. Temuan: setup tanpa token, `/health` mengumumkan status, Host tidak dicek (AUD-31) |
| Rate limit login | Temuan: setelah 10 percobaan salah per IP, password benar juga ditolak; di belakang proxy berarti semua user terblokir (AUD-32) |
| SSRF, traversal, XSS | Lulus: image proxy menolak loopback, metadata, IPv6, bentuk IP desimal/hex, `file://`; traversal workspace/artifact ditolak; nama agen berisi HTML tampil sebagai teks |
| Endpoint publik | Temuan: 100 POST anonim masuk ke audit log (AUD-30); `/health`, `/openapi.json`, `/docs` terbuka (AUD-36) |
| Penyimpanan rahasia | Lulus: password bcrypt, token invite/session/CSRF di-hash, file data mode `0600`, log server tidak memuat key atau password |

<!-- pdf-shots: security-evidence -->

Rujukan: [threat model](../THREAT_MODEL.md), [auth middleware](../apps/server/src/http/auth-middleware.ts), [org middleware](../apps/server/src/http/org-middleware.ts), [guards](../apps/server/src/http/org-guards.ts), [HTTP app](../apps/server/src/http/app.ts).

<a id="b5"></a>
### B5. Referensi Teknis per Modul

Kode modul berikut digunakan pada tabel temuan agar jalur teknis mudah ditelusuri. Detail evidence per baris tersedia dalam laporan audit pendamping.

| Modul | Titik masuk / file utama | Kontrak dan fokus engineering |
| --- | --- | --- |
| M01 — HTTP & auth | [app](../apps/server/src/http/app.ts), [auth routes](../apps/server/src/http/routes/auth.ts), [org service](../apps/server/src/services/org-service.ts) | Urutan middleware, session issuance, MFA, invitation, password/reset lifecycle |
| M02 — Tenant & ownership | [org middleware](../apps/server/src/http/org-middleware.ts), [guards](../apps/server/src/http/org-guards.ts), [profile routes](../apps/server/src/http/routes/profiles.ts) | Context organisasi, admin/member, pemilik/sharing profile, ACP draft |
| M03 — Runtime session | [agent service](../apps/server/src/services/agent-service.ts), [runtime](../apps/server/src/services/session-runtime.ts), [runner](../apps/server/src/services/turn-runner.ts), [turn kinds](../apps/server/src/services/turn-kinds.ts) | Penyusunan capability, satu turn/session, deadline/cancel, rebuild revision |
| M04 — Agent loop | [chat](../packages/agent/src/chat.ts), [tool loop](../packages/agent/src/tool-loop.ts), [prompt](../packages/agent/src/chat-prompt.ts) | Model/tool iteration, message semantics, compaction dan hasil visual |
| M05 — MCP | [fetch](../apps/server/src/services/mcp-fetch.ts), [bridge](../apps/server/src/services/mcp-tool-bridge.ts), [manager](../apps/server/src/services/mcp-client-manager.ts) | Tujuan jaringan, koneksi/tool call, timeout dan propagasi abort |
| M06 — Database | [schema](../packages/db/sql/schema.sql), [SQLite adapter](../packages/db/src/adapters/sqlite.ts), [migration](../packages/db/src/migrate.ts) | Relasi, tenant ownership, transaksi, perubahan state lama |
| M07 — Memory | [org memory helper](../packages/core/src/soul/org-memory.ts), [service](../apps/server/src/services/org-memory-service.ts) | Merge/approval fakta, persistence `MEMORY.md`, histori perubahan |
| M08 — Automation | [service](../apps/server/src/services/automation-service.ts), [runner](../apps/server/src/services/automation-runner.ts), [worker scheduler](../apps/platform/automation/src/scheduler.ts) | Schedule/trigger, occurrence, claim, run creation, delivery |
| M09 — Channels | [Teams worker](../apps/platform/teams/src/index.ts), [handler](../apps/platform/teams/src/chat-handler.ts), [session store](../packages/core/src/channel-session-store.ts) | Pairing/tenant, lock/dedupe, transport-specific reply dan session mapping |
| M10 — Files & privacy | [attachment service](../apps/server/src/services/attachment-service.ts), [ephemeral store](../apps/server/src/services/ephemeral-session-store.ts) | File/row ownership, Cognito cleanup, late attachment save |
| M11 — Portability & recovery | [data portability](../apps/server/src/services/data-portability.ts), [scheduled backup](../apps/server/src/services/scheduled-backup.ts), [updater](../scripts/airin-updater.sh) | Streaming/caps, snapshot, encryption, checked restore dan rollback |
| M12 — Web navigation | [App](../apps/web/src/App.tsx), [navigation](../apps/web/src/lib/navigation.ts), [auth context](../apps/web/src/context/auth-context.tsx) | Route guard, menu visibility, identity/cache boundary |
| M13 — Extension & tools | [plugin service](../apps/server/src/services/plugin-service.ts), [core tools](../packages/core/src/tools), [plugins](../packages/plugins) | Registry, kontribusi capability, host-code authority, lifecycle |
| M14 — Quality & delivery | [manifest](../package.json), [quality](../.github/workflows/quality.yml), [dependency audit](../.github/workflows/dependency-audit.yml), [Dockerfile](../Dockerfile) | Reproducible install, scope CI, type check, versi toolchain, build dan dependency boundary |
| M15 — AI Providers & secrets | [managed secrets](../apps/server/src/services/managed-secrets.ts), [model routes](../apps/server/src/http/routes/models.ts), [provider hooks](../apps/web/src/hooks/use-app-queries.ts), [provider card](../apps/web/src/components/settings/provider-instance-card.tsx) | Sumber key (environment/settings), urutan create lalu simpan key, pesan error |

**Operasi data:** full-platform export menggunakan arsip file-backed; scheduled backup mengenkripsi dengan AES-256-GCM dan menyimpan tujuh backup. Export organisasi/user memakai jalur lain yang masih in-memory (AUD-10). Snapshot updater `.tar.gz` tidak sama dengan encrypted scheduled backup. Backup lokal bukan pengganti salinan off-host dan restore drill.

**Observability:** `/up` dan `/healthz` adalah liveness; `/readyz` memeriksa database; `/metrics` opt-in melalui `AIRIN_METRICS=true`. Catatan request/audit membantu investigasi, tetapi tidak membuktikan delivery eksternal atau complete trace semua child process.

<a id="b6"></a>
### B6. Daftar Temuan Teknis

Seluruh ID berikut mengacu pada [audit repositori](./repository-audit.md). **High/medium/low adalah penilaian audit, bukan severity dari advisory resmi.** AUD-01–19 ditelusuri dari source dan skenarionya belum dijalankan. AUD-20–26 berasal dari kajian framework dan struktur repo. AUD-27 dilaporkan pengguna dan sudah direproduksi. AUD-28–38 berasal dari kajian model platform, uji runtime, dan check statis. Belum ada temuan yang ditutup dalam tugas ini.

| ID / tingkat | Temuan | Modul | Perbaikan minimum yang disarankan |
| --- | --- | --- | --- |
| AUD-01 / High | Accept invitation dapat membuat session tanpa MFA akun lama | M01 | Wajibkan proof autentikasi/MFA normal sebelum membership/session |
| AUD-02 / High | Session curian dapat menambah/mengganti login factor | M01 | Fresh proof faktor lama; pisahkan enrollment pertama |
| AUD-03 / High | Migrasi ownerless Teams session memilih platform admin | M06, M09 | Kecualikan Teams dan periksa state yang sudah terdampak |
| AUD-04 / High | Update automation stale dapat membatalkan transfer tenant | M06, M08 | Conditional write org/version dan validasi ownership atomik |
| AUD-05 / High | Redirect MCP melewati blok alamat metadata/link-local | M05 | Validasi setiap redirect dengan batas hop dan aturan credential |
| AUD-06 / High | Rollback lanjut walau extraction gagal | M11 | Stage/validasi lebih dulu; periksa hasil sebelum mengganti data |
| AUD-07 / High | Overlap kata menghapus fakta tentang subjek berbeda | M07 | Exact dedupe; replacement berbeda harus eksplisit |
| AUD-08 / High | Reminder dekat dapat expired sebelum polling worker | M08 | Notifikasi perubahan dan missed-run policy untuk due work |
| AUD-09 / High | Run insert gagal setelah one-shot dinonaktifkan | M06, M08 | Satu transaksi untuk claim/disable dan run record |
| AUD-10 / High | Scoped export menahan dataset dan ZIP di memory | M11 | Reuse file-backed writer, cap bytes/entries, page data |
| AUD-11 / High bersyarat | Nilai rollback volume updater masuk shell sebelum validasi | M11 | Validasi di entry updater dan hindari interpolasi shell source |
| AUD-12 / Medium | Passkey enrollment membiarkan session lama aktif | M01 | Cabut session lain sebagaimana jalur TOTP |
| AUD-13 / Medium | Password change tidak membatalkan reset token lama | M01, M06 | Invalidasi token atomik bersama perubahan password |
| AUD-14 / Medium | ACP settings tidak memakai guard pengelolaan private profile | M02, M03 | Terapkan owner/admin resource guard pada GET/PUT |
| AUD-15 / Medium | Attachment selesai setelah Cognito dihapus tidak ikut cleanup | M03, M10 | Drain/cancel turn dan cleanup save yang terlambat |
| AUD-16 / Medium | Abort turn tidak diteruskan ke MCP tool request | M05 | Propagasikan signal sampai opsi request SDK |
| AUD-17 / Medium | Dua automation worker dapat mengeksekusi occurrence sama | M08 | Lease scheduler; durable occurrence claim bila multi-worker didukung |
| AUD-18 / Medium | Pipeline `counts` menyembunyikan error database | M11 | Periksa command status sebelum mengurutkan output |
| AUD-19 / Medium | Script-only PR melewati unit/quality workflow utama | M14 | Perbaiki path filter; tambah focused shell/recovery checks |
| AUD-20 / Medium | Server, worker dan packages tidak di-type-check di CI | M14 | Script `typecheck` root (`tsc -p tsconfig.json`) di `quality.yml` |
| AUD-21 / Medium | Modul inti sangat besar; gate ukuran membiarkannya tumbuh | M03, M06 | Pisahkan per tanggung jawab saat file disentuh; cegah file besar bertambah |
| AUD-22 / Medium | Versi Bun berbeda antar job CI dan image Docker | M14 | Satu file versi dibaca semua workflow dan Dockerfile |
| AUD-23 / Medium | Bundle plugin yang di-commit tidak dicek terhadap source | M13, M14 | Build plugin di CI lalu `git diff --exit-code` |
| AUD-24 / Low | `CONTRIBUTING.md` yang dirujuk tidak ada di root | M14 | Kembalikan file atau arahkan tautan ke halaman docs |
| AUD-25 / Low | Gambar hasil generate dan build cache ikut di-commit | M14 | Hapus dari tree dan tambahkan ke `.gitignore` |
| AUD-26 / Low | Coverage hanya laporan, bukan gate | M14 | Tidak wajib; bila perlu gate hanya path berisiko yang berubah |
| AUD-27 / Medium | Tambah AI provider gagal: "This key is managed by the environment." (terbukti di runtime) | M15 | Hanya env khusus provider yang memblokir key; env tipe jadi fallback; sebut nama variabel |
| AUD-28 / Medium | Audit log, hapus org permanen, dan erase user hanya ada di API | M01, M12 | Tabel audit log di halaman Platform; aksi hapus dengan konfirmasi |
| AUD-29 / Medium | Provider, katalog, dan pengaturan dipakai bersama semua organisasi | M06, M15 | Putuskan model produk; bila SaaS bersama, provider per organisasi dengan fallback instalasi |
| AUD-30 / Medium | Request anonim menulis ke database dan audit log keamanan (terbukti) | M01 | Route waitlist di balik flag deployment marketing; jangan tulis ke audit log |
| AUD-31 / Medium | Instalasi yang belum disetup dapat diambil alih; Host tidak dicek | M01 | Token setup sekali pakai di log server; hapus `userConfigured` dari health publik |
| AUD-32 / Medium | Satu klien dapat memblokir semua login di belakang proxy (terbukti) | M01 | Budget gagal per akun; dokumentasikan efek `AIRIN_TRUST_PROXY` |
| AUD-33 / Low | Pesan error upstream mentah dikirim ke klien | M01, M15 | Satu helper: log detail, pesan tetap di produksi |
| AUD-34 / Medium | Test suite merah; 6 test gagal konsisten | M14 | Perbarui/hapus assertion usang; putuskan pelebaran CSP |
| AUD-35 / Medium | 48 + 12 advisory di lockfile | M14 | Bump `react-router-dom`, `tar`, transitive; audit gagal untuk high/critical runtime |
| AUD-36 / Low | `/health`, `/openapi.json`, `/docs` membuka detail instalasi | M01 | Detail health dan referensi API butuh session |
| AUD-37 / Low | Kredensial dan host demo ikut di setiap build | M12 | Baca dari konfigurasi deployment |
| AUD-38 / Low | Modul billing tak terhubung, 4 file, 1 dependency tidak dipakai | M14 | Hapus atau hubungkan di balik flag |

**AUD-27 secara singkat (terbukti di runtime).** Setiap provider memeriksa dua variabel lingkungan: `AIRIN_PROVIDER_API_KEY_<ID>` dan variabel bersama per tipe (misalnya `OPENAI_API_KEY`, `OPENROUTER_API_KEY`). Bila variabel bersama ada di proses server, semua provider baru bertipe sama ditolak saat menyimpan key, walaupun key-nya berbeda. Form web lalu menghapus provider yang baru dibuat, dan pesan error tidak menyebut nama variabel. Pada uji runtime dengan `OPENROUTER_API_KEY` terpasang, server membuat provider OpenRouter dari variabel itu dan opsi OpenRouter di dialog tambah menjadi nonaktif. Setelah provider itu dihapus, menambah OpenRouter dengan key sendiri menampilkan pesan tersebut dan daftar provider kosong lagi. Key yang berhasil disimpan masuk ke tabel `managed_secrets` (terenkripsi); perbaikan berlaku otomatis untuk tipe provider baru selama tipe itu terdaftar di `apiKeyEnvVarForProvider`.

![Alur simpan key provider AUD-27, sekarang dan sesudah perbaikan](./assets/aud27-provider-key-flow.svg)

*Diagram 4. Alur simpan key provider (AUD-27) dengan contoh `OPENROUTER_API_KEY`. Kiri: sekarang, variabel per instance atau per tipe memblokir key yang diketik, lalu form menghapus provider. Kanan: sesudah perbaikan, hanya variabel per instance yang memblokir dan pesan menyebut namanya; variabel per tipe menjadi cadangan saat tidak ada key tersimpan.*

<!-- pdf-shots: aud27 -->

AUD-11 memerlukan pihak yang dapat menulis langsung ke volume request updater; bukan bukti eksploitasi melalui HTTP normal. AUD-14 adalah kegagalan akses **di dalam organisasi**, bukan temuan cross-org yang sudah terbukti. AUD-10 belum memiliki pengukuran peak RSS. Batas ini penting agar prioritas tidak dibaca sebagai insiden terkonfirmasi.

<a id="b7"></a>
### B7. Rekomendasi Engineering

**1. Tutup state transition di sumbernya.** Satukan aturan login pada semua entry point tanpa bypass undangan. Perubahan faktor/password harus menutup credential lama yang masih valid. Tenant transfer dan one-shot claim perlu kondisi versi/transaksi pada database, bukan hanya pemeriksaan sebelum `await`.

**2. Perlakukan jaringan dan proses sebagai trust boundary.** Validasi tiap tujuan redirect MCP dan teruskan abort signal. Jangan menganggap shell yang menerima request dari volume internal sudah aman. Hindari memuat plugin/custom code tenant yang tidak saling percaya dalam service UID yang sama.

**3. Jaga resource dari input sampai hasil.** Pakai streaming/file-backed export yang sudah ada; batasi bytes/entries dan baca history bertahap. Koordinasikan turn end, attachment save dan cleanup. Stop adalah pembatalan best-effort, bukan undo untuk efek eksternal yang sudah terjadi.

**4. Uji kegagalan yang terlihat oleh pengguna.** Case prioritas: existing-user invite dengan MFA; penambahan faktor dari session tanpa fresh proof; Teams owner null; update bersamaan transfer; reminder dibuat di antara poll; run insert gagal; archive rusak; late image sesudah Cognito dihapus; MCP cancel; dua scheduler. Gunakan fake provider/channel terisolasi dan clock terkendali, bukan akun/data produksi.

**5. Verifikasi perbaikan dengan check sempit.** Gunakan file test yang disebut dalam audit untuk area berubah. Web `build` memeriksa TypeScript; script updater perlu syntax check dan fake-Docker failure tests. Jalankan checks setelah edit terakhir. Full suite, Docker smoke dan integrasi live menjadi gerbang rilis terpisah, bukan pengganti test akar masalah.

**6. Tetapkan bukti operasi.** Ukur peak RSS seluruh process tree, bukan hanya API; gunakan dataset representatif dan semua worker yang hendak diaktifkan. Tetapkan recovery point/recovery time berdasarkan restore drill. Pin image, gunakan TLS, batasi Docker socket/volume dan simpan key di luar backup. Tidak ada angka SLA atau kapasitas yang diasumsikan lulus.

**7. Kurangi kompleksitas saat jalurnya disentuh.** Pertahankan helper/pattern yang ada. Pisahkan tanggung jawab nyata pada modul pusat bila dibutuhkan perbaikan; hindari rewrite luas, abstraction satu pemanggil, atau dependency berat yang menambah biaya semua instalasi.

## C. Lampiran

<a id="c1"></a>
### C1. Glosarium

| Istilah | Arti dalam dokumen |
| --- | --- |
| Instalasi | Satu server Airin dengan satu database, satu `config.ini`, dan satu platform admin |
| Organization / workspace | Batas data dan akses aplikasi di dalam satu instalasi; bukan tenant SaaS yang terpisah penuh |
| Profile / agent | Konfigurasi identitas, prompt, model dan capability agen |
| Session | Percakapan beserta pemilik, channel, setting dan history |
| Chat | Session yang sudah disiapkan di runtime untuk menerima turn |
| Turn | Satu pesan pengguna dan seluruh jawaban agen, termasuk pemanggilan tool |
| Branch | Session salinan dari session lain sampai pesan tertentu |
| Child chat | Session anak yang dibuat dari sub-agent; berbeda dari branch |
| Cognito | Session tanpa penyimpanan riwayat normal; ada di memory sampai berakhir |
| Capability revision | Penanda perubahan izin tool/skill/plugin untuk menentukan rebuild chat |
| Tool / skill / plugin | Aksi yang dapat dipanggil / instruksi reusable / ekstensi berkontribusi fitur |
| MCP / ACP | Protokol koneksi tool eksternal / protokol integrasi coding-agent |
| SSE | Server-Sent Events; stream event HTTP dari server ke klien |
| Webhook / ACK | Request event dari sistem luar / tanda awal bahwa event diterima |
| HMAC / JWT | Signature berbasis secret bersama / format token bertanda tangan |
| MFA / TOTP / passkey | Faktor login tambahan / kode berbasis waktu / kredensial WebAuthn |
| Dedupe / idempotency | Mendeteksi duplikat / menjaga efek tidak berulang untuk identitas operasi sama |
| Lease / lock | Hak sementara memegang pekerjaan / pengunci agar operasi tidak berjalan bersamaan |
| Run / occurrence | Catatan eksekusi otomasi / satu jadwal pemicu yang seharusnya dijalankan |
| Artifact / attachment | File hasil kerja agen / file yang ditautkan ke interaksi |
| RSS | Resident Set Size; memory fisik proses pada saat pengukuran |
| RPO / RTO | Batas kehilangan data yang diterima / target waktu pemulihan |
| Source-confirmed | Jalur/ketiadaan kontrol terlihat di kode; bukan berarti eksploit runtime telah dijalankan |

Definisi session, chat, turn, branch, child chat dan Cognito mengikuti [glosarium repo](../GLOSSARY.md).

<a id="c2"></a>
### C2. Metodologi & Batasan

**Urutan pekerjaan:**

1. Baca README, arsitektur, threat model, manifests, konfigurasi deploy dan CI.
2. Petakan entry point, persistence, auth/tenant, agent/runtime dan worker.
3. Lakukan audit source paralel pada keamanan/akses, runtime/tool, serta database/automation/channel. Telusuri caller dan test terkait sebelum memasukkan temuan.
4. Tinjau bukti source untuk laporan audit: skenario konkret, dampak, rekomendasi minimum dan test yang diperlukan.
5. Setelah audit tersedia, telusuri ulang route/menu, profile tabs, serta Teams webhook hingga outbound. Bedakan channel transport dan ACK dari completion.
6. Pasang dependency dengan lockfile, jalankan full test suite, type check, lint, `knip`, `bun audit`, dan secret scan atas file serta seluruh history git.
7. Build web dan jalankan server pada port terpisah dengan data dir sementara dan akun uji palsu. Jalankan uji API untuk akses lintas organisasi, peran, session, CSRF, rate limit, SSRF, traversal, XSS, dan endpoint publik. Buka setiap menu di browser sebagai platform admin dan member, lalu ambil screenshot.
8. Reproduksi AUD-27 dengan `OPENROUTER_API_KEY` terpasang.
9. Susun overview ini dan perbarui laporan audit. Periksa kelengkapan heading, tautan, rujukan baris kode, konsistensi ID audit, isi PDF, screenshot, dan tata letak.

**Cakupan dan batas bukti:**

| Diperiksa | Tidak dibuktikan dalam kajian ini |
| --- | --- |
| Source dan test terkait pada jalur risiko tinggi | Seluruh file, semua branch, semua historical migration |
| Auth, org guard, ownership, lifecycle credential; 28 uji akses runtime | Penetration test penuh atas 263 endpoint; skenario runtime AUD-01–19; MFA/passkey di runtime |
| Session/runtime, MCP, memory, attachment, automation | Semua provider/channel/SaaS berhasil end-to-end (tidak ada key asli) |
| Setiap menu di browser sebagai admin dan member, dengan screenshot | Aksesibilitas; plugin dengan UI; integrasi Google Meet dan channel |
| Schema, adapter, export, backup dan updater | Restore pada data pengguna, container build, failover nyata |
| Full test suite, type check, lint, `knip`, `bun audit`, secret scan | Coverage persen; eksploitabilitas setiap advisory |
| Batas resource statis dan jalur in-memory | Peak RSS, latency, throughput, quota tenant dan kapasitas maksimum |

**Provenance visual.** Semua screenshot diambil pada 16 Desember 2026 dari instance terisolasi versi 0.4.74 (`127.0.0.1:4317`) dengan akun dan data uji palsu. Screenshot hanya ada di versi PDF. Halaman bukti pengujian adalah tabel hasil uji API yang dirender lalu di-screenshot. Empat diagram dibuat untuk menjelaskan source yang ditelusuri, bukan hasil observasi jaringan.

**Batas operasional.** Dependency dipasang dengan `bun install --frozen-lockfile` (`node_modules` di-ignore git) dan web di-build untuk instance uji. Tidak ada key provider asli, channel, SaaS eksternal, data `~/.airin`, atau host remote yang dipakai. Root `CONTRIBUTING.md` tidak ditemukan. Audit adalah risk-led deep scan, bukan sertifikasi exhaustive. Tidak ada kode aplikasi, credential, state deployment, atau issue tracker yang diubah; hanya format empat file SVG dokumen yang dirapikan dengan Biome.

**Daftar rujukan utama:** [README](../README.md), [ARCHITECTURE](../ARCHITECTURE.md), [THREAT_MODEL](../THREAT_MODEL.md), [GLOSSARY](../GLOSSARY.md), [root manifest](../package.json), [web routes](../apps/web/src/App.tsx), [navigation](../apps/web/src/lib/navigation.ts), [schema](../packages/db/sql/schema.sql), [Teams ingress](../apps/server/src/http/routes/teams.ts), [Teams adapter](../apps/platform/teams/src/teams-app.ts), [audit rinci](./repository-audit.md). Referensi per modul dan evidence audit menyediakan jalur lanjutan untuk engineering.

**Penggunaan yang aman:** distribusikan overview dan audit secara internal sampai temuan keamanan ditangani. Validasi ulang setelah kode berubah; status “tersedia di source” tidak boleh diubah menjadi “terverifikasi produksi” tanpa bukti baru.
