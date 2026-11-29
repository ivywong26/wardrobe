"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";

// Email one-time code, typed into the app. Codes (rather than only magic links)
// matter for the home-screen app on iPhone: a link opens in Safari, which has
// separate cookies from the installed app, so you'd end up signed in in the wrong place.
export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/auth/confirm` },
    });
    setBusy(false);
    if (error) setMsg(error.message);
    else setSent(true);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) return setMsg(error.message);
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-sm space-y-6 pt-16">
      <h1 className="text-center text-3xl font-semibold tracking-tight">Wardrobe</h1>
      {!sent ? (
        <form onSubmit={send} className="card space-y-3">
          <label className="block text-sm">
            Email
            <input
              className="input mt-1"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? "Sending…" : "Email me a sign-in code"}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="card space-y-3">
          <p className="text-sm">Enter the code from the email sent to {email}.</p>
          <input
            className="input text-center text-2xl tracking-[0.4em]"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6,10}"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? "Checking…" : "Sign in"}
          </button>
          <button type="button" className="w-full text-sm text-muted" onClick={() => setSent(false)}>
            Use a different email
          </button>
        </form>
      )}
      {msg && <p className="text-center text-sm text-red-700">{msg}</p>}
    </main>
  );
}
