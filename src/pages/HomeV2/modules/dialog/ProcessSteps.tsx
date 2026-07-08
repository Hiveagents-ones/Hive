import { Fragment } from "react";
import {
  MessageCircle,
  Target,
  Bot,
  CheckCircle2,
  Rocket,
  Clock,
  type LucideIcon,
} from "lucide-react";
import { PROCESS_STEPS, TOTAL_TIME_LABEL } from "./processTimings";

/** Icons matched by index to PROCESS_STEPS entries. */
const STEP_ICONS: LucideIcon[] = [MessageCircle, Target, Bot, CheckCircle2, Rocket];

/**
 * Horizontal five-step process strip: circular icon nodes joined by a thin
 * connector line, with a quiet total-time note above. Pure presentational;
 * copy and timings come from processTimings.ts.
 */
export function ProcessSteps() {
  return (
    <div className="mb-9 flex w-full flex-col items-center gap-4" data-testid="process-steps">
      <div className="flex items-center gap-1.5 text-xs text-[var(--color-text-body)] opacity-70">
        <Clock size={13} aria-hidden />
        {TOTAL_TIME_LABEL}
      </div>
      <div className="flex max-w-full items-start overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {PROCESS_STEPS.map((step, i) => {
          const Icon = STEP_ICONS[i];
          return (
            <Fragment key={step.title}>
              {i > 0 && (
                <div
                  className="mt-5 h-px w-7 shrink-0 bg-[var(--color-border-card)] md:w-12"
                  aria-hidden
                />
              )}
              <div className="flex w-[104px] shrink-0 flex-col items-center text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-brand-primary-lighter)] bg-[var(--color-brand-primary-lightest)]">
                  <Icon size={18} className="text-[var(--color-brand-primary)]" />
                </div>
                <div className="mt-2.5 text-[13px] font-medium text-[var(--color-text-heading)]">
                  {step.title}
                </div>
                <div className="mt-1 text-xs leading-relaxed">
                  <span className="text-[var(--color-text-body)] opacity-75">{step.note}</span>
                  <br />
                  <span className="font-medium text-[var(--color-brand-primary-active)]">
                    {step.time}
                  </span>
                </div>
              </div>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
