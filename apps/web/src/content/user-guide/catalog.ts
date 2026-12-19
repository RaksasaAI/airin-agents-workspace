import { getCurrentLocale } from "@/lib/i18n";
import ch00 from "./00-peta-halaman.md?raw";
import ch01 from "./01-mulai.md?raw";
import ch02 from "./02-akun-dan-keamanan.md?raw";
import ch03 from "./03-organisasi-dan-pengguna.md?raw";
import ch04 from "./04-agen.md?raw";
import ch05 from "./05-chat.md?raw";
import ch06 from "./06-kerja-tim-agen.md?raw";
import ch07 from "./07-memori-dan-pengetahuan.md?raw";
import ch08 from "./08-skills.md?raw";
import ch09 from "./09-file-dan-artifacts.md?raw";
import ch10 from "./10-otomasi-dan-workflow.md?raw";
import ch11 from "./11-integrasi-dan-tools.md?raw";
import ch12 from "./12-channel.md?raw";
import ch13 from "./13-admin-platform.md?raw";
import ch14 from "./14-batas-faq-dan-istilah.md?raw";
import enCh00 from "./en/00-peta-halaman.md?raw";
import enCh01 from "./en/01-mulai.md?raw";
import enCh02 from "./en/02-akun-dan-keamanan.md?raw";
import enCh03 from "./en/03-organisasi-dan-pengguna.md?raw";
import enCh04 from "./en/04-agen.md?raw";
import enCh05 from "./en/05-chat.md?raw";
import enCh06 from "./en/06-kerja-tim-agen.md?raw";
import enCh07 from "./en/07-memori-dan-pengetahuan.md?raw";
import enCh08 from "./en/08-skills.md?raw";
import enCh09 from "./en/09-file-dan-artifacts.md?raw";
import enCh10 from "./en/10-otomasi-dan-workflow.md?raw";
import enCh11 from "./en/11-integrasi-dan-tools.md?raw";
import enCh12 from "./en/12-channel.md?raw";
import enCh13 from "./en/13-admin-platform.md?raw";
import enCh14 from "./en/14-batas-faq-dan-istilah.md?raw";
import enReadme from "./en/README.md?raw";
import readme from "./README.md?raw";

export interface UserGuideChapter {
  /** Markdown body (links rewritten for in-app routes). */
  body: string;
  id: string;
  /** Short label for the sidebar. */
  title: string;
}

function titleFromMarkdown(markdown: string, fallback: string): string {
  const match = /^#\s+(.+)$/m.exec(markdown);

  if (!match?.[1]) {
    return fallback;
  }

  return match[1]
    .replace(/^\d+\.\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Turn repo-relative .md links into /guide/:id routes. */
export function rewriteUserGuideLinks(markdown: string): string {
  return markdown
    .replace(/\]\(\.\/([^)#]+)\.md(#[^)]*)?\)/g, (_full, file, hash) => {
      const id = String(file).replace(/^README$/i, "index");

      return `](/guide/${id}${hash ?? ""})`;
    })
    .replace(
      /\]\(\.\/README\.md(#[^)]*)?\)/gi,
      (_full, hash) => `](/guide${hash ?? ""})`
    )
    .replace(/\]\(\.\.\/airin-product-overview\.html\)/g, "](/guide)")
    .replace(/\]\(\.\.\/current-state-brd-prd[^)]*\)/g, "](/guide)");
}

function chapter(
  id: string,
  raw: string,
  fallbackTitle: string
): UserGuideChapter {
  return {
    body: rewriteUserGuideLinks(raw),
    id,
    title: titleFromMarkdown(raw, fallbackTitle),
  };
}

interface ChapterSource {
  fallbackTitle: { en: string; id: string };
  id: string;
  raw: { en: string; id: string };
}

const CHAPTER_SOURCES: readonly ChapterSource[] = [
  {
    fallbackTitle: { en: "User guide", id: "Panduan Pengguna" },
    id: "index",
    raw: { en: enReadme, id: readme },
  },
  {
    fallbackTitle: { en: "Page map", id: "Peta halaman" },
    id: "00-peta-halaman",
    raw: { en: enCh00, id: ch00 },
  },
  {
    fallbackTitle: { en: "Getting started", id: "Mulai memakai Airin" },
    id: "01-mulai",
    raw: { en: enCh01, id: ch01 },
  },
  {
    fallbackTitle: { en: "Account and security", id: "Akun dan keamanan" },
    id: "02-akun-dan-keamanan",
    raw: { en: enCh02, id: ch02 },
  },
  {
    fallbackTitle: {
      en: "Organization and users",
      id: "Organisasi dan pengguna",
    },
    id: "03-organisasi-dan-pengguna",
    raw: { en: enCh03, id: ch03 },
  },
  {
    fallbackTitle: { en: "Agents", id: "Agen" },
    id: "04-agen",
    raw: { en: enCh04, id: ch04 },
  },
  {
    fallbackTitle: { en: "Chat", id: "Chat" },
    id: "05-chat",
    raw: { en: enCh05, id: ch05 },
  },
  {
    fallbackTitle: { en: "Agent teamwork", id: "Kerja tim agen" },
    id: "06-kerja-tim-agen",
    raw: { en: enCh06, id: ch06 },
  },
  {
    fallbackTitle: { en: "Memory and knowledge", id: "Memori dan pengetahuan" },
    id: "07-memori-dan-pengetahuan",
    raw: { en: enCh07, id: ch07 },
  },
  {
    fallbackTitle: { en: "Skills", id: "Skills" },
    id: "08-skills",
    raw: { en: enCh08, id: ch08 },
  },
  {
    fallbackTitle: { en: "Files and artifacts", id: "File dan artifacts" },
    id: "09-file-dan-artifacts",
    raw: { en: enCh09, id: ch09 },
  },
  {
    fallbackTitle: {
      en: "Automation and workflows",
      id: "Otomasi dan workflow",
    },
    id: "10-otomasi-dan-workflow",
    raw: { en: enCh10, id: ch10 },
  },
  {
    fallbackTitle: { en: "Integrations and tools", id: "Integrasi dan tools" },
    id: "11-integrasi-dan-tools",
    raw: { en: enCh11, id: ch11 },
  },
  {
    fallbackTitle: { en: "Channels", id: "Channel" },
    id: "12-channel",
    raw: { en: enCh12, id: ch12 },
  },
  {
    fallbackTitle: { en: "Platform admin", id: "Admin platform" },
    id: "13-admin-platform",
    raw: { en: enCh13, id: ch13 },
  },
  {
    fallbackTitle: {
      en: "Limits, FAQ, and glossary",
      id: "Batas, FAQ, dan istilah",
    },
    id: "14-batas-faq-dan-istilah",
    raw: { en: enCh14, id: ch14 },
  },
];

const chaptersByLocale = new Map<"en" | "id", readonly UserGuideChapter[]>();

/**
 * Chapters in the current dashboard language (English files for "en",
 * Indonesian otherwise). Call when rendering, not at module top level.
 */
export function getUserGuideChapters(): readonly UserGuideChapter[] {
  const locale = getCurrentLocale() === "en" ? "en" : "id";
  let chapters = chaptersByLocale.get(locale);

  if (!chapters) {
    chapters = CHAPTER_SOURCES.map((source) =>
      chapter(source.id, source.raw[locale], source.fallbackTitle[locale])
    );
    chaptersByLocale.set(locale, chapters);
  }

  return chapters;
}

export function findUserGuideChapter(
  slug: string | undefined
): UserGuideChapter {
  const id = !slug || slug === "readme" ? "index" : slug;
  const chapters = getUserGuideChapters();

  return chapters.find((chapter) => chapter.id === id) ?? chapters[0];
}

export function userGuidePath(chapterId: string): string {
  return chapterId === "index" ? "/guide" : `/guide/${chapterId}`;
}

export interface AdjacentUserGuideChapters {
  next: UserGuideChapter | null;
  previous: UserGuideChapter | null;
}

export function adjacentUserGuideChapters(
  chapterId: string
): AdjacentUserGuideChapters {
  const chapters = getUserGuideChapters();
  const index = chapters.findIndex((chapter) => chapter.id === chapterId);

  if (index < 0) {
    return { next: null, previous: null } satisfies AdjacentUserGuideChapters;
  }

  return {
    next: chapters[index + 1] ?? null,
    previous: chapters[index - 1] ?? null,
  } satisfies AdjacentUserGuideChapters;
}
