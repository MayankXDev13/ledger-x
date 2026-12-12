import { Hono } from "hono";
import { authBaseURL } from "../lib/better-auth";
import type { AppEnv } from "../types/hono";

const oauthUiApp = new Hono<AppEnv>();

const SCOPE_DESCRIPTIONS: Record<string, string> = {
  openid: "Verify your Ledger-X identity",
  profile: "Read your name and profile photo",
  email: "Read your email address",
  offline_access: "Keep access active with refresh tokens",
  "ledger:read":
    "Read your customers, transactions, statements, collection list, and analytics",
  "ledger:write": "Create, update, and delete customers and transactions",
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function pageShell(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — Ledger-X</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #faf7f2;
      --card: #ffffff;
      --fg: #1c1917;
      --muted: #57534e;
      --border: #e7e5e4;
      --accent: #b45309;
      --accent-hover: #92400e;
      --danger: #b91c1c;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #141210;
        --card: #1c1917;
        --fg: #fafaf9;
        --muted: #a8a29e;
        --border: #292524;
        --accent: #d97706;
        --accent-hover: #f59e0b;
        --danger: #f87171;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      background: var(--bg);
      color: var(--fg);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      line-height: 1.5;
    }
    main {
      width: 100%;
      max-width: 420px;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 28px;
      box-shadow: 0 8px 30px rgba(0, 0, 0, 0.06);
    }
    .brand {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--accent);
      margin: 0 0 8px;
    }
    h1 {
      font-size: 22px;
      margin: 0 0 8px;
      line-height: 1.25;
    }
    p {
      margin: 0 0 16px;
      color: var(--muted);
      font-size: 14px;
    }
    .client-box {
      padding: 12px 14px;
      border-radius: 10px;
      border: 1px solid var(--border);
      margin-bottom: 16px;
      font-size: 13px;
    }
    .client-box strong {
      display: block;
      color: var(--fg);
      word-break: break-all;
    }
    ul.scopes {
      list-style: none;
      padding: 0;
      margin: 0 0 20px;
      display: grid;
      gap: 8px;
    }
    ul.scopes li {
      font-size: 13px;
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid var(--border);
    }
    ul.scopes code {
      font-weight: 600;
      font-size: 12px;
      display: block;
      margin-bottom: 2px;
    }
    .actions {
      display: grid;
      gap: 10px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      padding: 11px 16px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      border: 1px solid transparent;
    }
    .btn-primary {
      background: var(--accent);
      color: #ffffff;
    }
    .btn-primary:hover { background: var(--accent-hover); }
    .btn-secondary {
      background: transparent;
      color: var(--fg);
      border-color: var(--border);
    }
    .btn:disabled { opacity: 0.6; cursor: not-allowed; }
    .error {
      display: none;
      margin-top: 12px;
      font-size: 13px;
      color: var(--danger);
    }
  </style>
</head>
<body>
  <main>${body}</main>
</body>
</html>`;
}

function htmlSecurityHeaders(): Record<string, string> {
  return {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy":
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'",
  };
}

/**
 * Same-origin OAuth 2.1 login page for MCP clients.
 * Redirects through `/api/auth/redirect/google` so the Better Auth session
 * cookie is set same-site on `server-v2`, then resumes `/api/auth/oauth2/authorize`.
 */
oauthUiApp.get("/login", (ctx) => {
  const url = new URL(ctx.req.url);
  // Google completes the requested login. Replaying a forced login or max_age=0
  // on the callback would send the user back here indefinitely.
  const prompts = (url.searchParams.get("prompt") ?? "")
    .split(/\s+/)
    .filter((part) => part && part !== "login" && part !== "create");
  if (prompts.length) url.searchParams.set("prompt", prompts.join(" "));
  else url.searchParams.delete("prompt");
  url.searchParams.delete("max_age");
  const rawQuery = url.searchParams.toString();
  const clientId = url.searchParams.get("client_id") ?? "MCP client";
  const baseURL = authBaseURL(ctx.env);
  const resumeURL = `${baseURL}/api/auth/oauth2/authorize${rawQuery ? `?${rawQuery}` : ""}`;
  const googleURL = `/api/auth/redirect/google?callbackURL=${encodeURIComponent(resumeURL)}`;

  const html = pageShell(
    "Sign in to authorize MCP client",
    `<p class="brand">Ledger-X MCP</p>
     <h1>Sign in to continue</h1>
     <p>An application is requesting access to your Ledger-X account via Model Context Protocol.</p>
     <div class="client-box">
       <span>Client ID</span>
       <strong>${escapeHtml(clientId)}</strong>
     </div>
     <div class="actions">
       <a class="btn btn-primary" href="${escapeHtml(googleURL)}">Continue with Google</a>
     </div>`,
  );

  return new Response(html, { status: 200, headers: htmlSecurityHeaders() });
});

/**
 * Same-origin OAuth 2.1 consent page for MCP clients.
 * Submits the user's decision directly to `/api/auth/oauth2/consent` with the
 * signed `oauth_query` and same-site session cookie.
 */
oauthUiApp.get("/consent", (ctx) => {
  const url = new URL(ctx.req.url);
  const clientId = url.searchParams.get("client_id") ?? "MCP client";
  const rawScope = url.searchParams.get("scope") ?? "";
  const scopes = rawScope
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const scopeItems =
    scopes.length > 0
      ? scopes
          .map((scope) => {
            const description =
              SCOPE_DESCRIPTIONS[scope] ?? "Access requested by this client";
            return `<li><code>${escapeHtml(scope)}</code><span>${escapeHtml(description)}</span></li>`;
          })
          .join("")
      : `<li><code>mcp</code><span>Access your Ledger-X MCP tools</span></li>`;

  const html = pageShell(
    "Authorize MCP access",
    `<p class="brand">Ledger-X MCP</p>
     <h1>Authorize access</h1>
     <p>Review the permissions requested by this MCP client before granting access to your ledger.</p>
     <div class="client-box">
       <span>Client ID</span>
       <strong>${escapeHtml(clientId)}</strong>
     </div>
     <ul class="scopes">${scopeItems}</ul>
     <div class="actions">
       <button id="allow" class="btn btn-primary" type="button">Allow access</button>
       <button id="deny" class="btn btn-secondary" type="button">Deny</button>
     </div>
     <p id="error" class="error" role="alert"></p>
     <script>
       (function () {
         var allowBtn = document.getElementById("allow");
         var denyBtn = document.getElementById("deny");
         var errorEl = document.getElementById("error");
         async function submit(accept) {
           allowBtn.disabled = true;
           denyBtn.disabled = true;
           errorEl.style.display = "none";
           try {
             var res = await fetch("/api/auth/oauth2/consent", {
               method: "POST",
               credentials: "include",
               headers: { "Content-Type": "application/json" },
               body: JSON.stringify({
                 accept: accept,
                 oauth_query: window.location.search.replace(/^\\?/, "")
               })
             });
             var data = await res.json().catch(function () { return {}; });
             if (!res.ok || !data.url) {
               throw new Error(data.error_description || data.message || data.error || "Authorization failed");
             }
             window.location.href = data.url;
           } catch (err) {
             errorEl.textContent = err && err.message ? err.message : "Authorization failed";
             errorEl.style.display = "block";
             allowBtn.disabled = false;
             denyBtn.disabled = false;
           }
         }
         allowBtn.addEventListener("click", function () { submit(true); });
         denyBtn.addEventListener("click", function () { submit(false); });
       })();
     </script>`,
  );

  return new Response(html, { status: 200, headers: htmlSecurityHeaders() });
});

export default oauthUiApp;
