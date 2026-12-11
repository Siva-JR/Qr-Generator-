// Branded share page: /f/<fileId>/<fileName> -> TNQR landing page with a download button.
// No Google credentials are used here. The file is already public ("anyone with the link"),
// so this route only builds a page that links to Drive's public download URL.

const ID_PATTERN = /^[A-Za-z0-9_-]{10,100}$/;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function page(title, body, status = 200) {
  return { status, html: `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${escapeHtml(title)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;background:#f3f4f6;color:#111827;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
  .card{width:100%;max-width:420px;background:#fff;border-radius:20px;box-shadow:0 10px 30px rgba(0,0,0,.08);padding:32px;text-align:center}
  .brand{font-size:28px;font-weight:800;color:#2563eb;letter-spacing:.5px}
  .tag{margin:4px 0 24px;color:#6b7280;font-size:14px}
  .file{margin:0 0 24px;padding:14px;border-radius:12px;background:#f9fafb;border:1px solid #e5e7eb;word-break:break-word;font-weight:600}
  .btn{display:block;width:100%;padding:14px;border-radius:12px;background:#2563eb;color:#fff;text-decoration:none;font-weight:600}
  .btn:hover{background:#1d4ed8}
  .note{margin-top:16px;font-size:12px;color:#9ca3af}
</style></head><body><main class="card">
<div class="brand">TNQR</div><div class="tag">Secure file sharing</div>
${body}
</main></body></html>` };
}

export default function handler(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    return response.status(405).send("Method not allowed");
  }

  const id = String(request.query.id || "");
  let name = "";
  try { name = decodeURIComponent(String(request.query.name || "")); } catch { name = ""; }
  name = name.slice(0, 200);

  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.setHeader("Cache-Control", "public, max-age=300");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "no-referrer");

  if (!ID_PATTERN.test(id)) {
    const { status, html } = page("TNQR - Link not found", `<p class="file">This link is not valid.</p>`, 404);
    return response.status(status).send(html);
  }

  const downloadUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`;
  const label = name ? escapeHtml(name) : "Your file is ready";
  const { status, html } = page(
    name ? `TNQR - ${name}` : "TNQR - Your file",
    `<p class="file">${label}</p>
<a class="btn" href="${downloadUrl}" rel="noreferrer">Download file</a>
<p class="note">Shared with TNQR</p>`
  );
  return response.status(status).send(html);
}
