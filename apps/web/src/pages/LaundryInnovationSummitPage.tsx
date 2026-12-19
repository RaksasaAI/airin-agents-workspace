import {
  billingWhatsAppHref,
  ENTERPRISE_CONTACT,
  PAID_PLANS,
  type PaidPlanId,
  paidPlanWhatsAppTemplate,
} from "@airin/core/billing";
import { Button } from "@airin/ui/button";
import { Input } from "@airin/ui/input";
import {
  Analytics01Icon,
  Image01Icon,
  Location01Icon,
  Message01Icon,
  SparklesIcon,
  TableIcon,
} from "hugeicons-react";
import { type ComponentType, type FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { useTheme } from "@/context/use-theme";
import { friendlyError } from "@/lib/friendly-error";
import { type MessageKey, t } from "@/lib/i18n";
import { submitLaundryInnovationSummitWaitlist } from "@/lib/laundry-innovation-summit-waitlist";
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

const initialForm = {
  businessName: "",
  email: "",
  name: "",
  whatsapp: "",
};

export function LaundryInnovationSummitPage() {
  const { resolvedTheme } = useTheme();
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await submitLaundryInnovationSummitWaitlist(form);
      setSubmitted(true);
      setForm(initialForm);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? friendlyError(cause)
          : t("pages.laundrySummit.submitFailed")
      );
    } finally {
      setSubmitting(false);
    }
  }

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

        <section
          aria-labelledby="waitlist-heading"
          className="mt-14 rounded-2xl border border-border/80 bg-card p-6 sm:p-8"
          id="daftar-tunggu"
        >
          <div className="mb-6 space-y-2 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-muted-foreground text-xs">
              <SparklesIcon aria-hidden className="size-3.5" />
              {t("pages.laundrySummit.waitlistBadge")}
            </div>
            <h2 className="font-semibold text-xl" id="waitlist-heading">
              {t("pages.laundrySummit.waitlistHeading")}
            </h2>
            <p className="text-muted-foreground text-sm">
              {t("pages.laundrySummit.waitlistBody")}
            </p>
          </div>

          {submitted ? (
            <p
              className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-6 text-center text-emerald-900 text-sm dark:text-emerald-100"
              role="status"
            >
              {t("pages.laundrySummit.thanks")}
            </p>
          ) : (
            <form
              className="mx-auto max-w-md space-y-4"
              onSubmit={handleSubmit}
            >
              <Field
                autoComplete="name"
                id="lis-name"
                label={t("pages.laundrySummit.fieldName")}
                onChange={(value) =>
                  setForm((prev) => ({ ...prev, name: value }))
                }
                required
                value={form.name}
              />
              <Field
                autoComplete="organization"
                id="lis-business"
                label={t("pages.laundrySummit.fieldBusiness")}
                onChange={(value) =>
                  setForm((prev) => ({ ...prev, businessName: value }))
                }
                required
                value={form.businessName}
              />
              <Field
                autoComplete="tel"
                id="lis-whatsapp"
                inputMode="tel"
                label={t("pages.laundrySummit.fieldWhatsApp")}
                onChange={(value) =>
                  setForm((prev) => ({ ...prev, whatsapp: value }))
                }
                placeholder="08xxxxxxxxxx"
                required
                value={form.whatsapp}
              />
              <Field
                autoComplete="email"
                id="lis-email"
                label={t("pages.laundrySummit.fieldEmail")}
                onChange={(value) =>
                  setForm((prev) => ({ ...prev, email: value }))
                }
                required
                type="email"
                value={form.email}
              />
              {error ? (
                <p className="text-destructive text-sm" role="alert">
                  {error}
                </p>
              ) : null}
              <Button
                className="w-full"
                disabled={submitting}
                size="lg"
                type="submit"
              >
                {submitting
                  ? t("pages.laundrySummit.sending")
                  : t("pages.laundrySummit.joinWaitlist")}
              </Button>
            </form>
          )}
        </section>

        <p className="mt-10 text-center text-muted-foreground text-xs leading-relaxed">
          {t("pages.laundrySummit.footer")}
        </p>
      </main>
    </div>
  );
}

function Field({
  id,
  label,
  onChange,
  type = "text",
  value,
  required,
  autoComplete,
  inputMode,
  placeholder,
}: {
  id: string;
  label: string;
  onChange: (value: string) => void;
  type?: string;
  value: string;
  required?: boolean;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5 text-left">
      <label className="font-medium text-sm" htmlFor={id}>
        {label}
      </label>
      <Input
        autoComplete={autoComplete}
        className="h-11"
        id={id}
        inputMode={inputMode}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        type={type}
        value={value}
      />
    </div>
  );
}
