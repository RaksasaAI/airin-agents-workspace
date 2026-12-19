import type { AppLocale } from "@/lib/locale";

/** Chrome copy for the public landing page. Default product locale is Indonesian. */
const landingMessages = {
  en: {
    accessBody:
      "Choose which apps, files, and tools each agent may use. Your team still owns every workspace.",
    accessTitle: "Access by role.",
    agentBody:
      "Give goals, context, and tool access. Airin helps run the steps, then brings the result back to your team.",
    agentLink: "Introduce them to your business",
    agentTitleEm: "a digital teammate.",
    agentTitleLead: "An AI agent is",
    briefReceived: "Brief received",
    comparisonBody:
      "Compare Airin with the usual single-assistant chat workflow. Features differ by product.",
    comparisonCaption:
      "Comparison of AIRIN Superteam workflows with a single chat assistant",
    comparisonChatCol: "One chat assistant",
    comparisonTitleEm: "to one team.",
    comparisonTitleLead: "From one chat",
    comparisonTopicCol: "How work runs",
    designBody:
      "Concepts, copy, and images in one flow. Turn on image tools to prepare designs your team can review.",
    designLink: "See the results",
    designNote: "Sample design · fictional brand",
    designTitleEm: "to promo assets.",
    designTitleLead: "From a brief",
    featuresBody:
      "Each specialist has a role, context, and tools that help your team.",
    featuresTitleEm: "Keep the control.",
    featuresTitleLead: "Split the work.",
    flowBrief: "“Help prepare a promo from this week’s report.”",
    flowDimas: "Read the report",
    flowKezia: "Prepare assets",
    flowResultHint: "Ready for the team to discuss",
    flowResultTitle: "Promo brief + content concept",
    flowTeam: "Your team",
    flowTeamAction: "Review & decide",
    footerContact: " — partnerships or other questions",
    footerCreated: "Created by Conextlab.ai",
    footerNote: "A Ralali Group company",
    groupBody1:
      "Put several AI agents in one group with your team. They can talk, share context, and hand off tasks by skill.",
    groupBody2:
      "In Simple mode, open Groups from the sidebar. Start with one brief, follow the discussion, then review together.",
    groupDisclaimer: "Sample AIRIN group conversation.",
    groupMembers: "You, Jovan, Dimas, Kezia",
    groupMsgDimas:
      "In this sample report, Tuesday lunch is quietest. Kezia, a lunch package could be the promo angle.",
    groupMsgJovan:
      "Dimas, check the sales report. Kezia, we’ll build the concept from Dimas’s findings.",
    groupMsgKezia:
      "On it. I’ll draft the visual concept and caption. The team can check price and stock before we go further.",
    groupName: "Weekly Promo Team",
    groupOwnerLabel: "You",
    groupOwnerText: "Team, help prepare a promo for next week’s quiet hours.",
    groupSummary: "One brief → team discussion → result to review",
    groupTitleEm: "Many minds.",
    groupTitleLead: "One group.",
    headerAria: "Airin, home",
    headerFeatures: "Features",
    headerLogin: "Log in",
    headerNavAria: "Main navigation",
    headerOnboarding: "How to start",
    headerPricing: "Pricing",
    headerUseCases: "For your business",
    heroBody:
      "AI teammates for your business. They help answer customers, read reports, and create content. Your people still make the decisions.",
    heroScroll: "Meet your new team",
    heroSeeHow: "See how it works",
    heroTagline: "Real work. A stronger team.",
    heroTeamLine: "One team. Many skills.",
    heroTitleEm: "AI Superteam.",
    heroTitleLine1: "Your next hire",
    heroTitleLine2Prefix: "is an",
    industriesBody:
      "From the counter to promo assets. See work your team can hand to Airin.",
    industriesPickAria: "Choose an industry",
    industriesSocialConcept: "Social content concept",
    industriesTitleEm: "Same kind of help.",
    industriesTitleLead: "Different businesses.",
    integrationsNote:
      "WhatsApp, Google Sheets, POS, and more through available connectors.",
    integrationsTitleEm: "New power inside them.",
    integrationsTitleLead: "The same apps.",
    knowBusinessBody:
      "Share SOPs, tone of voice, and business guides. Tune each agent’s skills to what the team needs.",
    knowBusinessTitleEm: "Own the task.",
    knowBusinessTitleLead: "Know the business.",
    langAria: "Language",
    onboarding1Body: "Start with one task that eats the most team time.",
    onboarding1Title: "Pick the first job.",
    onboarding2Body: "Share SOPs and files. Connect the apps you need.",
    onboarding2Title: "Introduce your business.",
    onboarding3Body:
      "Review the first results. Tune the brief, then add the next job.",
    onboarding3Title: "Work together, get sharper.",
    onboardingTitleEm: "AI Superteam.",
    onboardingTitleLead: "Meet your next",
    posterDemoAria: "Sample promo design for {label}, fictional brand",
    pricingBody:
      "Start with Lite. Grow into Plus or Pro when the team grows. Token limits are the hard cap — not agent count.",
    pricingCta: "Chat on WhatsApp",
    pricingEnterpriseCta: "Chat on WhatsApp",
    pricingEnterpriseFeatures: [
      "Custom seats, tokens, and SLA",
      "Dedicated support",
      "Setup and rollout with our team",
      "Talk to us on WhatsApp",
    ],
    pricingEnterpriseLabel: "Custom",
    pricingEnterpriseName: "Enterprise",
    pricingEnterprisePrice: "Custom",
    pricingEnterprisePriceNote: "talk to sales",
    pricingLiteFeatures: [
      "1 account · max 2 devices",
      "Unlimited agents",
      "Token budget ≈ $10 / month",
      "Effort options only (models locked)",
      "Standard support",
    ],
    pricingNote:
      "Payment is via WhatsApp for now. Choose monthly, every 3 months, or yearly. Upgrade anytime with proration. Downgrade takes effect at period end. Setup help starts at the 3-month plan (50% of yearly hours); yearly gets the full hours. Monthly has no setup help. 14-day trial.",
    pricingPerMonth: "/ month",
    pricingPlusFeatures: [
      "3 accounts · +Rp200.000 / extra seat",
      "Unlimited agents",
      "Token budget ≈ $60 / month (×10 Lite)",
      "2 hours consult + setup (from 3-month)",
      "Standard support",
    ],
    pricingPopular: "Most chosen",
    pricingProFeatures: [
      "10 accounts",
      "Unlimited agents · no feature lock",
      "Token budget ≈ $150 / month (×3 Plus)",
      "10 hours setup + 1:1 consult (from 3-month)",
      "Dedicated support",
    ],
    pricingTitleEm: "Scale when ready.",
    pricingTitleLead: "Clear pricing.",
    rosterBody:
      "Pick specialists for the work you want to share. Each agent has a role that helps your team.",
    rosterMore: "Marketplace · Simple & Advanced",
    rosterTitleEm: "your AI team.",
    rosterTitleLead: "Meet",
    rosterTrained: "Trained by professionals",
    scheduleBody:
      "From morning briefings to evening close. Match the rhythm of your business.",
    scheduleDates: ["10", "11", "12", "13", "14"],
    scheduleDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
    scheduleItems: [
      ["Team briefing", "08:00"],
      ["Check attendance & lateness", "09:30"],
      ["Morning shift wrap · evening brief", "15:00"],
      ["Log incoming invoices", "17:00"],
      ["Daily order closing report", "22:00"],
    ],
    scheduleTitle: "Routines on a schedule.",
    skip: "Skip to content",
    workbenchAwaiting: "Waiting for team review",
    workbenchCaptionBody: "Your favorite menu, ready for the lunch break.",
    workbenchCaptionMeta: "Instagram caption draft",
    workbenchCaptionTitle: "Tuesday — eat well first.",
    workbenchDemoTask: "Task demo",
    workbenchDraftBody:
      "Hi Bu Rina, your laundry is ready for pickup. We are open until 19:00. Thank you for waiting!",
    workbenchDraftTitle: "Draft for Bu Rina",
    workbenchFooter: "Sample data · decisions stay with your team",
    workbenchInvoices: "3 invoices need follow-up",
    workbenchNote: "Work in the apps you already use.",
    workbenchPickerAria: "Choose an AI teammate",
    workbenchReady: "Ready for review",
    workbenchSalesLabel: "Sales this week",
    workbenchSalesValue: "Rp18,450,000",
    workbenchTeam: "Your business team",
    workbenchWeekdays: ["M", "T", "W", "T", "F", "S", "S"],
    workbenchYou: "You",
  },
  id: {
    accessBody:
      "Tentukan aplikasi, file, dan alat yang boleh dipakai. Tim tetap mengatur ruang kerja tiap agen.",
    accessTitle: "Akses sesuai peran.",
    agentBody:
      "Beri tujuan, konteks, dan akses ke alat kerja. Airin membantu mengerjakan langkah-langkahnya, lalu membawa hasilnya ke timmu.",
    agentLink: "Kenalkan pada bisnismu",
    agentTitleEm: "rekan kerja digital.",
    agentTitleLead: "AI agent itu",
    briefReceived: "Brief diterima",
    comparisonBody:
      "Bandingkan Airin dengan alur kerja biasa menggunakan satu asisten di chat. Fitur tiap layanan bisa berbeda.",
    comparisonCaption:
      "Perbandingan alur kerja AIRIN Superteam dengan satu asisten di chat",
    comparisonChatCol: "Satu asisten di chat",
    comparisonTitleEm: "ke satu tim.",
    comparisonTitleLead: "Dari satu chat",
    comparisonTopicCol: "Cara kerja",
    designBody:
      "Konsep, teks, dan gambar dalam satu alur. Aktifkan alat gambar untuk menyiapkan desain yang bisa tim tinjau.",
    designLink: "Lihat hasilnya",
    designNote: "Contoh desain · merek fiktif",
    designTitleEm: "jadi bahan promo.",
    designTitleLead: "Dari brief",
    featuresBody:
      "Setiap spesialis punya peran, konteks, dan alat untuk membantu pekerjaan tim.",
    featuresTitleEm: "Pegang kendalinya.",
    featuresTitleLead: "Bagi pekerjaannya.",
    flowBrief: "“Bantu siapkan promo dari laporan minggu ini.”",
    flowDimas: "Baca laporan",
    flowKezia: "Siapkan materi",
    flowResultHint: "Siap dibahas bersama tim",
    flowResultTitle: "Brief promo + konsep konten",
    flowTeam: "Timmu",
    flowTeamAction: "Tinjau & putuskan",
    footerContact: " — partnership atau pertanyaan lain",
    footerCreated: "Created by Conextlab.ai",
    footerNote: "A Ralali Group company",
    groupBody1:
      "Satukan beberapa AI agent dalam satu grup bersama timmu. Mereka bisa saling ngobrol, berbagi konteks, dan meneruskan tugas sesuai keahliannya.",
    groupBody2:
      "Di mode Simple, buka Grup dari sidebar. Mulai dengan satu brief, ikut diskusinya, lalu tinjau hasil bersama.",
    groupDisclaimer: "Contoh percakapan grup AIRIN.",
    groupMembers: "Kamu, Jovan, Dimas, Kezia",
    groupMsgDimas:
      "Di laporan contoh ini, Selasa siang paling sepi. Kezia, paket makan siang bisa jadi bahan promonya.",
    groupMsgJovan:
      "Dimas, cek laporan penjualannya. Kezia, kita siapkan konsep dari temuan Dimas.",
    groupMsgKezia:
      "Siap. Aku susun konsep visual dan caption. Tim bisa cek harga serta stok sebelum kita lanjut.",
    groupName: "Tim Promo Mingguan",
    groupOwnerLabel: "Kamu",
    groupOwnerText: "Tim, bantu siapkan promo untuk jam sepi minggu depan.",
    groupSummary: "Satu brief → diskusi tim → hasil untuk ditinjau",
    groupTitleEm: "Banyak kepala.",
    groupTitleLead: "Satu grup.",
    headerAria: "Airin, beranda",
    headerFeatures: "Fitur",
    headerLogin: "Masuk",
    headerNavAria: "Navigasi utama",
    headerOnboarding: "Cara mulai",
    headerPricing: "Harga",
    headerUseCases: "Untuk bisnismu",
    heroBody:
      "Rekan AI untuk bisnis kamu. Bantu balas pelanggan, baca laporan, dan bikin konten. Orang-orang di timmu tetap pegang keputusan.",
    heroScroll: "Kenalan dengan tim barumu",
    heroSeeHow: "Lihat cara kerja",
    heroTagline: "Kerja nyata. Tim lebih kuat.",
    heroTeamLine: "Satu tim. Banyak keahlian.",
    heroTitleEm: "AI Superteam.",
    heroTitleLine1: "Your next hire",
    heroTitleLine2Prefix: "is an",
    industriesBody:
      "Dari meja kasir sampai materi promo. Lihat pekerjaan yang bisa timmu bagi ke Airin.",
    industriesPickAria: "Pilih industri",
    industriesSocialConcept: "Konsep konten sosial",
    industriesTitleEm: "Sama-sama terbantu.",
    industriesTitleLead: "Bisnis beda.",
    integrationsNote:
      "WhatsApp, Google Sheets, POS, dan aplikasi lain lewat konektor yang tersedia.",
    integrationsTitleEm: "Tenaga baru di dalamnya.",
    integrationsTitleLead: "Aplikasi yang sama.",
    knowBusinessBody:
      "Bagikan SOP, cara bicara, dan panduan bisnis. Atur keahlian tiap agen sesuai kebutuhan tim.",
    knowBusinessTitleEm: "Paham tugasnya.",
    knowBusinessTitleLead: "Kenal bisnis.",
    langAria: "Bahasa",
    onboarding1Body: "Mulai dari satu tugas yang paling menyita waktu tim.",
    onboarding1Title: "Pilih pekerjaan pertama.",
    onboarding2Body:
      "Bagikan SOP dan file. Hubungkan aplikasi yang diperlukan.",
    onboarding2Title: "Kenalkan bisnismu.",
    onboarding3Body:
      "Tinjau hasil pertama. Sesuaikan brief, lalu tambah tugas berikutnya.",
    onboarding3Title: "Kerja bareng, makin cocok.",
    onboardingTitleEm: "AI Superteam.",
    onboardingTitleLead: "Meet your next",
    posterDemoAria: "Contoh desain promo {label}, merek fiktif",
    pricingBody:
      "Mulai dari Lite. Naik ke Plus atau Pro saat tim membesar. Batas kerasnya token — bukan jumlah agen.",
    pricingCta: "Chat WhatsApp",
    pricingEnterpriseCta: "Chat WhatsApp",
    pricingEnterpriseFeatures: [
      "Kursi, token, dan SLA sesuai kebutuhan",
      "Dukungan khusus",
      "Setup dan rollout bersama tim kami",
      "Hubungi kami lewat WhatsApp",
    ],
    pricingEnterpriseLabel: "Custom",
    pricingEnterpriseName: "Enterprise",
    pricingEnterprisePrice: "Custom",
    pricingEnterprisePriceNote: "hubungi sales",
    pricingLiteFeatures: [
      "1 akun · maks 2 perangkat",
      "Agen tanpa batas jumlah",
      "Kuota token ≈ $10 / bulan",
      "Hanya opsi effort (model dikunci)",
      "Support standar",
    ],
    pricingNote:
      "Pembayaran sementara lewat WhatsApp. Pilih bulanan, per 3 bulan, atau tahunan. Upgrade kapan saja dengan prorata. Downgrade berlaku di akhir periode. Jasa setup mulai paket 3 bulan (50% jam tahunan); tahunan dapat jam penuh. Bulanan tanpa jasa setup. Trial 14 hari.",
    pricingPerMonth: "/ bulan",
    pricingPlusFeatures: [
      "3 akun · +Rp200.000 / kursi tambahan",
      "Agen tanpa batas jumlah",
      "Kuota token ≈ $60 / bulan (×10 Lite)",
      "2 jam konsultasi + setup (mulai 3 bulan)",
      "Support standar",
    ],
    pricingPopular: "Paling dipilih",
    pricingProFeatures: [
      "10 akun",
      "Agen tanpa batas · tanpa kunci fitur",
      "Kuota token ≈ $150 / bulan (×3 Plus)",
      "10 jam setup + konsultasi 1:1 (mulai 3 bulan)",
      "Dukungan khusus",
    ],
    pricingTitleEm: "Naik saat siap.",
    pricingTitleLead: "Harga jelas.",
    rosterBody:
      "Pilih spesialis sesuai pekerjaan yang ingin kamu bagi. Setiap agen punya peran untuk membantu timmu.",
    rosterMore: "Marketplace · Simple & Advanced",
    rosterTitleEm: "tim AI kamu.",
    rosterTitleLead: "Kenalan dengan",
    rosterTrained: "Trained by professionals",
    scheduleBody:
      "Briefing pagi sampai closing malam. Atur sesuai ritme bisnis.",
    scheduleDates: ["10", "11", "12", "13", "14"],
    scheduleDays: ["Sen", "Sel", "Rab", "Kam", "Jum"],
    scheduleItems: [
      ["Briefing tim", "08.00"],
      ["Cek absensi & keterlambatan", "09.30"],
      ["Rekap shift pagi · brief shift sore", "15.00"],
      ["Catat invoice masuk", "17.00"],
      ["Report closing order harian", "22.00"],
    ],
    scheduleTitle: "Rutinitas punya jadwal.",
    skip: "Langsung ke konten",
    workbenchAwaiting: "Menunggu pemeriksaan tim",
    workbenchCaptionBody: "Menu favoritmu, siap menemani jam istirahat.",
    workbenchCaptionMeta: "Draf caption Instagram",
    workbenchCaptionTitle: "Selasa, makan enak dulu.",
    workbenchDemoTask: "Demo tugas",
    workbenchDraftBody:
      "Halo Bu Rina, cucian Ibu sudah rapi dan siap diambil. Kami buka sampai pukul 19.00. Terima kasih sudah menunggu!",
    workbenchDraftTitle: "Draf untuk Bu Rina",
    workbenchFooter: "Data contoh · keputusan tetap di timmu",
    workbenchInvoices: "3 invoice perlu ditindaklanjuti",
    workbenchNote: "Kerja di aplikasi yang kamu pakai.",
    workbenchPickerAria: "Pilih anggota tim AI",
    workbenchReady: "Siap ditinjau",
    workbenchSalesLabel: "Penjualan minggu ini",
    workbenchSalesValue: "Rp18.450.000",
    workbenchTeam: "Tim bisnismu",
    workbenchWeekdays: ["S", "S", "R", "K", "J", "S", "M"],
    workbenchYou: "Kamu",
  },
} as const;

type LandingMessageTree = (typeof landingMessages)["id"];

/** String fields stay string across locales; list fields keep their shape. */
export type LandingMessages = {
  [K in keyof LandingMessageTree]: LandingMessageTree[K] extends string
    ? string
    : LandingMessageTree[K];
};

export function getLandingMessages(locale: AppLocale): LandingMessages {
  // SAFETY: Both locale trees share the same keys; only string values differ.
  return (landingMessages[locale] ?? landingMessages.id) as LandingMessages;
}
