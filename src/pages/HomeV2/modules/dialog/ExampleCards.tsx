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
    <div className="mt-6 flex flex-col items-center gap-3">
      <div className="text-xs tracking-wider text-[var(--color-brand-secondary-light)]">
        — 试试这些，点击即可开始 —
      </div>
      <div className="grid grid-cols-2 gap-3.5 md:flex md:flex-wrap md:justify-center">
        {EXAMPLE_PROJECTS.map((p) => (
          <button
            key={p.id}
            type="button"
            data-testid={`example-card-${p.id}`}
            onClick={() => onSelect(p.prefillText)}
            className="w-[150px] overflow-hidden rounded-xl border border-[var(--color-border-card)] bg-[var(--color-bg-card)] text-left transition-all hover:-translate-y-0.5 hover:shadow-lg"
          >
            <div
              className="relative h-[92px]"
              style={p.screenshot ? undefined : { background: p.fallbackGradient }}
            >
              {p.screenshot && (
                <img
                  src={p.screenshot}
                  alt={p.title}
                  className="h-full w-full object-cover"
                />
              )}
              <span className="absolute bottom-1.5 left-2 rounded-full bg-black/45 px-2 py-0.5 text-[10px] text-white">
                {p.category}
              </span>
              <span className="absolute bottom-1.5 right-2 rounded-full bg-black/45 px-2 py-0.5 text-[10px] text-white">
                ⏱ {p.estLabel}
              </span>
            </div>
            <div className="px-2.5 pb-2.5 pt-2">
              <div className="text-[13px] font-semibold text-[var(--color-text-heading)]">
                {p.emoji} {p.title}
              </div>
              <div className="text-[11px] text-[var(--color-brand-secondary-light)]">
                {p.features}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
