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

function getConfirmToken(html, response) {
  const cookie = response.headers.get("set-cookie") || "";
  const cookieMatch = cookie.match(/download_warning[^=]*=([^;]+)/);
  if (cookieMatch) return cookieMatch[1];

  const patterns = [
    /[?&]confirm=([0-9A-Za-z_-]+)/,
    /name=["']confirm["']\\s+value=["']([^"']+)/i,
    /confirm=\\\\u003d([0-9A-Za-z_-]+)/
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match) return match[1];
  }
  return null;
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

    const upstreamHeaders = new Headers();
    const range = request.headers.get("Range");
    if (range) upstreamHeaders.set("Range", range);

    const base = "https://drive.google.com/uc?export=download&id=" + encodeURIComponent(id);
    let upstream;
    try {
      upstream = await fetch(base, {
        method: request.method,
        headers: upstreamHeaders,
        redirect: "follow"
      });

      const type = (upstream.headers.get("Content-Type") || "").toLowerCase();
      if (type.includes("text/html")) {
        const html = await upstream.text();
        const token = getConfirmToken(html, upstream);
        if (!token) {
          return new Response("Google Drive returned an HTML confirmation or access page, not PDF bytes. Check sharing and whether Drive requires sign-in.", {
            status: 502,
            headers: { ...cors, "Content-Type": "text/plain; charset=utf-8" }
          });
        }

        const confirmUrl = "https://drive.google.com/uc?export=download&confirm=" +
          encodeURIComponent(token) + "&id=" + encodeURIComponent(id);
        upstream = await fetch(confirmUrl, {
          method: request.method,
          headers: upstreamHeaders,
          redirect: "follow"
        });
      }
    } catch (_) {
      return new Response("Google Drive fetch failed", { status: 502, headers: cors });
    }

    const finalType = (upstream.headers.get("Content-Type") || "").toLowerCase();
    if (!upstream.ok || finalType.includes("text/html") ||
        !(finalType.includes("pdf") || finalType.includes("octet-stream") || upstream.status === 206)) {
      return new Response("Google Drive did not return PDF bytes. It may be blocking direct downloads or requiring account access.", {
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
