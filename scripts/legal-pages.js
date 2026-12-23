// Builds /impressum/ and /privacy/ at build time. Operator details come only from
// environment variables, so they never enter this public repository.
//
// Production (Netlify CONTEXT=production): nothing is built unless LEGAL_PUBLISH=true
// (plus LEGAL_PRIVACY_PUBLISH=true for the privacy notice). Missing details fail the build.
// Netlify previews and branch deploys: placeholders; operator variables are never read.
// Anything else, such as a local build that could be deployed by hand: nothing.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FIELDS = {
  name: 'LEGAL_NAME',
  street: 'LEGAL_STREET',
  city: 'LEGAL_CITY',
  country: 'LEGAL_COUNTRY',
  email: 'LEGAL_EMAIL',
};

const PLACEHOLDER = {
  name: '[Operator name]',
  street: '[Street and number]',
  city: '[Postal code and city]',
  country: '[Country]',
  email: '[Monitored contact email]',
};

const PREVIEW_CONTEXTS = ['deploy-preview', 'branch-deploy', 'dev'];

export const FOOTER_MARKER = '<!-- legal-links -->';

const isOn = (value) => typeof value === 'string' && value.trim().toLowerCase() === 'true';

export function resolveLegal(env = process.env) {
  if (PREVIEW_CONTEXTS.includes(env.CONTEXT)) {
    return { impressum: true, privacy: true, live: false, operator: PLACEHOLDER };
  }
  if (env.CONTEXT !== 'production') {
    return { impressum: false, privacy: false, live: false, operator: null };
  }
  if (!isOn(env.LEGAL_PUBLISH)) {
    if (isOn(env.LEGAL_PRIVACY_PUBLISH)) throw new Error('LEGAL_PRIVACY_PUBLISH needs LEGAL_PUBLISH=true');
    return { impressum: false, privacy: false, live: false, operator: null };
  }
  const operator = {};
  const missing = [];
  for (const [field, variable] of Object.entries(FIELDS)) {
    operator[field] = env[variable]?.trim();
    if (!operator[field]) missing.push(variable);
  }
  // Names only: values must not reach the build log.
  if (missing.length) throw new Error(`LEGAL_PUBLISH=true but missing: ${missing.join(', ')}`);
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(operator.email)) throw new Error('LEGAL_EMAIL is not an email address');
  return { impressum: true, privacy: isOn(env.LEGAL_PRIVACY_PUBLISH), live: true, operator };
}

const escapeHtml = (value) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function footerLinks({ impressum, privacy }) {
  return `${impressum ? '<a href="/impressum/">Impressum</a>' : ''}${privacy ? '<a href="/privacy/">Website privacy</a>' : ''}`;
}

function page(path, title, lang, body, live) {
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | buraktomruk.com</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="https://buraktomruk.com/${path}/">
<style>
body{margin:0;padding:32px 20px;font:17px/1.6 system-ui,sans-serif;background:#fff;color:#1c1c22}
main{max-width:680px;margin:0 auto;overflow-wrap:anywhere}
h2{font-size:1.2rem;margin:28px 0 6px}
a{color:#5b3fe0}
.preview{border:1px solid currentColor;border-radius:8px;padding:10px 14px}
@media (prefers-color-scheme:dark){body{background:#141418;color:#ececf2}a{color:#ab9dff}}
</style>
</head>
<body>
<main>
<p><a href="/">← buraktomruk.com</a></p>
${live ? '' : '<p class="preview">Preview with placeholders. Not a published legal notice.</p>\n'}<h1>${title}</h1>
${body}
</main>
</body>
</html>
`;
}

export function renderImpressum({ operator, live }) {
  const o = Object.fromEntries(Object.entries(operator).map(([k, v]) => [k, escapeHtml(v)]));
  return page('impressum', 'Impressum', 'de', `<h2>Angaben gemäß § 5 DDG</h2>
<p>${o.name}<br>${o.street}<br>${o.city}<br>${o.country}</p>
<h2>Kontakt</h2>
<p>E-Mail: ${live ? `<a href="mailto:${o.email}">${o.email}</a>` : o.email}</p>`, live);
}

// States only what the code does. Sections follow the build's own configuration.
export function renderPrivacy({ operator, live }, env = process.env) {
  const o = Object.fromEntries(Object.entries(operator).map(([k, v]) => [k, escapeHtml(v)]));
  const chat = isOn(env.AI_CHAT_ENABLED)
    ? 'Your message is sent to a function on Netlify and forwarded to Google’s Gemini API to generate the answer. Only the message you just typed is sent, not the earlier conversation.'
    : 'The AI answers are switched off. A message you type is sent to a function on Netlify, which does not forward it to Google.';
  const sentry = env.VITE_SENTRY_DSN?.trim() || env.SENTRY_DSN?.trim()
    ? '<h2>Error reporting</h2>\n<p>When something fails, a technical error report is sent to Sentry.</p>\n'
    : '';
  return page('privacy', 'Website privacy notice', 'en', `<h2>Who is responsible</h2>
<p>${o.name}, ${o.street}, ${o.city}, ${o.country}<br>${o.email}</p>
<h2>Visiting the site</h2>
<p>The site is hosted on Netlify, which processes technical request data such as your IP address to deliver it.</p>
<h2>Stored in your browser</h2>
<p>The site’s own code sets no cookies. It keeps your theme, language and chat history in your browser’s storage until you clear the site’s data, and a chat message count for the current tab.</p>
<h2>AI chat</h2>
<p>${chat} The site’s own code does not store your message on the server or log it. Please do not enter personal or sensitive information. Requests are limited per IP address.</p>
<h2>GitHub activity section</h2>
<p>The server fetches this data. To limit abuse, your IP address is used for rate limiting in Upstash, with rate-limit analytics switched on.</p>
${sentry}<h2>Email and links</h2>
<p>If you email me, I use your address and message to reply. Linked sites have their own privacy policies; the ApplyTrackly extension has <a href="https://applytrackly-privacy.netlify.app/">its own</a>.</p>
<h2>Your rights</h2>
<p>Under the GDPR you can ask for access, correction, deletion, restriction or a copy of your data, and object to processing. You can also complain to a data protection authority.</p>`, live);
}

export function legalPagesPlugin(legal, env = process.env) {
  let outDir;
  return {
    name: 'legal-pages',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    closeBundle() {
      const write = (dir, html) => {
        mkdirSync(join(outDir, dir), { recursive: true });
        writeFileSync(join(outDir, dir, 'index.html'), html);
      };
      if (legal.impressum) write('impressum', renderImpressum(legal));
      if (legal.privacy) write('privacy', renderPrivacy(legal, env));
      const product = join(outDir, 'applytrackly', 'index.html');
      const html = readFileSync(product, 'utf8');
      if (!html.includes(FOOTER_MARKER)) throw new Error('Footer marker missing in applytrackly page');
      writeFileSync(product, html.replace(FOOTER_MARKER, footerLinks(legal)));
    },
  };
}
