const ALLOWED_ORIGINS = new Set([
  "https://sagar7869.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000"
]);

function makeCors(origin) {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://sagar7869.github.io",
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Range, Content-Type",
    "Access-Control-Expose-Headers": "Accept-Ranges, Content-Length, Content-Range, Content-Type, ETag",
    "Vary": "Origin"
  };
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const cors = makeCors(origin);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: cors });
    }

    const id = url.searchParams.get("id") || "";
    if (!/^[A-Za-z0-9_-]{10,200}$/.test(id)) {
      return new Response("Invalid Google Drive file ID", { status: 400, headers: cors });
    }

    const headersIn = new Headers();
    const range = request.headers.get("Range");
    if (range) headersIn.set("Range", range);

    let upstream;
    try {
      upstream = await fetch("https://drive.google.com/uc?export=download&id=" + encodeURIComponent(id), {
        method: request.method,
        headers: headersIn,
        redirect: "follow"
      });
    } catch (_) {
      return new Response("Google Drive fetch failed", { status: 502, headers: cors });
    }

    const type = (upstream.headers.get("Content-Type") || "").toLowerCase();
    if (!upstream.ok || (!type.includes("pdf") && upstream.status !== 206)) {
      return new Response("Google Drive did not return PDF data. Verify Anyone with the link – Viewer access.", {
        status: 502,
        headers: { ...cors, "Content-Type": "text/plain; charset=utf-8" }
      });
    }

    const out = new Headers(cors);
    for (const key of ["Content-Length", "Content-Range", "Accept-Ranges", "ETag", "Last-Modified"]) {
      const value = upstream.headers.get(key);
      if (value) out.set(key, value);
    }
    out.set("Content-Type", "application/pdf");
    out.set("Cache-Control", "public, max-age=300");
    out.set("X-Content-Type-Options", "nosniff");

    return new Response(request.method === "HEAD" ? null : upstream.body, {
      status: upstream.status,
      headers: out
    });
  }
};
