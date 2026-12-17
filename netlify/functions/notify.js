// Sends you an email via Resend. Secrets live in Netlify environment variables, never in the browser.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reply = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

exports.handler = async (event) => {
  const { RESEND_API_KEY, NOTIFY_TO_EMAIL = "kona.shiv@icloud.com", NOTIFY_FROM_EMAIL = "onboarding@resend.dev",
          SITE_NAME, TIMEZONE = "Africa/Johannesburg", ALLOWED_ORIGIN } = process.env;

  // Open /api/notify in a browser to check the function is live and configured (reveals no secrets)
  if (event.httpMethod === "GET") return reply(200, { ok: true, function: "running", apiKeySet: Boolean(RESEND_API_KEY), sendingTo: NOTIFY_TO_EMAIL ? "set" : "missing" });
  if (event.httpMethod !== "POST") return reply(405, { ok: false, error: "Method not allowed" });

  // Optional: only accept requests coming from your own site
  const origin = event.headers.origin || event.headers.Origin;
  if (ALLOWED_ORIGIN && origin && origin !== ALLOWED_ORIGIN) return reply(403, { ok: false, error: "Forbidden" });

  let data;
  try { data = JSON.parse(event.body || "{}"); } catch { return reply(400, { ok: false, error: "Bad request" }); }

  const answer = String(data.answer || "").toUpperCase();
  if (!["YES", "NO"].includes(answer)) return reply(400, { ok: false, error: "Invalid answer" });
  if (data.website) return reply(200, { ok: true });           // honeypot: bots only
  if (!RESEND_API_KEY || !NOTIFY_TO_EMAIL) return reply(500, { ok: false, error: "Email service not configured" });

  const site = esc((SITE_NAME || data.siteTitle || "Love Letter Website").toString().slice(0, 80));
  const when = new Intl.DateTimeFormat("en-ZA", { dateStyle: "full", timeStyle: "long", timeZone: TIMEZONE }).format(new Date());
  const isYes = answer === "YES";
  const subject = isYes ? `She said YES! ❤️ (${SITE_NAME || data.siteTitle || "Love Letter"})` : `She clicked NO 🙈 (${SITE_NAME || data.siteTitle || "Love Letter"})`;
  const html = `<div style="font-family:Georgia,serif;max-width:480px;margin:auto;padding:24px;background:#fff8f1;border:1px solid #f9d3da;border-radius:14px;color:#4a2330">
    <h2 style="color:#7b1e3b;margin-top:0">${isYes ? "She said YES! ❤️" : "She clicked NO 🙈"}</h2>
    <p><b>Response:</b> ${answer}</p><p><b>Website:</b> ${site}</p><p><b>Date &amp; time:</b> ${esc(when)}</p>
    ${isYes ? "<p>Go and call her. 💕</p>" : "<p>Don't worry, the button was designed to be a little shy. She may still change her mind. 😉</p>"}</div>`;

  try {
    const headers = { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" };
    if (data.submissionId) headers["Idempotency-Key"] = String(data.submissionId).slice(0, 100); // no duplicate emails on retries
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers,
      body: JSON.stringify({ from: `Love Letter <${NOTIFY_FROM_EMAIL}>`, to: [NOTIFY_TO_EMAIL], subject, html })
    });
    if (!r.ok) { console.error("Resend error", r.status, await r.text()); return reply(502, { ok: false, error: "Email failed" }); }
    return reply(200, { ok: true });
  } catch (e) { console.error(e); return reply(502, { ok: false, error: "Email failed" }); }
};
