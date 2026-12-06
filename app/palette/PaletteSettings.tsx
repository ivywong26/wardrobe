"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MONTH_NAMES, toggleRule, type ActiveRegister, type Register, type Settings } from "@/lib/profile";

type Rule = { name: string; prefer: string[]; caution: string[]; automatic: boolean };

type Props = {
  settings: Settings;
  winterMonths: number[];
  active: ActiveRegister;
  monthName: string;
  insideLeg: number | null;
  rules: Rule[];
  baseRules: Record<string, boolean>;
};

export default function PaletteSettings({
  settings: saved,
  winterMonths: savedWinter,
  active,
  monthName,
  insideLeg,
  rules,
  baseRules,
}: Props) {
  const router = useRouter();
  // Shown straight away; reverted if the save fails.
  const [settings, setSettings] = useState(saved);
  const winterMonths = settings.winter_months ?? savedWinter;
  const ruleOn = (name: string) =>
    settings.enabled_rules?.includes(name) ? true : settings.disabled_rules?.includes(name) ? false : (baseRules[name] ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leg, setLeg] = useState(insideLeg == null ? "" : String(insideLeg));

  async function save(next: Settings) {
    const prev = settings;
    setSettings(next);
    setBusy(true);
    setError(null);
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setSettings(prev);
      return setError("Couldn't save. Try again.");
    }
    router.refresh();
  }

  function toggleMonth(m: number) {
    const next = winterMonths.includes(m) ? winterMonths.filter((x) => x !== m) : [...winterMonths, m];
    return save({ ...settings, winter_months: next.sort((a, b) => a - b) });
  }


  const override = settings.register_override ?? null;
  const setOverride = (r: Register | null) => save({ ...settings, register_override: r });

  return (
    <>
      <section className="card space-y-3" data-testid="register-settings">
        <div>
          <h2 className="font-semibold">Which palette now</h2>
          <p className="text-sm" data-testid="active-register">
            <strong>{active.register === "summer" ? "Summer" : "Winter"}</strong>
            <span className="text-muted">
              {active.reason === "override" ? " (set by hand)" : ` (from the month: ${monthName})`}
            </span>
          </p>
        </div>
        <div className="flex gap-2" role="group" aria-label="Choose palette">
          {([null, "summer", "winter"] as const).map((r) => (
            <button
              key={r ?? "auto"}
              type="button"
              disabled={busy}
              aria-pressed={override === r}
              onClick={() => setOverride(r)}
              className={`chip min-h-10 flex-1 justify-center ${override === r ? "chip-on" : ""}`}
            >
              {r ?? "By month"}
            </button>
          ))}
        </div>
        <div className="space-y-1">
          <p className="text-xs text-muted">Winter months (tap to change). The rest are summer.</p>
          <div className="grid grid-cols-6 gap-1.5">
            {MONTH_NAMES.map((name, i) => {
              const m = i + 1;
              const winter = winterMonths.includes(m);
              return (
                <button
                  key={name}
                  type="button"
                  disabled={busy}
                  aria-pressed={winter}
                  aria-label={`${name}: ${winter ? "winter" : "summer"}`}
                  onClick={() => toggleMonth(m)}
                  className={`min-h-10 rounded-lg border text-xs ${winter ? "border-ink bg-ink text-paper" : "border-line bg-white"}`}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="card space-y-3" data-testid="fit-rules">
        <h2 className="font-semibold">Fit rules</h2>
        <ul className="space-y-3">
          {rules.map((r) => (
            <li key={r.name} className="space-y-1">
              <label className="flex min-h-10 items-center justify-between gap-3">
                <span className="font-medium">{r.name}</span>
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={ruleOn(r.name)}
                  disabled={busy}
                  onChange={(e) => save(toggleRule(settings, r.name, e.target.checked, baseRules[r.name] ?? true))}
                  aria-label={`${r.name} rule`}
                />
              </label>
              <p className={`text-xs ${ruleOn(r.name) ? "" : "text-muted line-through"}`}>
                Favour {r.prefer.join(", ")}. Careful with {r.caution.join(", ")}.
              </p>
              {!r.automatic && <p className="text-xs text-muted">No tags to check this yet; used for outfits later.</p>}
            </li>
          ))}
        </ul>
        <label className="block space-y-1">
          <span className="text-sm">Your inside leg (cm), for trouser lengths</span>
          <div className="flex gap-2">
            <input
              className="input"
              type="number"
              inputMode="decimal"
              step="0.5"
              min="40"
              max="110"
              value={leg}
              onChange={(e) => setLeg(e.target.value)}
              aria-label="Your inside leg (cm)"
            />
            <button
              type="button"
              className="btn-secondary py-2"
              disabled={busy}
              onClick={() => {
                const n = leg === "" ? null : Number(leg);
                if (n != null && (Number.isNaN(n) || n < 40 || n > 110)) return setError("Inside leg should be 40–110 cm.");
                return save({ ...settings, inside_leg_cm: n });
              }}
            >
              Save
            </button>
          </div>
        </label>
        {error && <p className="text-sm text-red-700">{error}</p>}
      </section>
    </>
  );
}
