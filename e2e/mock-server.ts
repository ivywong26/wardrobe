// Minimal stand-ins for the Supabase and Anthropic HTTP APIs, so the e2e test
// can drive the real app without network access or real accounts.
// Supabase: http://127.0.0.1:54321   Anthropic: http://127.0.0.1:54322
import http, { type IncomingMessage, type ServerResponse } from "node:http";

export const PASSWORD = "correct horse";
export const USER = { id: "11111111-1111-4111-8111-111111111111", email: "me@example.com" };
const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

export const items = new Map<string, Record<string, unknown>>();
export const profile: { settings: Record<string, unknown> | null } = { settings: null };
export const objects = new Set<string>();
export const calls: { tag: number; lastTagBody: unknown } = { tag: 0, lastTagBody: null };

function body(req: IncomingMessage): Promise<Buffer> {
  return new Promise((res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => res(Buffer.concat(chunks)));
  });
}
const json = (res: ServerResponse, status: number, data: unknown) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(data));
};

function supabase(req: IncomingMessage, res: ServerResponse) {
  // The browser client calls Supabase directly, so answer CORS like the real thing.
  res.setHeader("access-control-allow-origin", req.headers.origin ?? "*");
  res.setHeader("access-control-allow-headers", "*");
  res.setHeader("access-control-allow-methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return Promise.resolve();
  }
  const url = new URL(req.url ?? "/", "http://x");
  const p = url.pathname;
  return body(req).then((raw) => {
    if (p === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
      const { email, password } = JSON.parse(raw.toString());
      if (email !== USER.email || password !== PASSWORD) {
        return json(res, 400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      }
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
      const access_token = [b64({ alg: "HS256", typ: "JWT" }), b64({ sub: USER.id, email, aud: "authenticated", role: "authenticated", exp }), "sig"].join(".");
      return json(res, 200, {
        access_token,
        refresh_token: "r",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: exp,
        user: { ...USER, aud: "authenticated", role: "authenticated" },
      });
    }
    if (p === "/auth/v1/user") return json(res, 200, { ...USER, aud: "authenticated", role: "authenticated" });

    if (p === "/storage/v1/object/sign/photos" && req.method === "POST") {
      const { paths } = JSON.parse(raw.toString());
      return json(
        res,
        200,
        paths.map((path: string) => ({ path, signedURL: `/object/sign/photos/${path}?token=t`, error: null })),
      );
    }
    if (p.startsWith("/storage/v1/object/sign/photos/")) {
      res.writeHead(200, { "content-type": "image/png" });
      return res.end(PNG_1PX);
    }
    if (p.startsWith("/storage/v1/object/photos/") && req.method === "GET") {
      res.writeHead(200, { "content-type": "image/png" });
      return res.end(PNG_1PX);
    }
    if (p.startsWith("/storage/v1/object/photos/") && req.method === "POST") {
      const key = p.replace("/storage/v1/object/photos/", "");
      objects.add(key);
      return json(res, 200, { Key: `photos/${key}`, Id: key });
    }
    if (p === "/storage/v1/object/photos" && req.method === "DELETE") {
      const { prefixes } = JSON.parse(raw.toString());
      prefixes.forEach((k: string) => objects.delete(k));
      return json(res, 200, prefixes.map((name: string) => ({ name })));
    }

    if (p === "/rest/v1/items") {
      const single = (req.headers.accept ?? "").includes("vnd.pgrst.object");
      const idEq = url.searchParams.get("id")?.replace("eq.", "");
      if (req.method === "POST") {
        const row = JSON.parse(raw.toString());
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        items.set(id, { ...row, id, created_at: now, updated_at: now });
        return json(res, 201, single ? { id } : [{ id }]);
      }
      if (req.method === "GET") {
        let rows = [...items.values()].reverse();
        if (idEq) rows = rows.filter((r) => r.id === idEq);
        if (url.searchParams.get("palette_check") === "not.is.null") rows = rows.filter((r) => r.palette_check != null);
        rows = rows.filter((r) => r.status !== "discarded" || idEq);
        if (single) return rows[0] ? json(res, 200, rows[0]) : json(res, 406, { message: "not found" });
        return json(res, 200, rows);
      }
      if (req.method === "PATCH" && idEq && items.has(idEq)) {
        items.set(idEq, { ...items.get(idEq), ...JSON.parse(raw.toString()) });
        if ((req.headers.prefer ?? "").includes("return=representation")) return json(res, 200, [{ id: idEq }]);
        return json(res, 204, null);
      }
      if (req.method === "DELETE" && idEq) {
        items.delete(idEq);
        return json(res, 204, null);
      }
    }
    if (p === "/rest/v1/profile") {
      const single = (req.headers.accept ?? "").includes("vnd.pgrst.object");
      if (req.method === "GET") {
        const rows = profile.settings ? [{ user_id: USER.id, settings: profile.settings }] : [];
        if (single) return rows[0] ? json(res, 200, rows[0]) : json(res, 406, { code: "PGRST116", message: "0 rows" });
        return json(res, 200, rows);
      }
      if (req.method === "POST") {
        const row = JSON.parse(raw.toString());
        profile.settings = (Array.isArray(row) ? row[0] : row).settings;
        return json(res, 201, null);
      }
    }
    json(res, 404, { message: `mock: no route ${req.method} ${p}` });
  });
}

function anthropic(req: IncomingMessage, res: ServerResponse) {
  return body(req).then((raw) => {
    if (!req.url?.startsWith("/v1/messages")) return json(res, 404, {});
    calls.tag++;
    calls.lastTagBody = JSON.parse(raw.toString());
    const tags = {
      type: "clothing",
      category: "knitwear",
      subcategory: "cardigan",
      colours: ["#C59C6E"],
      colour_names: ["camel"],
      pattern: "solid",
      formality: 2,
      warmth: 4,
      rain_ok: false,
      fabric: "wool",
      brand: null,
      neckline: "v-neck",
      shoulder: "set-in",
      rise: null,
      length: "hip",
      heel_height_cm: null,
      walkability: null,
      metal: "none",
    };
    json(res, 200, {
      id: "msg_mock",
      type: "message",
      role: "assistant",
      model: "claude-opus-5-5",
      content: [{ type: "text", text: JSON.stringify(tags) }],
      stop_reason: "end_turn",
      stop_sequence: null,
      usage: { input_tokens: 10, output_tokens: 10 },
    });
  });
}

export function start() {
  const a = http.createServer(supabase).listen(54321, "127.0.0.1");
  const b = http.createServer(anthropic).listen(54322, "127.0.0.1");
  return () => {
    a.close();
    b.close();
  };
}

