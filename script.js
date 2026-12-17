/* ============ CONFIG ============ */
const CONFIG = {
  siteTitle: "A Little Question, Just For You", // shown in the notification email
  endpoint: "/api/notify",                      // serverless function (see netlify.toml)
  maxDodges: 5                                   // "No" runs away this many times, then stays put
};
/* ================================== */

const $ = (id) => document.getElementById(id);
const yes = $("yes"), no = $("no"), nudge = $("nudge"), toast = $("toast");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- floating hearts ---------- */
if (!reduceMotion) {
  const layer = $("hearts"), glyphs = ["❤", "♥", "💗", "💕"];
  const spawn = () => {
    const h = document.createElement("span");
    h.className = "fh"; h.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
    h.style.left = Math.random() * 100 + "%";
    h.style.fontSize = 12 + Math.random() * 22 + "px";
    h.style.setProperty("--sx", (Math.random() * 80 - 40) + "px");
    h.style.setProperty("--r", (Math.random() * 60 - 30) + "deg");
    h.style.animationDuration = 9 + Math.random() * 9 + "s";
    layer.appendChild(h); setTimeout(() => h.remove(), 19000);
  };
  for (let i = 0; i < 8; i++) setTimeout(spawn, i * 400);
  setInterval(() => { if (!document.hidden) spawn(); }, 900);
}

/* ---------- heart cursor (desktop only) ---------- */
if (matchMedia("(hover:hover) and (pointer:fine)").matches && !reduceMotion) {
  let last = 0;
  addEventListener("pointermove", (e) => {
    const now = performance.now(); if (now - last < 70) return; last = now;
    const h = document.createElement("span");
    h.className = "cursor-heart"; h.textContent = "❤";
    h.style.left = e.clientX + 6 + "px"; h.style.top = e.clientY + 6 + "px";
    h.style.color = Math.random() > .5 ? "#e57f90" : "#7b1e3b";
    document.body.appendChild(h); setTimeout(() => h.remove(), 900);
  });
}

/* ---------- soft music (generated in-browser, starts after first interaction) ---------- */
const music = (() => {
  let ctx, master, timer, on = false, started = false, step = 0;
  const btn = $("music");
  const chords = [[261.63,329.63,392,493.88],[220,261.63,329.63,392],[174.61,220,261.63,329.63],[196,246.94,293.66,392]];
  const note = (f, t, dur, vol) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .06);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .1);
  };
  const tick = () => {
    const t = ctx.currentTime + .05, c = chords[Math.floor(step / 8) % 4], n = step % 8;
    const f = c[[0,1,2,3,2,1,3,2][n]] * (n % 4 === 3 ? 2 : 1);
    note(f, t, 2.2, .09);
    if (n === 0) { note(c[0] / 2, t, 4.5, .11); }
    step++;
  };
  const sync = () => { btn.classList.toggle("off", !on); btn.setAttribute("aria-pressed", on); btn.setAttribute("aria-label", on ? "Mute music" : "Turn music on"); };
  const play = async () => {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = .6;
        const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1800;
        const d = ctx.createDelay(); d.delayTime.value = .38; const fb = ctx.createGain(); fb.gain.value = .38;
        master.connect(lp); lp.connect(ctx.destination); lp.connect(d); d.connect(fb); fb.connect(d); d.connect(ctx.destination);
      }
      await ctx.resume(); on = true; started = true; clearInterval(timer); tick(); timer = setInterval(tick, 700);
    } catch (e) { on = false; }
    sync();
  };
  const stop = () => { on = false; clearInterval(timer); if (ctx) ctx.suspend(); sync(); };
  btn.addEventListener("click", (e) => { e.stopPropagation(); on ? stop() : play(); started = true; });
  // first interaction anywhere starts the music (unless she already used the toggle)
  const first = () => { if (!started) play(); removeEventListener("pointerdown", first); removeEventListener("keydown", first); };
  addEventListener("pointerdown", first, { passive: true }); addEventListener("keydown", first);
  sync();
})();

/* ---------- the playful NO button ---------- */
const nudges = [
  "Are you sure? 🥺 Give us a chance!",
  "Hmm… that button seems shy 🙈",
  "Pretty please? 🥹",
  "I promise I'll make you smile 💕",
  "Okay, okay, you can catch it now 😄"
];
let dodges = 0, noClicks = 0;

function dodge() {
  if (dodges >= CONFIG.maxDodges || reduceMotion) return;
  dodges++;
  no.classList.add("dodging");
  const pad = 12, w = no.offsetWidth, h = no.offsetHeight;
  const maxX = innerWidth - w - pad, maxY = innerHeight - h - pad - 40;
  no.style.left = Math.max(pad, Math.random() * maxX) + "px";
  no.style.top = Math.max(pad + 50, Math.random() * maxY) + "px";
  nudge.textContent = nudges[Math.min(dodges, nudges.length - 1)];
}
no.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") dodge(); });
no.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" && dodges < CONFIG.maxDodges) { e.preventDefault(); dodge(); } });

no.addEventListener("click", () => {
  if (dodges < CONFIG.maxDodges && !reduceMotion) return; // still playing; she has to catch it
  noClicks++;
  nudge.textContent = nudges[0];
  yes.style.setProperty("--ys", Math.min(1 + noClicks * .08, 1.4));
  send("NO");
});

/* ---------- sending the answer ---------- */
const sent = new Set(JSON.parse(localStorage.getItem("sentAnswers") || "[]"));
let busy = false;

function showToast(msg, retry) {
  toast.textContent = msg; toast.hidden = false;
  if (retry) { const b = document.createElement("button"); b.textContent = "Try again"; b.onclick = retry; toast.appendChild(b); }
  clearTimeout(showToast.t); if (!retry) showToast.t = setTimeout(() => (toast.hidden = true), 5000);
}

async function send(answer) {
  if (busy || sent.has(answer)) return;           // blocks double-clicks and repeat emails
  busy = true;
  const submissionId = (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()) + Math.random();
  try {
    const res = await fetch(CONFIG.endpoint, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answer, submissionId, siteTitle: CONFIG.siteTitle, website: "" })
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    sent.add(answer); localStorage.setItem("sentAnswers", JSON.stringify([...sent]));
    showToast(answer === "YES" ? "Your answer has been delivered 💌" : "Your answer has been delivered 💌 (the offer still stands 😉)");
  } catch (err) {
    console.error(err);
    showToast("Your answer didn't reach him this time. Please try once more.", () => { toast.hidden = true; send(answer); });
  } finally { busy = false; }
}

/* ---------- YES celebration ---------- */
let celebrated = false;
yes.addEventListener("click", () => {
  yes.disabled = true; no.disabled = true;
  send("YES");
  if (celebrated) return; celebrated = true;
  const s = $("success"); s.hidden = false; s.setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => s.classList.add("show"));
  if (reduceMotion) return;
  const colors = ["#f48aa0", "#d9456b", "#b02a50", "#f9b8c4"];
  const drop = () => {
    const p = document.createElement("i"); p.className = "petal";
    p.style.left = Math.random() * 100 + "vw";
    p.style.setProperty("--w", 10 + Math.random() * 14 + "px");
    p.style.setProperty("--sx", Math.random() * 160 - 80 + "px");
    p.style.setProperty("--r", Math.random() * 720 - 360 + "deg");
    p.style.setProperty("--t", 5 + Math.random() * 5 + "s");
    p.style.background = `radial-gradient(circle at 30% 30%, ${colors[Math.floor(Math.random() * 4)]}, #b02a50 75%)`;
    document.body.appendChild(p); setTimeout(() => p.remove(), 10500);
  };
  for (let i = 0; i < 60; i++) setTimeout(drop, i * 60);
  setInterval(drop, 220);
});
