import Link from "next/link";
import type { FitNote, PaletteFit, RegisterFit } from "@/lib/palette-fit";
import type { PaletteCheck } from "@/lib/item-schema";
import type { Register } from "@/lib/profile";
import { FitBadge } from "./FitBadge";
import GutCheck from "./GutCheck";

type Props = {
  itemId: string;
  fit: PaletteFit;
  notes: FitNote[];
  active: Register;
  check: PaletteCheck | null;
};

export default function PaletteFitCard({ itemId, fit, notes, active, check }: Props) {
  return (
    <section className="card space-y-4" data-testid="palette-fit">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Palette fit</h2>
        {fit.yearRound && (
          <span className="rounded-full border border-ink px-2.5 py-0.5 text-xs font-medium" data-testid="year-round">
            Year-round
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <RegisterBox r={fit.summer} active={active === "summer"} />
        <RegisterBox r={fit.winter} active={active === "winter"} />
      </div>

      {notes.length > 0 && (
        <ul className="space-y-1.5 text-sm" data-testid="fit-notes">
          {notes.map((n, i) => (
            <li key={i} className="flex gap-2">
              <span aria-hidden className={n.kind === "prefer" ? "text-[#4b5230]" : n.kind === "caution" ? "text-accent" : "text-muted"}>
                {n.kind === "prefer" ? "✓" : n.kind === "caution" ? "⚠" : "ℹ"}
              </span>
              <span>
                {n.note}
                <span className="text-xs text-muted"> · {n.rule}</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      <GutCheck itemId={itemId} initial={check} />
      <p className="text-xs text-muted">
        Scores come from your palettes and rules. <Link href="/palette" className="underline">See the palettes</Link>.
      </p>
    </section>
  );
}

function RegisterBox({ r, active }: { r: RegisterFit; active: boolean }) {
  const title = r.register === "summer" ? "Summer" : "Winter";
  return (
    <div
      className={`space-y-2 rounded-xl border bg-white p-2.5 ${active ? "border-ink" : "border-line"}`}
      data-testid={`fit-${r.register}`}
    >
      <div className="flex items-baseline justify-between text-xs uppercase tracking-wide text-muted">
        <span>
          {title}
          {active && <span className="normal-case text-ink"> · now</span>}
        </span>
        {r.score != null && <span className="normal-case tracking-normal">{r.score}/100</span>}
      </div>
      <FitBadge band={r.band} />
      {r.colours.length > 0 && (
        <ul className="space-y-1">
          {r.colours
            .filter((c) => c.weight > 0)
            .map((c) => (
              <li key={c.hex} className="flex items-center gap-1 text-xs">
                <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-line" style={{ background: c.hex }} />
                <span className="text-muted">≈</span>
                <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-line" style={{ background: c.nearest.hex }} />
                <span className={`truncate ${c.avoid ? "text-accent" : ""}`}>{c.avoid ? `${c.avoid}` : c.nearest.name}</span>
              </li>
            ))}
        </ul>
      )}
      {r.notes.length > 0 && (
        <ul className="space-y-0.5 text-[11px] leading-snug text-muted">
          {r.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
