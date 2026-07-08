import { EXAMPLE_PROJECTS } from "./exampleProjects";

interface ExampleCardsProps {
  /** Called with the example's full prefill text when a card is clicked. */
  onSelect: (prefillText: string) => void;
}

/**
 * Four cross-category example project cards under the homepage input.
 * Clicking a card prefills the chat input (no auto-send, no network call).
 */
export function ExampleCards({ onSelect }: ExampleCardsProps) {
  return (
    <div className="flex flex-col items-center gap-3" style={{ marginTop: 24 }}>
      <div className="text-xs tracking-wider text-[var(--color-brand-secondary-light)]">
        — 试试这些，点击即可开始 —
      </div>
      <div className="grid grid-cols-2 gap-3.5 md:flex md:flex-wrap md:justify-center md:gap-5">
        {EXAMPLE_PROJECTS.map((p) => (
          <button
            key={p.id}
            type="button"
            data-testid={`example-card-${p.id}`}
            onClick={() => onSelect(p.prefillText)}
            className="w-[164px] overflow-hidden rounded-xl border md:w-[220px] border-[var(--color-border-card)] bg-[var(--color-bg-card)] text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--color-brand-primary-light)] hover:shadow-[0_8px_24px_rgba(20,201,201,0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] active:translate-y-0 active:scale-[0.99]"
          >
            <div
              className="relative h-[88px] md:h-[124px]"
              style={p.screenshot ? undefined : { background: p.fallbackGradient }}
            >
              {p.screenshot && (
                <img
                  src={p.screenshot}
                  alt={p.title}
                  className="h-full w-full object-cover"
                />
              )}
              <span
                className="absolute bottom-2 left-2.5 rounded bg-black/40 text-[10px] tracking-wide text-white/90 backdrop-blur-sm"
                style={{ padding: "2px 6px" }}
              >
                {p.category}
              </span>
            </div>
            <div style={{ padding: "10px 12px 12px" }}>
              <div className="text-[13px] font-semibold text-[var(--color-text-heading)] md:text-sm">
                {p.title}
              </div>
              <div className="flex items-baseline justify-between gap-2" style={{ marginTop: 4 }}>
                <span className="truncate text-[11px] text-[var(--color-text-body)] opacity-70">
                  {p.features}
                </span>
                <span className="shrink-0 text-[11px] font-medium text-[var(--color-brand-primary-active)]">
                  {p.estLabel}
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
