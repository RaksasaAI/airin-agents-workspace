# TRD — Remediasi Sisa Temuan Audit

Status: DRAFT
Tanggal: 2026-12-16
Diperbarui: 2026-12-16
Fitur: [002-remediasi-sisa-temuan](PRD.md)
Dokumen terkait: [PRD](PRD.md), [UI-SPEC](UI-SPEC.md), [Plan - Phase 1](<Plan - Phase 1.md>), [Plan - Phase 2](<Plan - Phase 2.md>), [Plan - Phase 3](<Plan - Phase 3.md>), [Plan - Phase 4](<Plan - Phase 4.md>), [Plan - Phase 5](<Plan - Phase 5.md>), [Plan - Phase 6](<Plan - Phase 6.md>), [001 TRD](../001-remediasi-audit-prioritas/TRD.md)

<a id="s1"></a>
## 1. Ringkasan teknis
Desain ini menangani 26 temuan audit (AUD-12–26, AUD-28–38) yang tidak masuk [001](../001-remediasi-audit-prioritas/TRD.md). Setiap perubahan harus tetap kompatibel dengan instalasi existing, termasuk konfigurasi provider yang berjalan. Model tenancy AUD-29 ditangani melalui dokumen keputusan [F26](PRD.md#f26) tanpa mengubah credential, API publik, atau data persisten. Satu install multi-perusahaan; provider AI dan API key tetap install-wide, dikelola platform admin; organisasi tidak membawa key sendiri dan tidak melihat key.

**Dependensi eksplisit ke 001:**
- [F1](PRD.md#f1)/[F2](PRD.md#f2) menggunakan pola "grant sekali pakai 5 menit" yang didefinisikan di [001 TRD §5](../001-remediasi-audit-prioritas/TRD.md#s5). Implementasi 001 Phase 2 ([T2.1](../001-remediasi-audit-prioritas/Plan%20-%20Phase%202.md#t2-1)–[T2.3](../001-remediasi-audit-prioritas/Plan%20-%20Phase%202.md#t2-3)) harus stabil sebelum Phase 2 plan ini dijalankan.
- [T3.4](<Plan - Phase 3.md#t3-4>) memanggil `scripts/test-updater-recovery.sh` yang dibuat di [001 Phase 5 T5.3](../001-remediasi-audit-prioritas/Plan%20-%20Phase%205.md#t5-3). 001 Phase 5 harus selesai lebih dulu.
- [F6](PRD.md#f6)/AUD-17 (lease worker) ditangani plan ini. 001 menyebut AUD-17 di luar scope 001 (fokus 001: transactional one-shot disable/insert run di [001 F9](../001-remediasi-audit-prioritas/PRD.md#f9)). Plan ini menambahkan CAS occurrence claim dan lease worker tanpa membuat tabel lease baru, selaras dengan 001 yang tidak menambah struktur lease.

<a id="s2"></a>
## 2. Stack dan batasan teknis
Mengikuti [arsitektur](../../ARCHITECTURE.md), [peta server](../../apps/server/AGENTS.md), dan [peta core](../../packages/core/AGENTS.md). Runtime Bun, Hono, SQLite, React Query, Tailwind, SimpleWebAuthn. Worker otomasi `apps/platform/automation`, updater POSIX shell `scripts/airin-updater.sh`. CI GitHub Actions dengan workflow `unit-tests`, `quality`, `knip`, `desktop-release`, `docs`, `dependency-audit`. Tidak menambah dependency kecuali bila audit mengharuskan (lihat [F18](PRD.md#f18)). Tidak membuat `docs/platform/`.

<a id="s3"></a>
## 3. Arsitektur
| Area | Perubahan |
|---|---|
| Auth/passkey | `POST /v1/auth/mfa/passkey/verify` pada akun enrolled menuntut verifikasi password + grant sekali pakai (reuse pola 001 F2 untuk grant, tanpa menggandakan struktur). Cabut sesi lain saat commit. |
| Password change | `OrgService.changePassword` memanggil adapter yang mengonsumsi semua `password_reset_tokens` milik user atomik dengan `updateUserPassword`. |
| ACP access | `profiles.ts` GET/PUT ACP settings memanggil `assertCanManageProfile(orgId, profileId)` yang sudah ada; tolak private profile milik user lain. |
| Cognito cleanup | `ephemeral-session-store` mencatat `deleteRequestedAt`; handler attachment check pada save menolak row baru setelah cutoff dan menghapus file yang sudah terlanjur ditulis. |
| MCP cancel | `mcp-client-manager.callTool` menerima `signal` dari `mcp-tool-bridge`; signal diteruskan ke SDK `callTool({options})`. |
| Automation lease | `createWorkerHeartbeatStore` expose `acquire/release`; automation worker memanggil `acquire` sebelum scheduler start dan klaim occurrence memakai CAS `automation_runs` pada dispatcher server. |
| Updater count | `counts()` memisahkan panggilan docker exec dan sort; output divalidasi jumlah baris vs daftar tabel. |
| CI script | Workflow baru `scripts.yml` menjalankan `sh -n` dan fixture updater terisolasi. `paths-ignore` di `unit-tests.yml` dan `quality.yml` menghapus `scripts/**`. |
| Type-check | Skrip root `typecheck` memanggil `tsc -p tsconfig.json` dengan `include` server+platform+packages. Baseline error diikat pada revisi awal; subset server+package. |
| Bun version | `.bun-version` dibaca `oven-sh/setup-bun` via `bun-version-file`. Dockerfile memakai tag identik. |
| Plugin bundle | Job baru merekonstruksi bundle dan membandingkan via `git diff --exit-code`. |
| UI platform | `PlatformOverviewPage` mendapat tab Audit dan dialog delete permanen untuk org/user yang sudah diarsipkan/di-disable. Route existing. |
| Waitlist | `registerDemoWaitlistRoutes` dibungkus flag `AIRIN_ENABLE_PUBLIC_WAITLIST`. Summit memakai `waitlist_entries` dengan kolom existing, tanpa kolom JSON baru. |
| Setup token | `/v1/auth/setup` membutuhkan `setupToken` bila env atau token cetak tersedia; `/health` menghapus field `userConfigured`. Token dicetak sekali di stdout saat `humanUserCount === 0`; env `AIRIN_SETUP_TOKEN` opsional. |
| Rate-limit login | `rate-limit-middleware.ts` menambah bucket per akun saat `userId`/email ditemukan di body login. |
| Error sanitization | Helper `respondProviderError(c, err, requestId)` mencatat detail dan mengembalikan pesan generik. |
| Suite | Perbaikan enam test yang gagal di audit (CSP, export key order, `super_airin`, `.xls`, Whisper timeout). |
| Advisory | Upgrade terarah per paket sesuai advisory, mengikuti manifest `.docker/runtime-deps` dan lockfile; `bun install --lockfile-only --os=linux --cpu='*'` dijalankan setelah edit manifest. Tanpa `bun install --latest` massal; override manual hanya bila tidak ada versi aman. |
| Endpoint publik | `/healthz` dan `/readyz` publik; `/health`, `/openapi.json`, `/docs` dilindungi sesi atau loopback. |
| Demo credentials | `DEMO_LOGIN_*` dibaca dari env runtime dan build; default kosong. |
| Unused code | `apps/server/src/billing/` dipertahankan di balik feature flag nonaktif default (`AIRIN_ENABLE_BILLING=false`); knip dikonfigurasi melalui entry/wiring feature flag yang benar sehingga tidak melaporkannya (bukan ignore buta). Empat file unused dan `@fontsource-variable/inter` dihapus bila memang unused. |
| CONTRIBUTING | Pakai `docs/website/content/docs/contributing.mdx` existing sebagai sumber; `CONTRIBUTING.md` root menautkan atau menyalin isinya; verifikasi bagian "Before you start building" yang dirujuk `AGENTS.md` ada; jika tidak ada, laporkan. |
| Generated assets | `git rm --cached generated_images docs/website/tsconfig.tsbuildinfo` dan pola `.gitignore`. |
| Coverage | Report-only sekarang; setelah F17 (AUD-34) test suite hijau, tambahkan gate coverage tidak boleh turun dari baseline (level total, bukan per file). |
| Module size | Task perbaikan file besar mengikuti panduan `check-file-size.ts` dan mempertimbangkan split saat menyentuh >5.000 token. |
| Billing (AUD-29 billing hook) | Modul billing existing dipertahankan; task [T6.2](<Plan - Phase 6.md#t6-2>) mengusulkan atribusi pemakaian provider per org sebagai dasar billing — tanpa membangun billing. |

<a id="s4"></a>
## 4. Model data
- `password_reset_tokens`: menambahkan query `UPDATE ... SET consumed_at = ? WHERE user_id = ? AND consumed_at IS NULL` saat change password. Tidak ada skema baru.
- `waitlist_entries`: memakai kolom existing, tanpa kolom JSON baru; tidak memakai `audit_events`.
- `audit_events`: tidak berubah; hanya dibaca UI baru.
- `automation_runs`: memakai CAS `(automation_id, version, occurrence)`; bila tabel belum memiliki, tambah kolom `occurrence` nullable dan index unik parsial. Tidak menambah tabel lease baru karena `worker-heartbeat` cukup.
- Tidak mengubah skema `managed_secrets`, `mcp_servers`, `tools`, `skills`, `workspace_settings`, `plugin_releases`, `platform_billing_settings`, atau `profiles`.

<a id="s5"></a>
## 5. Kontrak API dan event
| Endpoint | Perubahan |
|---|---|
| `POST /v1/auth/mfa/passkey/verify` | Menambahkan validasi grant (reuse 001 F2). Response tetap `{backupCodes, enabled}`. |
| `POST /v1/auth/change-password` | Response 200 existing; side-effect mengonsumsi token reset. |
| `GET/PUT /v1/profiles/:profileId/acp-settings[/:configId]` | Menambah pemeriksaan akses profile; 403 bila tidak berwenang. |
| `DELETE /v1/platform/orgs/:orgId/permanent` | Tetap existing; UI memanggil. |
| `DELETE /v1/platform/users/:userId` | Tetap existing; UI memanggil. |
| `GET /v1/platform/audit-events` | Tetap existing; UI memanggil. |
| `POST /v1/public/waitlist`, `POST /v1/public/waitlist/laundry-innovation-summit` | Aktif bila flag; summit menulis `waitlist_entries` (kolom existing). |
| `POST /v1/auth/setup` | Menerima field `setupToken` opsional; menolak bila token tidak cocok dan token tersedia. |
| `GET /health` | Response menghapus `userConfigured`. |
| `GET /healthz`, `GET /readyz` | Tidak berubah; tetap publik. |
| `GET /openapi.json`, `GET /docs` | Memerlukan sesi; atau hanya loopback. |
| `POST /v1/auth/login` | Rate-limit tambahan per akun. |

<a id="s6"></a>
## 6. Frontend
[UI1](UI-SPEC.md#ui1) menambahkan tab Audit di `/platform`. [UI2](UI-SPEC.md#ui2) menangani dialog delete permanen org/user. [UI3](UI-SPEC.md#ui3) menambahkan field setup token pada wizard. Komponen existing: `Card`, `Table`, `Dialog`, `Button` dari `@airin/ui`. React Query dipakai untuk fetch audit dan trigger delete. Tidak ada dependency UI baru.

<a id="s7"></a>
## 7. Requirement non-fungsional
- **Latency**: UI audit memuat ≤ 1,5 detik untuk 200 event pertama pada dataset audit <500k baris.
- **RSS**: perubahan ini tidak menambah footprint signifikan; pengukuran eksplisit hanya pada task ekspor 001.
- **Waktu**: ISO UTC untuk event audit dan occurrence; tampilan lokal mengikuti preferensi user. Waktu relatif < 24 jam, lalu tanggal absolut.
- **Privasi**: 0 rahasia di log/error/UI; token setup tidak disimpan; bukti passkey tidak diekspor; organisasi tidak melihat API key provider.
- **Keamanan**: semua perubahan mengikuti [threat model](../../THREAT_MODEL.md); tidak membuka jalur baru tanpa otorisasi.

<a id="s8"></a>
## 8. Aturan bisnis teknis
[F1](PRD.md#f1)/[F2](PRD.md#f2): satu grant, satu konsumsi; TTL 5 menit. [F3](PRD.md#f3): hak akses private profile mengikuti route existing. [F4](PRD.md#f4): attachment yang lahir setelah cleanup dihapus handler. [F5](PRD.md#f5): MCP cancel best effort. [F6](PRD.md#f6): satu lease per install; occurrence claim idempoten; one-shot tetap memakai transaksi disable+insert run 001 tanpa menambah tabel lease baru. [F7](PRD.md#f7): baris count harus lengkap. [F8](PRD.md#f8): PR script memicu CI. [F9](PRD.md#f9): typecheck root subset server+package dengan baseline error. [F10](PRD.md#f10): satu versi Bun. [F11](PRD.md#f11): bundle plugin segar. [F12](PRD.md#f12): audit UI hanya platform admin. [F13](PRD.md#f13): waitlist default off; summit menulis kolom existing `waitlist_entries`. [F14](PRD.md#f14): setup token tidak disimpan; env opsional. [F15](PRD.md#f15): budget per akun terpisah dari IP. [F16](PRD.md#f16): respons production tanpa URL/secret. [F17](PRD.md#f17): enam kegagalan dihapus; baseline suite hijau. [F18](PRD.md#f18): advisory di-runtime; tanpa `bun install --latest`. [F19](PRD.md#f19): `/healthz` dan `/readyz` publik; `/health`, `/openapi.json`, `/docs` dilindungi. [F20](PRD.md#f20): demo credentials dari env. [F21](PRD.md#f21): billing module di balik feature flag nonaktif default; knip dikonfigurasi melalui entry/wiring feature flag yang benar; empat file unused dan font dihapus. [F22](PRD.md#f22): CONTRIBUTING memakai `contributing.mdx` existing; verifikasi "Before you start building". [F23](PRD.md#f23): generated assets di-gitignore. [F24](PRD.md#f24): coverage report-only sekarang; gate baseline total setelah F17. [F25](PRD.md#f25): ratchet file besar. [F26](PRD.md#f26): dokumen keputusan; provider AI/API key install-wide; organisasi tidak melihat key; per-org API key tidak direncanakan; atribusi pemakaian provider per org diusulkan sebagai dasar billing.

<a id="s9"></a>
## 9. Edge case dan race condition
- **Passkey**: start paralel tidak menghasilkan dua grant aktif; grant lama dibatalkan saat yang baru dibuat. Token reset yang sudah terpakai tidak memicu error pada change password.
- **ACP**: owner profile yang dihapus saat request berlangsung → 404 generik.
- **Cognito**: file attachment yang tersimpan setelah cleanup dihapus handler; handler tanpa metadata row menolak menulis.
- **MCP**: timeout SDK tetap berlaku; cancel hanya diteruskan saat signal tersedia.
- **Automation**: lease hilang saat crash → worker lain dapat mengambil alih; klaim occurrence memakai CAS sehingga tidak ada double-run.
- **Updater**: kegagalan count → script berhenti sebelum mengubah image; status JSON tetap `failed` dengan pesan.
- **Waitlist**: flag on/off saat runtime → route mengikuti nilai pada boot; perubahan flag butuh restart. Summit tidak lagi menulis audit log; memakai kolom existing `waitlist_entries`.
- **Setup**: token dicetak sekali; operator kehilangan token dapat membaca log atau menyetel env ulang.
- **Rate-limit**: IP kosong → tidak dibudget (existing). Budget per akun tidak menghapus budget IP.
- **Error sanitization**: mode dev tetap memperlihatkan detail via log server, bukan respons.
- **Suite**: test yang bergantung timeout dinaikkan hanya untuk spawn proses.
- **Advisory**: paket tanpa patch aman → override manual dengan catatan.
- **Demo credentials**: build lama yang sudah mengandung nilai tetap berfungsi; hanya build baru yang mengikuti env.
- **Billing feature flag**: saat flag `AIRIN_ENABLE_BILLING` off, route dan worker billing tidak mendaftar; knip tidak melaporkannya karena entry/wiring feature flag yang benar (bukan ignore buta).
- **Multi-tenant usage**: satu install dapat melayani beberapa organisasi; provider AI dan API key tetap install-wide; resource bersama lain didokumentasikan di [T6.2](<Plan - Phase 6.md#t6-2>) dengan rekomendasi install-wide vs per-org.

<a id="s10"></a>
## 10. Perubahan terhadap platform
- Dokumentasi `deployment-hardening` memperbarui catatan `AIRIN_TRUST_PROXY` dan menyebutkan flag `AIRIN_ENABLE_PUBLIC_WAITLIST`, `AIRIN_SETUP_TOKEN` (opsional), dan `AIRIN_ENABLE_BILLING` (default off).
- Panduan admin platform menambahkan tab Audit dan tombol delete permanen.
- Tidak ada perubahan model tenancy dalam kode; AUD-29 didokumentasikan sebagai keputusan: satu install multi-perusahaan, provider AI/API key install-wide, organisasi tidak membawa key sendiri dan tidak melihat key.
- Tidak ada endpoint baru yang mengubah kontrak existing.

<a id="s11"></a>
## 11. Strategi testing
- Unit: `bun test apps/server/src/http/platform-mfa.test.ts`, `bun test apps/server/src/services/org-service.test.ts`, `bun test apps/server/src/http/routes/profiles-member-agents.test.ts`, `bun test apps/server/src/services/ephemeral-session-store.test.ts`, `bun test apps/server/src/services/mcp-tool-bridge.test.ts`, `bun test packages/core/src/automation-worker.test.ts`, `bun test apps/server/src/http/rate-limit-middleware.test.ts`.
- Integration: Hono test client dengan SQLite sementara; fixture updater dengan Docker palsu.
- Shell: `sh -n scripts/airin-updater.sh`, `sh scripts/test-updater-recovery.sh` (dibuat oleh [001 Phase 5 T5.3](../001-remediasi-audit-prioritas/Plan%20-%20Phase%205.md#t5-3)). Task [T3.4](<Plan - Phase 3.md#t3-4>) di plan ini bergantung pada script tersebut.
- CI: workflow baru `scripts.yml`, job plugin bundle, dan typecheck root.
- Screenshot: UI audit dan dialog delete permanen di desktop/mobile.

<a id="s12"></a>
## 12. Pembagian phase
| Phase | Judul | Fitur | Bergantung pada | File plan |
|---|---|---|---|---|
| 1 | Gate quality dasar | [F9](PRD.md#f9), [F10](PRD.md#f10), [F17](PRD.md#f17), [F18](PRD.md#f18), [F21](PRD.md#f21), [F23](PRD.md#f23), [F24](PRD.md#f24), [F25](PRD.md#f25) | - | [Plan - Phase 1](<Plan - Phase 1.md>) |
| 2 | Autentikasi alternatif dan ACP | [F1](PRD.md#f1), [F2](PRD.md#f2), [F3](PRD.md#f3) | [Plan - Phase 2 (001)](../001-remediasi-audit-prioritas/Plan%20-%20Phase%202.md) (pola grant), - | [Plan - Phase 2](<Plan - Phase 2.md>) |
| 3 | Data ephemeral, MCP, dan otomasi | [F4](PRD.md#f4), [F5](PRD.md#f5), [F6](PRD.md#f6), [F7](PRD.md#f7) | [Plan - Phase 5 (001)](../001-remediasi-audit-prioritas/Plan%20-%20Phase%205.md) (script updater recovery) | [Plan - Phase 3](<Plan - Phase 3.md>) |
| 4 | CI script dan plugin | [F8](PRD.md#f8), [F11](PRD.md#f11) | [Plan - Phase 1](<Plan - Phase 1.md>) | [Plan - Phase 4](<Plan - Phase 4.md>) |
| 5 | Backoffice platform dan publik | [F12](PRD.md#f12), [F13](PRD.md#f13), [F14](PRD.md#f14), [F15](PRD.md#f15), [F16](PRD.md#f16), [F19](PRD.md#f19), [F20](PRD.md#f20) | [Plan - Phase 2](<Plan - Phase 2.md>) | [Plan - Phase 5](<Plan - Phase 5.md>) |
| 6 | Dokumentasi kontribusi dan desain tenant | [F22](PRD.md#f22), [F26](PRD.md#f26) | [Plan - Phase 1](<Plan - Phase 1.md>) (gate quality) | [Plan - Phase 6](<Plan - Phase 6.md>) |

<a id="s13"></a>
## 13. Keputusan terbuka
| ID | Keputusan | Opsi | Rekomendasi | Alasan | Jawaban |
|---|---|---|---|---|---|
| TRD-D1 | Cakupan typecheck root (terkait [F9](PRD.md#f9)) | Semua workspace / subset server+packages | Subset server+package dengan baseline error | Risiko error web sudah kecil; subset cukup menutup temuan | DISETUJUI: server + package dengan baseline error |
| TRD-D2 | Perilaku `/health` (terkait [F14](PRD.md#f14)) | Hapus `userConfigured` / loopback saja | Hapus field `userConfigured`; `/healthz` dan `/readyz` tetap publik | Kompatibel dengan semua client existing | DISETUJUI: hapus field `userConfigured`; `/healthz` dan `/readyz` tetap publik |
| TRD-D3 | Perlakuan billing module (terkait [F21](PRD.md#f21)) | Hapus penuh / feature flag | Pertahankan di balik feature flag nonaktif default (`AIRIN_ENABLE_BILLING=false`); knip dikonfigurasi melalui entry/wiring yang benar | Ada rencana billing; modul dipertahankan untuk masa depan | DISETUJUI: jangan hapus modul billing; pertahankan di balik feature flag nonaktif default; knip tidak melaporkannya secara jujur (entry/wiring yang benar, bukan ignore buta). Empat file unused lain dan dependensi font tetap dihapus bila memang unused |
| TRD-D4 | Lokasi UI audit (terkait [F12](PRD.md#f12)) | Tab `/platform` / halaman `/platform/audit` | Tab baru di `/platform` | Hemat routing | DISETUJUI: tab baru di `/platform` |
| TRD-D5 | Field summit waitlist (terkait [F13](PRD.md#f13)) | Kolom JSON tambahan / reuse kolom existing | Pakai kolom `waitlist_entries` existing, tanpa kolom JSON baru | Skema sederhana, tidak butuh kolom baru | DISETUJUI: pakai kolom `waitlist_entries` yang ada, tanpa kolom JSON baru |
| TRD-D6 | Desain isolasi tenant (AUD-29/[F26](PRD.md#f26)) | Satu install per pelanggan / satu install multi-tenant | Satu install multi-perusahaan; provider AI dan API key install-wide; organisasi tidak membawa key sendiri; task [T6.2](<Plan - Phase 6.md#t6-2>) memetakan resource bersama dan mengusulkan atribusi pemakaian per org | Provider AI disediakan platform; sudah menjadi pola aktual; per-org API key tidak direncanakan | DISETUJUI: satu install multi-perusahaan; provider AI dan API key milik platform tingkat install, dikelola platform admin; organisasi tidak membawa key sendiri dan tidak melihat key. Tidak mengubah keputusan 001. Task [T6.2](<Plan - Phase 6.md#t6-2>) memetakan resource bersama (`mcp_servers`, `skills`, `tools`, `workspace_settings`, `plugin_releases`, `platform_billing_settings`, kebijakan MFA, worker) dan merekomendasikan mana yang tetap install-wide vs isolasi per org, plus atribusi pemakaian provider per org sebagai dasar billing. Hasil T6.2 masih perlu disetujui sebelum perubahan schema/API; catat sebagai keputusan lanjutan, bukan blocker dokumen ini |
