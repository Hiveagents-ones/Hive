import { Fragment } from "react";
import {
  MessageCircle,
  Target,
  Bot,
  CheckCircle2,
  Rocket,
  ArrowRight,
  Clock,
  type LucideIcon,
} from "lucide-react";
import { PROCESS_STEPS, TOTAL_TIME_LABEL } from "./processTimings";

/** Icons matched by index to PROCESS_STEPS entries. */
const STEP_ICONS: LucideIcon[] = [MessageCircle, Target, Bot, CheckCircle2, Rocket];

/**
 * Horizontal five-step process strip with a total-time badge.
 * Pure presentational; copy and timings come from processTimings.ts.
 */
export function ProcessSteps() {
  return (
    <div className="mb-8 flex w-full flex-col items-center gap-5" data-testid="process-steps">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-brand-primary-lighter)] bg-[var(--color-brand-primary-lightest)] px-4 py-1.5 text-[13px] font-medium text-[var(--color-brand-primary-active)] dark:bg-transparent dark:text-[var(--color-brand-primary-light)]">
        <Clock size={14} />
        {TOTAL_TIME_LABEL}
      </div>
      <div className="flex max-w-full items-start justify-start gap-2 overflow-x-auto px-2 [scrollbar-width:none] md:justify-center">
        {PROCESS_STEPS.map((step, i) => {
          const Icon = STEP_ICONS[i];
          return (
            <Fragment key={step.title}>
              {i > 0 && (
                <ArrowRight
                  size={18}
                  className="mt-4 shrink-0 text-[var(--color-brand-primary-lighter)]"
                  aria-hidden
                />
              )}
              <div className="flex w-24 shrink-0 flex-col items-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--color-brand-primary-lighter)] bg-[var(--color-brand-primary-lightest)] shadow-sm dark:bg-transparent">
                  <Icon size={26} className="text-[var(--color-brand-primary)]" />
                </div>
                <div className="mt-2 text-[13px] font-medium">{step.title}</div>
                <div className="mt-0.5 text-[11px] text-[var(--color-brand-secondary-light)]">
                  {step.note}
                </div>
                <div className="mt-1 rounded-full bg-[var(--color-brand-primary-lightest)] px-2 text-[11px] text-[var(--color-brand-primary-active)] dark:bg-transparent dark:text-[var(--color-brand-primary-light)]">
                  {step.time}
                </div>
              </div>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
