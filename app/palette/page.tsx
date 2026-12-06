import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { activeRegister, MONTH_NAMES, REGISTERS } from "@/lib/profile";
import { BASE_PROFILE, loadProfile } from "@/lib/profile-data";
import { getUser } from "@/lib/supabase/server";
import PaletteSettings from "./PaletteSettings";

export default function PalettePage() {
  return (
    <main className="space-y-4">
      <header className="flex items-center gap-3">
        <Link href="/" className="text-sm text-muted">
          ← Wardrobe
        </Link>
        <h1 className="text-xl font-semibold">Palette and fit</h1>
      </header>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <PaletteLoader />
      </Suspense>
    </main>
  );
}

async function PaletteLoader() {
  await connection(); // the active register depends on today's date
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const [{ profile, settings, palettes }, { data: checks }] = await Promise.all([
    loadProfile(supabase),
    supabase.from("items").select("palette_check").neq("status", "discarded").not("palette_check", "is", null),
  ]);
  const active = activeRegister(profile, settings, new Date());
  const checked = (checks ?? []) as { palette_check: string }[];
  const agreed = checked.filter((c) => c.palette_check === "agree").length;

  return (
    <>
      <section className="card space-y-1" data-testid="gut-tally">
        <h2 className="font-semibold">Gut check</h2>
        {checked.length === 0 ? (
          <p className="text-sm text-muted">
            Open an item and say whether its scores match your gut. Phase 2 is done when 8 of 10 do.
          </p>
        ) : (
          <p className="text-sm">
            Scores matched your gut on <strong>{agreed} of {checked.length}</strong> items checked
            {checked.length >= 10 && (agreed / checked.length >= 0.8 ? ": target met." : ": below the 8 in 10 target.")}
            {checked.length < 10 && `. Check ${10 - checked.length} more to reach 10.`}
          </p>
        )}
      </section>

      <PaletteSettings
        settings={settings}
        winterMonths={profile.registers.winter.active_months}
        active={active}
        monthName={MONTH_NAMES[active.month - 1]}
        insideLeg={profile.inside_leg_cm}
        rules={profile.fit_rules.map((r) => ({
          name: r.name,
          prefer: r.prefer,
          caution: r.caution,
          automatic: r.checks.length > 0,
        }))}
        baseRules={Object.fromEntries(BASE_PROFILE.fit_rules.map((r) => [r.name, r.enabled]))}
      />

      {REGISTERS.map((reg) => {
        const info = profile.registers[reg];
        const groups = [...new Set(palettes[reg].map((s) => s.group))];
        return (
          <section key={reg} className="card space-y-3" data-testid={`palette-${reg}`}>
            <div>
              <h2 className="font-semibold">
                {reg === "summer" ? "Summer" : "Winter"}: {info.title}
                {active.register === reg && <span className="ml-2 text-xs font-normal text-accent">active now</span>}
              </h2>
              <p className="text-xs text-muted">{info.character}</p>
            </div>
            {groups.map((g) => (
              <div key={g} className="space-y-1">
                <p className="text-xs uppercase tracking-wide text-muted">{g.replace("-", " & ")}</p>
                <div className="grid grid-cols-6 gap-1.5">
                  {palettes[reg]
                    .filter((s) => s.group === g)
                    .map((s) => (
                      <div key={s.name} className="space-y-0.5 text-center">
                        <div className="aspect-square rounded-lg border border-line" style={{ background: s.hex }} />
                        <p className="text-[9px] leading-tight">{s.name}</p>
                      </div>
                    ))}
                </div>
              </div>
            ))}
            <dl className="space-y-1 text-xs">
              <div>
                <dt className="inline text-muted">Metals: </dt>
                <dd className="inline">{info.metals.join(", ")}</dd>
              </div>
              {info.also_welcome.length > 0 && (
                <div>
                  <dt className="inline text-muted">Also welcome: </dt>
                  <dd className="inline">{info.also_welcome.map((w) => w.name).join(", ")}</dd>
                </div>
              )}
              <div>
                <dt className="inline text-muted">Avoid: </dt>
                <dd className="inline">
                  {info.avoid.map((a) => `${a.colour}${a.near_face_only ? " (near the face)" : ""}`).join(", ")}
                </dd>
              </div>
            </dl>
          </section>
        );
      })}

      <p className="px-1 text-xs text-muted">
        Palettes come from <code>data/palettes.csv</code> and rules from <code>data/profile.json</code>. Switches on
        this page are saved to your account and override those defaults.
      </p>
    </>
  );
}
