# 💌 A Little Question, Just For You

A romantic one-page site with a serverless email notification. No secrets in the browser.

## Files
- `index.html`, `style.css`, `script.js`: the website
- `netlify/functions/notify.js`: serverless function that emails you (holds the secret key)
- `netlify.toml`: routes `/api/notify` to the function
- `.env.example`: the environment variables you need

## 1. Email setup (Resend, free, about 3 minutes)
1. Create a free account at https://resend.com using **kona.shiv@icloud.com** (Resend's free sender only delivers to the email you signed up with).
2. Go to **API Keys → Create API Key** and copy it (starts with `re_`).
3. That's it for the sender. Resend's default sender `onboarding@resend.dev` can deliver to your own account email. To use a different receiving address, verify a domain in Resend and set `NOTIFY_FROM_EMAIL` to an address on it.

## 2. Deploy on Netlify (free, public URL)
Netlify's drag-and-drop does **not** run functions, so use GitHub:
1. Create a GitHub account, make a **new private repository**, and upload all files in this folder (keep the folder structure exactly: `netlify/functions/notify.js` must be inside those two folders, not at the top level).
2. Go to https://app.netlify.com → **Add new site → Import an existing project** → pick the repo. Leave build command empty; publish directory `.`; deploy.
3. **Site configuration → Environment variables** → add:
   - `RESEND_API_KEY` = your key
   - `NOTIFY_TO_EMAIL` is optional: `netlify/functions/notify.js` already defaults to `kona.shiv@icloud.com`
   - optional: `SITE_NAME`, `TIMEZONE` (default Africa/Johannesburg), `ALLOWED_ORIGIN` (your final site URL, locks the function to your site)
4. **Deploys → Trigger deploy → Deploy site** so the variables take effect.
5. **Domain management → Options → Edit site name** to get a nice link like `https://for-you-amara.netlify.app`.

CLI alternative: `npm i -g netlify-cli && netlify login && netlify init && netlify deploy --prod`

## 3. Check the function is live
Open `https://YOUR-SITE.netlify.app/api/notify` in a browser. You should see `{"ok":true,"function":"running","apiKeySet":true,...}`. If you get a 404, `notify.js` is not inside `netlify/functions/`. If `apiKeySet` is false, add `RESEND_API_KEY` and redeploy.

## 4. Test before sharing
Open your URL, click **YES**, and check your inbox (and spam) for the email. Clear it for her with `localStorage.clear()` in the browser console, or just use a private window.

## Customising
- Text: edit `index.html`. Title shown in the email: `CONFIG.siteTitle` in `script.js` or `SITE_NAME` env var.
- Music: generated softly in the browser and starts only after her first tap or click. The ♪ button mutes it.
- GitHub Pages can't run the email function (static only), so use Netlify as above.

## How it behaves
- "NO" dodges 5 times, then stays still and can be clicked. It sends one email for NO, then YES can still be clicked and sends its own email.
- Each answer is sent once (client lock + Resend idempotency key). On failure she sees a friendly "Try again" message.
- Honeypot + optional origin check reduce spam. Secrets are only in Netlify environment variables.
