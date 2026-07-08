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
  // NOTE: spacing is inline styles, not Tailwind utilities — the unlayered
  // `* { margin:0; padding:0 }` reset in index.css overrides all layered
  // margin/padding utilities app-wide.
  return (
    <div
      className="flex w-full flex-col items-center gap-4"
      style={{ marginBottom: 36 }}
      data-testid="process-steps"
    >
      <div className="flex items-center gap-1.5 text-xs text-[var(--color-text-body)] opacity-70">
        <Clock size={13} aria-hidden />
        {TOTAL_TIME_LABEL}
      </div>
      <div
        className="flex max-w-full items-start overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ paddingLeft: 16, paddingRight: 16 }}
      >
        {PROCESS_STEPS.map((step, i) => {
          const Icon = STEP_ICONS[i];
          return (
            <Fragment key={step.title}>
              {i > 0 && (
                <div
                  className="h-px w-7 shrink-0 bg-[var(--color-border-card)] md:w-24"
                  style={{ marginTop: 23.5 }}
                  aria-hidden
                />
              )}
              <div className="flex w-[104px] shrink-0 flex-col items-center text-center md:w-[128px]">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--color-brand-primary-lighter)] bg-[var(--color-brand-primary-lightest)]">
                  <Icon size={21} className="text-[var(--color-brand-primary)]" />
                </div>
                <div
                  className="text-sm font-medium text-[var(--color-text-heading)]"
                  style={{ marginTop: 10 }}
                >
                  {step.title}
                </div>
                <div className="text-xs leading-relaxed" style={{ marginTop: 4 }}>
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
