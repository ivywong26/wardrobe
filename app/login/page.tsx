"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";

// Email + password (single user, created in the Supabase dashboard). Works inside
// the iPhone home-screen app, unlike emailed links, and needs no email templates.
export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) return setMsg(error.message === "Invalid login credentials" ? "Wrong email or password." : error.message);
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-sm space-y-6 pt-16">
      <h1 className="text-center text-3xl font-semibold tracking-tight">Ivy&apos;s wardrobe</h1>
      <form onSubmit={signIn} className="card space-y-3">
        <label className="block text-sm">
          Email
          <input
            className="input mt-1"
            type="email"
            name="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block text-sm">
          Password
          <input
            className="input mt-1"
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      {msg && <p className="text-center text-sm text-red-700">{msg}</p>}
    </main>
  );
}
