import { defineMessages } from "../../define";

export default defineMessages({
  en: {
    "soul.mcp.import.apply": "Apply to form",
    "soul.mcp.import.description":
      "Paste JSON from your MCP client config. The first server entry will fill this form.",
    "soul.mcp.import.invalid": "Not a valid MCP server JSON config.",
    "soul.mcp.import.title": "Import MCP config",
    "soul.mcp.import.transportMismatch":
      "Imported config uses {imported}, but this server uses {transport}.",
    "soul.mcp.library.collectionMeta": "{count} tools · {category}",
    "soul.mcp.library.collections": "Collections",
    "soul.mcp.library.connectGoogle":
      "Connect Google first so research data lands in your Drive sheet:",
    "soul.mcp.library.free": "Free",
    "soul.mcp.library.loading": "Loading Airin Library…",
    "soul.mcp.library.noApps": "No apps match this filter.",
    "soul.mcp.library.noTools": "No tools match this search.",
    "soul.mcp.library.notConfigured":
      "Connect Airin Library to browse built-in data connectors.",
    "soul.mcp.library.openConnectors": "Open Connectors",
    "soul.mcp.library.priceFrom": "from {price} / {unit}",
    "soul.mcp.library.searchAria": "Search Airin Library connectors",
    "soul.mcp.library.searching": "Searching tools…",
    "soul.mcp.library.searchPlaceholder": "Search connectors",
    "soul.mcp.library.sheetAfter":
      ". Open it in Connectors or ask the agent to add it to Data View.",
    "soul.mcp.library.sheetBefore":
      "Scraped rows write to your Google Sheet workbook",
    "soul.mcp.library.usage": "Usage {balance}",
    "soul.mcp.list.add": "Add connector",
    "soul.mcp.list.empty": "No custom connectors yet",
    "soul.mcp.list.emptyHint":
      "Add a custom connector here, then assign it to agents on the Profiles page.",
    "soul.mcp.list.profileOne": "{count} profile",
    "soul.mcp.list.profileOther": "{count} profiles",
    "soul.mcp.list.registered": "{count} registered",
    "soul.mcp.list.signInRequired": "Sign-in required",
    "soul.mcp.popular.higgsfield":
      "Generate images and videos with Higgsfield models",
    "soul.mcp.popular.n8n":
      "Run your n8n workflows. Paste your instance's MCP server URL (…/mcp-server/http) and access token.",
    "soul.mcp.popular.notion": "Read and write your pages and databases",
    "soul.mcp.popular.supabase":
      "Query Postgres, manage auth, storage, and project docs",
    "soul.mcp.server.connectedNoTools":
      "Connected, but no tools were discovered. Try Sync tools.",
    "soul.mcp.server.loadingDetails": "Loading server details…",
    "soul.mcp.server.loadingTools": "Loading tools…",
    "soul.mcp.server.noCachedTools":
      "No cached tools yet. Connect and sync this server.",
    "soul.mcp.server.preinstalledNoDelete":
      "Preinstalled MCP servers cannot be deleted.",
    "soul.mcp.server.sync": "Sync tools",
    "soul.mcp.server.syncing": "Syncing…",
    "soul.mcp.server.testConnection": "Test connection",
    "soul.mcp.signin.approve":
      "Approve access in the {name} tab. This window updates by itself.",
    "soul.mcp.signin.connected": "{name} is connected",
    "soul.mcp.signin.done": "Done",
    "soul.mcp.signin.finish": "Finish signing in to {name}",
    "soul.mcp.signin.open": "Open {name}",
    "soul.mcp.signin.openAgain": "Open {name} again",
    "soul.mcp.signin.waiting": "Waiting for approval",
    "soul.mcp.status.connected": "Connected",
    "soul.mcp.status.disconnected": "Disconnected",
    "soul.mcp.status.error": "Error",
    "soul.mcp.status.notConnected": "Not connected",
    "soul.mcp.tab.customConnectors": "Custom connectors",
    "soul.mcp.tab.loading": "Loading custom connectors…",
    "soul.mcp.tab.testFailed": "Connection test failed.",
    "soul.mcp.tab.testOkOne": "Connection successful. Found {count} tool.",
    "soul.mcp.tab.testOkOther": "Connection successful. Found {count} tools.",
    "soul.mcp.test.foundOne": "Connected. Found {count} tool.",
    "soul.mcp.test.foundOther": "Connected. Found {count} tools.",
    "soul.mcp.test.noTools": "Connected, but no tools were returned.",
    "soul.mcp.tools.noMatch": "No tools match “{query}”.",
    "soul.mcp.tools.noneYet": "No tools discovered yet.",
    "soul.mcp.tools.noParams": "No parameters",
    "soul.mcp.tools.parameters": "Parameters",
    "soul.mcp.tools.paramOne": "{count} param",
    "soul.mcp.tools.paramOther": "{count} params",
    "soul.mcp.tools.required": "required",
    "soul.mcp.tools.requiredSuffix": " · {count} required",
    "soul.mcp.tools.search": "Search tools",
    "soul.mcp.tools.searchPlaceholder": "Search tools…",
  },
  id: {
    "soul.mcp.import.apply": "Terapkan ke formulir",
    "soul.mcp.import.description":
      "Tempel JSON dari konfigurasi klien MCP Anda. Entri server pertama akan mengisi formulir ini.",
    "soul.mcp.import.invalid": "Bukan konfigurasi JSON server MCP yang valid.",
    "soul.mcp.import.title": "Impor konfigurasi MCP",
    "soul.mcp.import.transportMismatch":
      "Konfigurasi yang diimpor memakai {imported}, tetapi server ini memakai {transport}.",
    "soul.mcp.library.collectionMeta": "{count} tool · {category}",
    "soul.mcp.library.collections": "Koleksi",
    "soul.mcp.library.connectGoogle":
      "Hubungkan Google dulu agar data riset masuk ke sheet Drive Anda:",
    "soul.mcp.library.free": "Gratis",
    "soul.mcp.library.loading": "Memuat Airin Library…",
    "soul.mcp.library.noApps":
      "Tidak ada aplikasi yang cocok dengan filter ini.",
    "soul.mcp.library.noTools":
      "Tidak ada tool yang cocok dengan pencarian ini.",
    "soul.mcp.library.notConfigured":
      "Hubungkan Airin Library untuk menjelajahi konektor data bawaan.",
    "soul.mcp.library.openConnectors": "Buka Connectors",
    "soul.mcp.library.priceFrom": "mulai {price} / {unit}",
    "soul.mcp.library.searchAria": "Cari konektor Airin Library",
    "soul.mcp.library.searching": "Mencari tools…",
    "soul.mcp.library.searchPlaceholder": "Cari konektor",
    "soul.mcp.library.sheetAfter":
      ". Buka di Connectors atau minta agen menambahkannya ke Data View.",
    "soul.mcp.library.sheetBefore":
      "Baris hasil scraping ditulis ke workbook Google Sheet Anda",
    "soul.mcp.library.usage": "Pemakaian {balance}",
    "soul.mcp.list.add": "Tambah konektor",
    "soul.mcp.list.empty": "Belum ada konektor kustom",
    "soul.mcp.list.emptyHint":
      "Tambahkan konektor kustom di sini, lalu tetapkan ke agen di halaman Profil.",
    "soul.mcp.list.profileOne": "{count} profil",
    "soul.mcp.list.profileOther": "{count} profil",
    "soul.mcp.list.registered": "{count} terdaftar",
    "soul.mcp.list.signInRequired": "Perlu masuk",
    "soul.mcp.popular.higgsfield":
      "Buat gambar dan video dengan model Higgsfield",
    "soul.mcp.popular.n8n":
      "Jalankan workflow n8n Anda. Tempel URL server MCP instance Anda (…/mcp-server/http) dan access token-nya.",
    "soul.mcp.popular.notion": "Baca dan tulis halaman serta database Anda",
    "soul.mcp.popular.supabase":
      "Query Postgres, kelola auth, storage, dan dokumen proyek",
    "soul.mcp.server.connectedNoTools":
      "Terhubung, tetapi tidak ada tool yang ditemukan. Coba Sinkronkan tools.",
    "soul.mcp.server.loadingDetails": "Memuat detail server…",
    "soul.mcp.server.loadingTools": "Memuat tools…",
    "soul.mcp.server.noCachedTools":
      "Belum ada tool yang tersimpan. Hubungkan dan sinkronkan server ini.",
    "soul.mcp.server.preinstalledNoDelete":
      "Server MCP bawaan tidak bisa dihapus.",
    "soul.mcp.server.sync": "Sinkronkan tools",
    "soul.mcp.server.syncing": "Menyinkronkan…",
    "soul.mcp.server.testConnection": "Uji koneksi",
    "soul.mcp.signin.approve":
      "Setujui akses di tab {name}. Jendela ini akan diperbarui sendiri.",
    "soul.mcp.signin.connected": "{name} terhubung",
    "soul.mcp.signin.done": "Selesai",
    "soul.mcp.signin.finish": "Selesaikan masuk ke {name}",
    "soul.mcp.signin.open": "Buka {name}",
    "soul.mcp.signin.openAgain": "Buka {name} lagi",
    "soul.mcp.signin.waiting": "Menunggu persetujuan",
    "soul.mcp.status.connected": "Terhubung",
    "soul.mcp.status.disconnected": "Terputus",
    "soul.mcp.status.error": "Error",
    "soul.mcp.status.notConnected": "Belum terhubung",
    "soul.mcp.tab.customConnectors": "Konektor kustom",
    "soul.mcp.tab.loading": "Memuat konektor kustom…",
    "soul.mcp.tab.testFailed": "Uji koneksi gagal.",
    "soul.mcp.tab.testOkOne": "Koneksi berhasil. Ditemukan {count} tool.",
    "soul.mcp.tab.testOkOther": "Koneksi berhasil. Ditemukan {count} tool.",
    "soul.mcp.test.foundOne": "Terhubung. Ditemukan {count} tool.",
    "soul.mcp.test.foundOther": "Terhubung. Ditemukan {count} tool.",
    "soul.mcp.test.noTools":
      "Terhubung, tetapi tidak ada tool yang dikembalikan.",
    "soul.mcp.tools.noMatch": "Tidak ada tool yang cocok dengan “{query}”.",
    "soul.mcp.tools.noneYet": "Belum ada tool yang ditemukan.",
    "soul.mcp.tools.noParams": "Tanpa parameter",
    "soul.mcp.tools.parameters": "Parameter",
    "soul.mcp.tools.paramOne": "{count} param",
    "soul.mcp.tools.paramOther": "{count} param",
    "soul.mcp.tools.required": "wajib",
    "soul.mcp.tools.requiredSuffix": " · {count} wajib",
    "soul.mcp.tools.search": "Cari tools",
    "soul.mcp.tools.searchPlaceholder": "Cari tools…",
  },
});
