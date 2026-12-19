import { defineMessages } from "../../define";

/** Chat page: onboarding, composer, session bar, status panel. */
export default defineMessages({
  en: {
    "workspace.businessType.body":
      "Airin sets up agents and examples for your industry. You can change this later in Personalisation.",
    "workspace.businessType.demoDefault": "Demo default",
    "workspace.businessType.laundry": "Laundry",
    "workspace.businessType.laundryDescription":
      "Social, WhatsApp, stock, and location insights for laundry shops.",
    "workspace.businessType.noLaundryOrg":
      "No Laundry demo workspace on this install yet. You can still chat with your current agents.",
    "workspace.businessType.other": "Other business",
    "workspace.businessType.otherDescription":
      "General marketing, email, and research helpers.",
    "workspace.businessType.skip": "Skip for now",
    "workspace.businessType.title": "What type of business do you run?",
    "workspace.chat.automationPlaceholder":
      "Describe what to automate and when, e.g. every weekday at 9am, summarize new support emails.",
    "workspace.chat.editTextOnly":
      "Editing is available for text-only messages already sent.",
    "workspace.chat.noRetryPrompt": "Could not find a prompt to retry.",
    "workspace.chat.noTryAgainPrompt": "Could not find a prompt to try again.",
    "workspace.chat.retryTextOnly": "Retry is available for text-only prompts.",
    "workspace.chat.selectModel": "Select model",
    "workspace.chat.sessionExpired":
      "Chat session expired. Started a new session — please send again.",
    "workspace.chat.sessionUnavailable":
      "Chat session is unavailable. Please send a new message instead.",
    "workspace.chat.stillResponding":
      "The agent is still responding to your last message.",
    "workspace.chat.stopFailed": "The reply could not be stopped: {error}",
    "workspace.chat.tryAgainTextOnly":
      "Try again is available for text-only prompts.",
    "workspace.chat.waitForResponse":
      "Wait for the current response to finish.",
    "workspace.composer.agentFallback": "agent",
    "workspace.composer.messageAgent": "Message {name}",
    "workspace.composer.readOnly":
      "View-only {channel} conversation. Reply from {channel}.",
    "workspace.content.agentSettings": "Agent settings",
    "workspace.content.connectProvider": "Connect provider",
    "workspace.onboarding.actionConnect": "Connect",
    "workspace.onboarding.actionTurnOn": "Turn on",
    "workspace.onboarding.actionWrite": "Write",
    "workspace.onboarding.continue": "Continue",
    "workspace.onboarding.doneConnected": "Connected",
    "workspace.onboarding.doneDone": "Done",
    "workspace.onboarding.doneOf": "{done} of {total}",
    "workspace.onboarding.doneOn": "On",
    "workspace.onboarding.finding": "Finding what to set up…",
    "workspace.onboarding.goalTitle": "What is your goal?",
    "workspace.onboarding.googleFirst":
      "Connect Gmail, Google Drive, and Google Sheets first. Research and scraped data go into your Google Sheet.",
    "workspace.onboarding.laundrySubtitle":
      "Examples tuned for laundry shops — pick one or type your own.",
    "workspace.onboarding.laundryTitle": "What should we tackle first?",
    "workspace.onboarding.setupPill": "Setup · {done} of {total} done",
    "workspace.onboarding.setupTitle": "Set up your tools",
    "workspace.onboarding.skipRest": "Skip the rest for now",
    "workspace.onboarding.somethingElse": "Something else",
    "workspace.onboarding.startChatting": "Start chatting",
    "workspace.onboarding.yourGoal": "Your goal",
    "workspace.session.pin": "Pin",
    "workspace.session.rename": "Rename",
    "workspace.session.unpin": "Unpin",
    "workspace.status.chatStatus": "Chat status",
    "workspace.status.connected": "connected",
    "workspace.status.connectors": "Connectors",
    "workspace.status.context": "Context",
    "workspace.status.disabled": "disabled",
    "workspace.status.environment": "Environment",
    "workspace.status.loading": "Loading…",
    "workspace.status.noConnectors": "No connectors",
    "workspace.status.noFiles": "No files yet",
    "workspace.status.notConnected": "not connected",
    "workspace.status.outputs": "Outputs",
    "workspace.status.title": "Status",
    "workspace.stream.toolStopped": "{tool} stopped",
    "workspace.welcome.afternoon": "Hi, good afternoon!",
    "workspace.welcome.cognitoBody":
      "Not saved, never in History, never written to memory. Reloading the page ends it. It still uses memory, plugins, skills and this agent's instructions.",
    "workspace.welcome.cognitoTitle": "Cognito chat",
    "workspace.welcome.evening": "Hi, good evening!",
    "workspace.welcome.morning": "Hi, good morning!",
    "workspace.welcome.ownerHint": "Ask anything. Your agent handles the rest.",
    "workspace.welcome.selectAgent": "Select agent",
    "workspace.welcome.yourAgent": "Your agent",
  },
  id: {
    "workspace.businessType.body":
      "Airin menyiapkan agen dan contoh untuk industri Anda. Anda bisa mengubahnya nanti di Personalisasi.",
    "workspace.businessType.demoDefault": "Default demo",
    "workspace.businessType.laundry": "Laundry",
    "workspace.businessType.laundryDescription":
      "Insight media sosial, WhatsApp, stok, dan lokasi untuk usaha laundry.",
    "workspace.businessType.noLaundryOrg":
      "Belum ada workspace demo Laundry di instalasi ini. Anda tetap bisa chat dengan agen yang ada.",
    "workspace.businessType.other": "Bisnis lain",
    "workspace.businessType.otherDescription":
      "Bantuan umum untuk pemasaran, email, dan riset.",
    "workspace.businessType.skip": "Lewati dulu",
    "workspace.businessType.title": "Bisnis apa yang Anda jalankan?",
    "workspace.chat.automationPlaceholder":
      "Jelaskan apa yang ingin diotomasi dan kapan, misalnya setiap hari kerja pukul 9 pagi, ringkas email support baru.",
    "workspace.chat.editTextOnly":
      "Pengeditan hanya tersedia untuk pesan teks yang sudah terkirim.",
    "workspace.chat.noRetryPrompt":
      "Tidak menemukan prompt untuk dicoba ulang.",
    "workspace.chat.noTryAgainPrompt":
      "Tidak menemukan prompt untuk dicoba lagi.",
    "workspace.chat.retryTextOnly":
      "Coba ulang hanya tersedia untuk prompt berisi teks saja.",
    "workspace.chat.selectModel": "Pilih model",
    "workspace.chat.sessionExpired":
      "Sesi chat kedaluwarsa. Sesi baru sudah dimulai — silakan kirim lagi.",
    "workspace.chat.sessionUnavailable":
      "Sesi chat tidak tersedia. Silakan kirim pesan baru.",
    "workspace.chat.stillResponding":
      "Agen masih merespons pesan terakhir Anda.",
    "workspace.chat.stopFailed": "Balasan tidak bisa dihentikan: {error}",
    "workspace.chat.tryAgainTextOnly":
      "Coba lagi hanya tersedia untuk prompt berisi teks saja.",
    "workspace.chat.waitForResponse": "Tunggu hingga respons saat ini selesai.",
    "workspace.composer.agentFallback": "agen",
    "workspace.composer.messageAgent": "Kirim pesan ke {name}",
    "workspace.composer.readOnly":
      "Percakapan {channel} hanya bisa dilihat. Balas dari {channel}.",
    "workspace.content.agentSettings": "Pengaturan agen",
    "workspace.content.connectProvider": "Hubungkan provider",
    "workspace.onboarding.actionConnect": "Hubungkan",
    "workspace.onboarding.actionTurnOn": "Aktifkan",
    "workspace.onboarding.actionWrite": "Tulis",
    "workspace.onboarding.continue": "Lanjut",
    "workspace.onboarding.doneConnected": "Terhubung",
    "workspace.onboarding.doneDone": "Selesai",
    "workspace.onboarding.doneOf": "{done} dari {total}",
    "workspace.onboarding.doneOn": "Aktif",
    "workspace.onboarding.finding": "Mencari yang perlu disiapkan…",
    "workspace.onboarding.goalTitle": "Apa tujuan Anda?",
    "workspace.onboarding.googleFirst":
      "Hubungkan Gmail, Google Drive, dan Google Sheets terlebih dahulu. Hasil riset dan data scraping disimpan ke Google Sheet Anda.",
    "workspace.onboarding.laundrySubtitle":
      "Contoh khusus usaha laundry — pilih salah satu atau tulis sendiri.",
    "workspace.onboarding.laundryTitle": "Apa yang perlu kita kerjakan dulu?",
    "workspace.onboarding.setupPill": "Penyiapan · {done} dari {total} selesai",
    "workspace.onboarding.setupTitle": "Siapkan tools Anda",
    "workspace.onboarding.skipRest": "Lewati sisanya dulu",
    "workspace.onboarding.somethingElse": "Lainnya",
    "workspace.onboarding.startChatting": "Mulai chat",
    "workspace.onboarding.yourGoal": "Tujuan Anda",
    "workspace.session.pin": "Sematkan",
    "workspace.session.rename": "Ganti nama",
    "workspace.session.unpin": "Lepas sematan",
    "workspace.status.chatStatus": "Status chat",
    "workspace.status.connected": "terhubung",
    "workspace.status.connectors": "Konektor",
    "workspace.status.context": "Konteks",
    "workspace.status.disabled": "nonaktif",
    "workspace.status.environment": "Lingkungan",
    "workspace.status.loading": "Memuat…",
    "workspace.status.noConnectors": "Tidak ada konektor",
    "workspace.status.noFiles": "Belum ada file",
    "workspace.status.notConnected": "tidak terhubung",
    "workspace.status.outputs": "Output",
    "workspace.status.title": "Status",
    "workspace.stream.toolStopped": "{tool} dihentikan",
    "workspace.welcome.afternoon": "Hai, selamat siang!",
    "workspace.welcome.cognitoBody":
      "Tidak disimpan, tidak masuk Riwayat, dan tidak ditulis ke memory. Memuat ulang halaman akan mengakhirinya. Chat ini tetap memakai memory, plugin, skill, dan instruksi agen ini.",
    "workspace.welcome.cognitoTitle": "Chat Cognito",
    "workspace.welcome.evening": "Hai, selamat malam!",
    "workspace.welcome.morning": "Hai, selamat pagi!",
    "workspace.welcome.ownerHint":
      "Tanyakan apa saja. Agen Anda mengurus sisanya.",
    "workspace.welcome.selectAgent": "Pilih agen",
    "workspace.welcome.yourAgent": "Agen Anda",
  },
});
