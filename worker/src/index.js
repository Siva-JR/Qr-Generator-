// TNQR on Cloudflare: serves the web app (static assets) and handles upload -> KV,
// the branded landing page (/f/...) and downloads (/d/...). Free plan: 25 MB per file.
const MAX_BYTES = 25 * 1024 * 1024; // KV value limit is 25 MiB
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json", ...extra } });
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type,x-upload-key", "access-control-allow-methods": "POST,OPTIONS" };

function safeEqual(a, b) {
  const enc = new TextEncoder(), x = enc.encode(a), y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

function newId() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function landing(id, name) {
  const dl = `/d/${id}/${encodeURIComponent(name)}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>TNQR - ${esc(name)}</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;background:#f3f4f6;font-family:system-ui,sans-serif;color:#111827}
.card{width:100%;max-width:420px;background:#fff;border-radius:20px;box-shadow:0 10px 30px rgba(0,0,0,.08);padding:32px;text-align:center}
.brand{font-size:28px;font-weight:800;color:#2563eb}.tag{margin:4px 0 24px;color:#6b7280;font-size:14px}
.file{margin:0 0 24px;padding:14px;border-radius:12px;background:#f9fafb;border:1px solid #e5e7eb;word-break:break-word;font-weight:600}
.btn{display:block;padding:14px;border-radius:12px;background:#2563eb;color:#fff;text-decoration:none;font-weight:600}</style></head>
<body><main class="card"><div class="brand">TNQR</div><div class="tag">Secure file sharing</div>
<p class="file">${esc(name)}</p><a class="btn" href="${dl}">Download file</a></main></body></html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    // POST /upload?name=<file name>   header X-Upload-Key, raw file body
    if (url.pathname === "/upload" && request.method === "POST") {
      if (!env.UPLOAD_KEY || !safeEqual(request.headers.get("x-upload-key") || "", env.UPLOAD_KEY))
        return json({ message: "Unauthorized" }, 401, cors);
      const name = (url.searchParams.get("name") || "file").slice(0, 200);
      const len = Number(request.headers.get("content-length") || 0);
      if (len > MAX_BYTES) return json({ message: "File too large (max 25 MB on the free plan)" }, 413, cors);
      const body = await request.arrayBuffer();
      if (body.byteLength === 0) return json({ message: "A file is required" }, 400, cors);
      if (body.byteLength > MAX_BYTES) return json({ message: "File too large (max 25 MB on the free plan)" }, 413, cors);
      const id = newId();
      const type = request.headers.get("content-type") || "application/octet-stream";
      await env.TNQR_FILES.put(id, body, { metadata: { name, type, size: body.byteLength } });
      const origin = url.origin;
      return json({ fileName: name, fileId: id, size: body.byteLength, fileUrl: `${origin}/f/${id}/${encodeURIComponent(name)}` }, 201, cors);
    }

    // GET /f/<id>/<name>  -> landing page
    if (parts[0] === "f" && parts[1] && request.method === "GET") {
      const { metadata } = await env.TNQR_FILES.getWithMetadata(parts[1], "stream");
      if (!metadata) return new Response("Not found", { status: 404 });
      return new Response(landing(parts[1], metadata.name), { headers: { "content-type": "text/html; charset=utf-8", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" } });
    }

    // GET /d/<id>/<name>  -> file download
    if (parts[0] === "d" && parts[1] && request.method === "GET") {
      const { value, metadata } = await env.TNQR_FILES.getWithMetadata(parts[1], "arrayBuffer");
      if (!value) return new Response("Not found", { status: 404 });
      const safe = encodeURIComponent(metadata.name);
      return new Response(value, { headers: {
        "content-type": metadata.type, "content-length": String(metadata.size),
        "content-disposition": `attachment; filename*=UTF-8''${safe}`, "x-content-type-options": "nosniff" } });
    }

    // Everything else: the React app (static assets, SPA fallback).
    return env.ASSETS.fetch(request);
  },
};
