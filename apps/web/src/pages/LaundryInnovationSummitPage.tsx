import {
  billingWhatsAppHref,
  ENTERPRISE_CONTACT,
  PAID_PLANS,
  type PaidPlanId,
  paidPlanWhatsAppTemplate,
} from "@airin/core/billing";
import {
  Analytics01Icon,
  Image01Icon,
  Location01Icon,
  Message01Icon,
  TableIcon,
} from "hugeicons-react";
import type { ComponentType } from "react";
import { Link } from "react-router-dom";
import { useTheme } from "@/context/use-theme";
import { type MessageKey, t } from "@/lib/i18n";
import { markLogoSrc } from "@/lib/theme";

const IDR = new Intl.NumberFormat("id-ID", {
  currency: "IDR",
  maximumFractionDigits: 0,
  style: "currency",
});

function formatIdr(amount: number): string {
  return IDR.format(amount).replace(/\s/g, "");
}

const SUMMIT_PLANS: Array<{
  detail: MessageKey;
  id: PaidPlanId;
  name: string;
  price: string;
}> = [
  {
    detail: "pages.laundrySummit.planLite",
    id: "lite",
    name: PAID_PLANS.lite.name,
    price: formatIdr(PAID_PLANS.lite.priceIdrPerMonth),
  },
  {
    detail: "pages.laundrySummit.planPlus",
    id: "plus",
    name: PAID_PLANS.plus.name,
    price: formatIdr(PAID_PLANS.plus.priceIdrPerMonth),
  },
  {
    detail: "pages.laundrySummit.planPro",
    id: "pro",
    name: PAID_PLANS.pro.name,
    price: formatIdr(PAID_PLANS.pro.priceIdrPerMonth),
  },
];

type Capability = {
  description: MessageKey;
  icon: ComponentType<{ className?: string }>;
  title: MessageKey;
};

const CAPABILITIES: Capability[] = [
  {
    description: "pages.laundrySummit.capSocialBody",
    icon: Image01Icon,
    title: "pages.laundrySummit.capSocialTitle",
  },
  {
    description: "pages.laundrySummit.capWhatsAppBody",
    icon: Message01Icon,
    title: "pages.laundrySummit.capWhatsAppTitle",
  },
  {
    description: "pages.laundrySummit.capAnalystBody",
    icon: Analytics01Icon,
    title: "pages.laundrySummit.capAnalystTitle",
  },
  {
    description: "pages.laundrySummit.capFinanceBody",
    icon: TableIcon,
    title: "pages.laundrySummit.capFinanceTitle",
  },
  {
    description: "pages.laundrySummit.capVisibilityBody",
    icon: Location01Icon,
    title: "pages.laundrySummit.capVisibilityTitle",
  },
];

export function LaundryInnovationSummitPage() {
  const { resolvedTheme } = useTheme();

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-border/60 border-b">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              alt="Airin"
              className="size-8 rounded-lg"
              height={32}
              src={markLogoSrc(resolvedTheme)}
              width={32}
            />
            <span className="font-semibold text-sm tracking-tight">Airin</span>
          </div>
          <Link
            className="text-muted-foreground text-sm underline-offset-4 hover:text-foreground hover:underline"
            to="/login"
          >
            {t("pages.laundrySummit.login")}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <section className="space-y-4 text-center">
          <p className="text-muted-foreground text-sm tracking-wide">
            Laundry Innovation Summit
          </p>
          <h1 className="text-balance font-semibold text-3xl tracking-tight sm:text-4xl">
            {t("pages.laundrySummit.heroTitle")}
          </h1>
          <p className="mx-auto max-w-xl text-pretty text-base text-muted-foreground leading-relaxed sm:text-lg">
            {t("pages.laundrySummit.heroBody")}{" "}
            <span className="text-foreground">
              {t("pages.laundrySummit.heroHighlight")}
            </span>
            .
          </p>
        </section>

        <section
          aria-labelledby="capability-heading"
          className="mt-14 space-y-6"
        >
          <h2
            className="text-center font-medium text-foreground text-lg"
            id="capability-heading"
          >
            {t("pages.laundrySummit.capabilityHeading")}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {CAPABILITIES.map(({ description, icon: Icon, title }) => (
              <li
                className="rounded-2xl border border-border/80 bg-card p-5 text-left shadow-none"
                key={title}
              >
                <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
                  <Icon aria-hidden className="size-5" />
                </div>
                <h3 className="font-medium text-base">{t(title)}</h3>
                <p className="mt-1.5 text-muted-foreground text-sm leading-relaxed">
                  {t(description)}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="summit-pricing-heading"
          className="mt-14 space-y-5"
          id="harga"
        >
          <div className="space-y-2 text-center">
            <h2
              className="font-medium text-foreground text-lg"
              id="summit-pricing-heading"
            >
              {t("pages.laundrySummit.pricingHeading")}
            </h2>
            <p className="text-muted-foreground text-sm">
              {t("pages.laundrySummit.pricingHint")}
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-3">
            {SUMMIT_PLANS.map((plan) => (
              <li
                className="rounded-2xl border border-border/80 bg-card p-4 text-left shadow-none"
                key={plan.id}
              >
                <p className="font-medium text-sm">{plan.name}</p>
                <p className="mt-1 font-semibold text-base tabular-nums">
                  {plan.price}
                  <span className="font-normal text-muted-foreground text-xs">
                    {" "}
                    {t("pages.laundrySummit.perMonth")}
                  </span>
                </p>
                <p className="mt-2 text-muted-foreground text-xs leading-relaxed">
                  {t(plan.detail)}
                </p>
                <a
                  className="mt-3 inline-block text-foreground text-xs underline underline-offset-4"
                  href={billingWhatsAppHref(paidPlanWhatsAppTemplate(plan.id))}
                  rel="noreferrer"
                  target="_blank"
                >
                  {t("pages.laundrySummit.chatWhatsApp")}
                </a>
              </li>
            ))}
          </ul>
          <p className="text-center text-muted-foreground text-xs">
            Enterprise:{" "}
            <a
              className="underline underline-offset-4 hover:text-foreground"
              href={billingWhatsAppHref(ENTERPRISE_CONTACT.template)}
              rel="noreferrer"
              target="_blank"
            >
              {t("pages.laundrySummit.chatWhatsAppLower")}
            </a>
            {" · "}
            <Link
              className="underline underline-offset-4 hover:text-foreground"
              to="/#harga"
            >
              {t("pages.laundrySummit.fullDetails")}
            </Link>
          </p>
        </section>

        <p className="mt-10 text-center text-muted-foreground text-xs leading-relaxed">
          {t("pages.laundrySummit.footer")}
        </p>
      </main>
    </div>
  );
}
