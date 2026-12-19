import { cn } from "@airin/ui/utils";
import {
  SETUP_STEPS,
  type SetupStepId,
} from "@/components/setup-wizard/setup-wizard.shared";
import { t } from "@/lib/i18n";

interface SetupWizardStepperProps {
  currentStep: SetupStepId;
}

export function SetupWizardStepper({ currentStep }: SetupWizardStepperProps) {
  const current = SETUP_STEPS.find((step) => step.id === currentStep)!;

  return (
    <nav aria-label={t("admin.setup.stepper.progress")} className="space-y-2">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <p className="text-muted-foreground">
          {t("admin.setup.stepper.stepOf", {
            current: currentStep,
            total: SETUP_STEPS.length,
          })}
        </p>
        <p className="font-medium text-foreground">{t(current.label)}</p>
      </div>

      <ol className="flex items-center gap-1">
        {SETUP_STEPS.map((step, index) => {
          const isCompleted = currentStep > step.id;
          const isCurrent = currentStep === step.id;

          return (
            <li
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "flex flex-1 items-center gap-1",
                index === 3 && "ml-1.5"
              )}
              key={step.id}
            >
              <div
                className={cn(
                  "h-1 w-full rounded-full transition-colors",
                  isCompleted || isCurrent ? "bg-primary" : "bg-border"
                )}
              />
              <span className="sr-only">
                {t(step.label)}
                {isCompleted
                  ? t("admin.setup.stepper.completed")
                  : isCurrent
                    ? t("admin.setup.stepper.current")
                    : t("admin.setup.stepper.upcoming")}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
