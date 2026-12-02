const http = require("node:http");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { URL } = require("node:url");

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const getStoreFile = () => process.env.STORE_FILE || path.join(ROOT, "data", "store.json");
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "";
const REPORT_SECRET = process.env.REPORT_DEDUPE_SECRET || crypto.randomBytes(32).toString("hex");
const PAYMENT_WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET || "";
const getPremiumPageUrl = () => process.env.PREMIUM_PAGE_URL || "";
const getDonationUrl = () => process.env.DONATION_URL || "";
const getPublicBaseUrl = () => (process.env.PUBLIC_BASE_URL || "").replace(/\/+$/, "");
const getPremiumPriceLabel = () => process.env.PREMIUM_PRICE_LABEL || "2 USD al mes";
const getPremiumContactEmail = () => process.env.PREMIUM_CONTACT_EMAIL || "";
const getLegalContactEmail = () => process.env.LEGAL_CONTACT_EMAIL || getPremiumContactEmail();
const getLegalOperatorName = () => process.env.LEGAL_OPERATOR_NAME || "El operador de pinta conmigo";
const getLegalOperatorAddress = () => process.env.LEGAL_OPERATOR_ADDRESS || "la dirección que se indique en el medio de contacto";
const getLegalJurisdiction = () => process.env.LEGAL_JURISDICTION || "los tribunales competentes conforme a la legislación aplicable";
const getLegalCountry = () => process.env.LEGAL_COUNTRY || "los Estados Unidos Mexicanos";
const getPremiumPaymentUrl = () => process.env.PREMIUM_PAYMENT_URL || "";
const EMAIL_WEBHOOK_URL = process.env.EMAIL_WEBHOOK_URL || "";
const EMAIL_WEBHOOK_SECRET = process.env.EMAIL_WEBHOOK_SECRET || "";

function emptyStore() {
  return { listings: [], reports: [], subscriptions: [], drafts: [], notifications: [] };
}

let data = emptyStore();

async function loadStore() {
  const firestore = firestoreConfig();
  if (firestore) {
    await loadFirestoreStore(firestore);
    return;
  }
  const STORE_FILE = getStoreFile();
  await fsp.mkdir(path.dirname(STORE_FILE), { recursive: true });
  let parsed = {};
  try {
    parsed = JSON.parse(await fsp.readFile(STORE_FILE, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const base = emptyStore();
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    for (const key of Object.keys(base)) {
      if (Array.isArray(parsed[key])) base[key] = parsed[key];
    }
  }
  data = base;
}

let writeQueue = Promise.resolve();

const FIRESTORE_COLLECTIONS = ["listings", "reports", "subscriptions", "drafts", "notifications"];
let firestoreSnapshot = null;
let firestoreToken = null;

function firestoreConfig() {
  const projectId = process.env.FIRESTORE_PROJECT_ID || "";
  const encoded = process.env.GOOGLE_SERVICE_ACCOUNT_JSON_BASE64 || "";
  const raw = encoded
    ? Buffer.from(encoded, "base64").toString("utf8")
    : process.env.GOOGLE_SERVICE_ACCOUNT_JSON || "";
  if (!projectId || !raw) return null;
  try {
    const credentials = JSON.parse(raw);
    if (!credentials.client_email || !credentials.private_key) return null;
    return {
      projectId,
      databaseId: process.env.FIRESTORE_DATABASE_ID || "default",
      credentials
    };
  } catch {
    return null;
  }
}

function base64Url(value) {
  return Buffer.from(value).toString("base64")
    .replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

async function getFirestoreToken(config) {
  if (firestoreToken && firestoreToken.expiresAt > Date.now() + 60000) return firestoreToken.value;
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64Url(JSON.stringify({
    iss: config.credentials.client_email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: issuedAt,
    exp: issuedAt + 3600
  }));
  const signature = crypto.createSign("RSA-SHA256")
    .update(`${header}.${claims}`)
    .sign(config.credentials.private_key)
    .toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claims}.${signature}`
    }).toString(),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(`Firestore auth falló con ${response.status}`);
  const payload = await response.json();
  firestoreToken = { value: payload.access_token, expiresAt: Date.now() + (payload.expires_in || 3600) * 1000 };
  return firestoreToken.value;
}

function firestoreBase(config) {
  return `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/${config.databaseId}`;
}

function firestoreDocPath(config, collection, id) {
  return `projects/${config.projectId}/databases/${config.databaseId}/documents/${collection}/${id}`;
}

async function firestoreFetch(config, url, options = {}) {
  const token = await getFirestoreToken(config);
  return fetch(url, {
    ...options,
    headers: { ...(options.headers || {}), authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10000)
  });
}

async function loadFirestoreStore(config) {
  const base = emptyStore();
  const snapshot = new Map();
  for (const collection of FIRESTORE_COLLECTIONS) {
    const records = [];
    const saved = new Map();
    let pageToken = "";
    do {
      const url = new URL(`${firestoreBase(config)}/documents/${collection}`);
      url.searchParams.set("pageSize", "300");
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      const response = await firestoreFetch(config, url.toString());
      if (!response.ok) throw new Error(`Firestore lectura ${collection} falló con ${response.status}`);
      const payload = await response.json();
      for (const document of payload.documents || []) {
        const raw = document.fields && document.fields.json && document.fields.json.stringValue;
        if (!raw) continue;
        let record;
        try { record = JSON.parse(raw); } catch { continue; }
        if (!record || typeof record.id !== "string") continue;
        records.push(record);
        saved.set(record.id, JSON.stringify(record));
      }
      pageToken = payload.nextPageToken || "";
    } while (pageToken);
    base[collection] = records;
    snapshot.set(collection, saved);
  }
  data = base;
  firestoreSnapshot = snapshot;
}

async function saveFirestore(config) {
  const previous = firestoreSnapshot || new Map();
  const next = new Map();
  const writes = [];
  for (const collection of FIRESTORE_COLLECTIONS) {
    const before = previous.get(collection) || new Map();
    const current = new Map();
    for (const record of data[collection]) {
      if (!record || typeof record.id !== "string") continue;
      const json = JSON.stringify(record);
      current.set(record.id, json);
      if (before.get(record.id) !== json) {
        writes.push({
          update: {
            name: firestoreDocPath(config, collection, record.id),
            fields: { json: { stringValue: json } }
          }
        });
      }
    }
    for (const id of before.keys()) {
      if (!current.has(id)) writes.push({ delete: firestoreDocPath(config, collection, id) });
    }
    next.set(collection, current);
  }
  for (let index = 0; index < writes.length; index += 400) {
    const chunk = writes.slice(index, index + 400);
    const response = await firestoreFetch(config, `${firestoreBase(config)}/documents:commit`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ writes: chunk })
    });
    if (!response.ok) {
      firestoreSnapshot = null;
      throw new Error(`Firestore escritura falló con ${response.status}`);
    }
  }
  firestoreSnapshot = next;
}

async function saveStore() {
  const firestore = firestoreConfig();
  if (firestore) {
    writeQueue = writeQueue.catch(() => {}).then(() => saveFirestore(firestore));
    return writeQueue;
  }
  const STORE_FILE = getStoreFile();
  await fsp.mkdir(path.dirname(STORE_FILE), { recursive: true });
  const tempFile = `${STORE_FILE}.tmp`;
  writeQueue = writeQueue.catch(() => {}).then(async () => {
    await fsp.writeFile(tempFile, JSON.stringify(data, null, 2), "utf8");
    await fsp.rename(tempFile, STORE_FILE);
  });
  return writeQueue;
}

function now() { return Date.now(); }
function uid(prefix) {
  return `${prefix}_${crypto.randomBytes(12).toString("hex")}`;
}

function paypalConfig() {
  return {
    clientId: process.env.PAYPAL_CLIENT_ID || "",
    clientSecret: process.env.PAYPAL_CLIENT_SECRET || "",
    webhookId: process.env.PAYPAL_WEBHOOK_ID || "",
    planId: process.env.PAYPAL_PLAN_ID || "",
    mode: (process.env.PAYPAL_MODE || "sandbox").toLowerCase() === "live" ? "live" : "sandbox"
  };
}

function paypalBaseUrl(mode) {
  return mode === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
}

async function getPaypalAccessToken(config) {
  const auth = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");
  const response = await fetch(`${paypalBaseUrl(config.mode)}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      authorization: `Basic ${auth}`,
      "content-type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) return "";
  const body = await response.json();
  return typeof body.access_token === "string" ? body.access_token : "";
}

async function getPaypalSubscription(subscriptionId, config) {
  const token = await getPaypalAccessToken(config);
  if (!token) return null;
  const response = await fetch(
    `${paypalBaseUrl(config.mode)}/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`,
    { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000) }
  );
  if (!response.ok) return null;
  return response.json();
}

async function createPaypalSubscription(draftToken, config) {
  const token = await getPaypalAccessToken(config);
  if (!token) return null;
  const base = getPublicBaseUrl();
  const response = await fetch(`${paypalBaseUrl(config.mode)}/v1/billing/subscriptions`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      prefer: "return=representation"
    },
    body: JSON.stringify({
      plan_id: config.planId,
      custom_id: draftToken,
      application_context: {
        brand_name: "pinta conmigo",
        locale: "es-MX",
        shipping_preference: "NO_SHIPPING",
        user_action: "SUBSCRIBE_NOW",
        return_url: `${base}/api/premium/return`,
        cancel_url: `${base}/?pago=cancelado`
      }
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) return null;
  const body = await response.json();
  const approve = Array.isArray(body.links)
    ? body.links.find(link => link.rel === "approve")
    : null;
  if (!body.id || !approve) return null;
  return { id: body.id, approveUrl: approve.href, status: body.status };
}

async function verifyPaypalWebhook(request, event, config) {
  const token = await getPaypalAccessToken(config);
  if (!token) return false;
  const response = await fetch(`${paypalBaseUrl(config.mode)}/v1/notifications/verify-webhook-signature`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      auth_algo: request.headers["paypal-auth-algo"],
      cert_url: request.headers["paypal-cert-url"],
      transmission_id: request.headers["paypal-transmission-id"],
      transmission_sig: request.headers["paypal-transmission-sig"],
      transmission_time: request.headers["paypal-transmission-time"],
      webhook_id: config.webhookId,
      webhook_event: event
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) return false;
  const body = await response.json();
  return body.verification_status === "SUCCESS";
}

function paypalEventToInternal(event) {
  const resource = event.resource || {};
  const subscriptionId = cleanText(resource.id, 100);
  if (event.event_type === "BILLING.SUBSCRIPTION.ACTIVATED") {
    return {
      type: "subscription.active",
      subscriptionId,
      listingId: cleanText(resource.custom_id, 100),
      endsAt: resource.billing_info?.next_billing_time || new Date(now() + 30 * 86400000).toISOString()
    };
  }
  if ([
    "BILLING.SUBSCRIPTION.CANCELLED",
    "BILLING.SUBSCRIPTION.SUSPENDED",
    "BILLING.SUBSCRIPTION.EXPIRED"
  ].includes(event.event_type)) {
    return {
      type: "subscription.ended",
      subscriptionId,
      endsAt: new Date().toISOString()
    };
  }
  return null;
}

function buildListingFromDraft(draft, subscriptionId) {
  const expiryEnd = draft.expiresAt ? new Date(draft.expiresAt) : null;
  return {
    id: uid("listing"),
    ...draft.payload,
    status: "active",
    premium: true,
    subscriptionId,
    createdAt: new Date().toISOString(),
    freeExpiresAt: expiryEnd && !Number.isNaN(expiryEnd.getTime())
      ? expiryEnd.toISOString()
      : new Date(now() + 7 * 86400000).toISOString()
  };
}

async function activateDraft(draft, subscriptionId, endsAt) {
  data.drafts = data.drafts.filter(d => d.token !== draft.token);
  let listing = data.listings.find(l => l.subscriptionId === subscriptionId);
  if (!listing) {
    listing = buildListingFromDraft(draft, subscriptionId);
    data.listings.unshift(listing);
  } else {
    listing.premium = true;
  }
  const subscription = {
    id: subscriptionId,
    status: "active",
    listingId: listing.id,
    endsAt: endsAt || new Date(now() + 30 * 86400000).toISOString()
  };
  const index = data.subscriptions.findIndex(s => s.id === subscriptionId);
  if (index >= 0) data.subscriptions[index] = subscription;
  else data.subscriptions.push(subscription);
  await saveStore();
  return listing;
}

async function applyPaymentEvent(event) {
  if (event.type === "subscription.active") {
    const subscriptionId = cleanText(event.subscriptionId, 100);
    const customId = cleanText(event.listingId, 100);
    const draft = data.drafts.find(d => d.token === customId);
    if (draft) {
      await activateDraft(draft, subscriptionId, event.endsAt);
      return true;
    }
    const subscription = {
      id: subscriptionId,
      status: "active",
      listingId: customId,
      endsAt: event.endsAt
    };
    const existing = data.subscriptions.findIndex(s => s.id === subscription.id);
    if (existing >= 0) data.subscriptions[existing] = subscription;
    else data.subscriptions.push(subscription);
    const listing = data.listings.find(l => l.id === subscription.listingId);
    if (listing) {
      listing.premium = true;
      listing.subscriptionId = subscription.id;
    }
    await saveStore();
    return true;
  }
  if (event.type === "subscription.ended") {
    const subscription = data.subscriptions.find(s => s.id === cleanText(event.subscriptionId, 100));
    if (!subscription) return false;
    subscription.status = "ended";
    subscription.endsAt = event.endsAt || new Date().toISOString();
    const listing = data.listings.find(l => l.subscriptionId === subscription.id);
    if (listing) {
      listing.premium = false;
      listing.premiumEndedAt = subscription.endsAt;
    }
    await saveStore();
    return true;
  }
  return false;
}

function pruneDrafts(current = now()) {
  const before = data.drafts.length;
  data.drafts = data.drafts.filter(d => {
    const created = new Date(d.createdAt).getTime();
    return Number.isFinite(created) && current - created < 24 * 3600000;
  });
  return data.drafts.length !== before;
}

function isSubscriptionActive(subscription, current = now()) {
  if (!subscription || subscription.status !== "active") return false;
  if (!subscription.endsAt) return false;
  return new Date(subscription.endsAt).getTime() > current;
}

function isPremiumActive(listing, current = now()) {
  if (!listing || listing.premium !== true) return false;
  if (listing.premiumUntil) return new Date(listing.premiumUntil).getTime() > current;
  const subscription = data.subscriptions.find(s => s.id === listing.subscriptionId);
  return isSubscriptionActive(subscription, current);
}

function expireListings(current = now()) {
  let changed = false;
  for (const listing of data.listings) {
    if (listing.status !== "active") continue;
    if (isPremiumActive(listing, current)) continue;
    if (listing.premium) {
      const subscription = data.subscriptions.find(s => s.id === listing.subscriptionId);
      listing.premium = false;
      listing.premiumEndedAt = listing.premiumUntil || subscription?.endsAt || new Date(current).toISOString();
      listing.premiumUntil = null;
      changed = true;
    }
    if (listing.premiumEndedAt) {
      if (current >= new Date(listing.premiumEndedAt).getTime() + 7 * 86400000) {
        listing.status = "expired";
        changed = true;
      }
      continue;
    }
    if (listing.freeExpiresAt && current >= new Date(listing.freeExpiresAt).getTime()) {
      listing.status = "expired";
      changed = true;
    }
  }
  return changed;
}

async function expireAndSave() {
  const pruned = pruneDrafts();
  if (expireListings() || pruned) await saveStore();
  return data.listings.filter(l => l.status === "active");
}

function publicListing(listing) {
  const {
    email, whatsapp, deleteKeyHash, deleteKeySalt, paymentReference,
    subscriptionId, ...safe
  } = listing;
  return safe;
}

function detailListing(listing) {
  const safe = publicListing(listing);
  if (listing.whatsappConsent === true && typeof listing.whatsapp === "string") {
    safe.whatsapp = listing.whatsapp;
  }
  return safe;
}

function json(response, status, body) {
  const encoded = JSON.stringify(body);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  response.end(encoded);
}

async function readJson(request) {
  const buffer = await readRaw(request, 100000);
  if (!buffer.length) return {};
  return JSON.parse(buffer.toString("utf8"));
}

async function readRaw(request, max = 200000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > max) {
      const error = new Error("Payload demasiado grande");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function requireJsonContentType(request, response) {
  const type = String(request.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  if (type === "application/json") return true;
  json(response, 415, { error: "Envía los datos como JSON." });
  return false;
}

function sendFile(response, filePath) {
  const relative = path.relative(PUBLIC_DIR, filePath);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    response.writeHead(404); response.end("Not found"); return;
  }
  fs.readFile(filePath, (error, content) => {
    if (error) { response.writeHead(404); response.end("Not found"); return; }
    const ext = path.extname(filePath).toLowerCase();
    const types = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "application/javascript; charset=utf-8",
      ".svg": "image/svg+xml",
      ".webp": "image/webp",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg"
    };
    response.writeHead(200, {
      "content-type": types[ext] || "application/octet-stream",
      "cache-control": ext === ".html" || ext === ".js" || ext === ".css" ? "no-cache" : "public, max-age=3600",
      "x-content-type-options": "nosniff"
    });
    response.end(content);
  });
}

function basicAdminAuth(request) {
  if (!ADMIN_PASSWORD) return false;
  const header = request.headers.authorization || "";
  if (!header.startsWith("Basic ")) return false;
  try {
    const [user, pass] = Buffer.from(header.slice(6), "base64").toString("utf8").split(":");
    const candidate = crypto.createHash("sha256").update(pass || "").digest();
    const expected = crypto.createHash("sha256").update(ADMIN_PASSWORD).digest();
    return user === "admin" && crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

function sameOriginRequest(request) {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.host;
  } catch {
    return false;
  }
}

function requireAdmin(request, response) {
  if (!ADMIN_PASSWORD) {
    json(response, 503, {
      error: "Administración no configurada",
      missing: ["ADMIN_PASSWORD"]
    });
    return false;
  }
  if (!basicAdminAuth(request)) {
    if (isRateLimited(request, "admin-auth", ADMIN_AUTH_MAX())) {
      json(response, 429, { error: "Demasiados intentos. Inténtalo más tarde." });
      return false;
    }
    response.setHeader("WWW-Authenticate", 'Basic realm="Administración"');
    json(response, 401, { error: "Acceso denegado" });
    return false;
  }
  if (request.headers["x-admin-request"] !== "1" || !sameOriginRequest(request)) {
    json(response, 403, { error: "Solicitud no permitida." });
    return false;
  }
  return true;
}

function cleanText(value, max) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "";
}

function normalizeSearch(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function listingSearchText(listing) {
  return normalizeSearch([
    listing.title,
    listing.description,
    listing.alias,
    listing.category,
    listing.type === "busco" ? "busco trabajo" : "ofrezco trabajo"
  ].join(" "));
}

const DELETE_KEY_PATTERN = /^[A-Za-z0-9]{6,10}$/;
const PAYMENT_REFERENCE_PATTERN = /^PC-[A-HJ-NP-Z2-9]{5}$/;

function hashDeleteKey(key) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(key, salt, 32).toString("hex");
  return { hash, salt };
}

function verifyDeleteKey(key, listing) {
  if (typeof listing.deleteKeyHash !== "string" || typeof listing.deleteKeySalt !== "string") return false;
  try {
    const expected = Buffer.from(listing.deleteKeyHash, "hex");
    const candidate = crypto.scryptSync(key, listing.deleteKeySalt, expected.length);
    return expected.length === candidate.length && crypto.timingSafeEqual(expected, candidate);
  } catch {
    return false;
  }
}

function htmlEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]
  ));
}

function truncateText(value, max) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

async function sendListingPage(request, response, listing) {
  const rawHost = String(request.headers.host || "");
  const host = /^[A-Za-z0-9.\-:\[\]]{1,120}$/.test(rawHost) ? rawHost : "localhost";
  const base = getPublicBaseUrl() || `http://${host}`;
  const canonical = `${base}/anuncio/${encodeURIComponent(listing.id)}`;
  const pageTitle = `${listing.title} — pinta conmigo`;
  const description = truncateText(listing.description, 160);
  let html = await fsp.readFile(path.join(PUBLIC_DIR, "index.html"), "utf8");
  html = html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${htmlEscape(pageTitle)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${htmlEscape(description)}">`)
    .replace("</head>", () => `  <link rel="canonical" href="${htmlEscape(canonical)}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="pinta conmigo">
  <meta property="og:title" content="${htmlEscape(listing.title)}">
  <meta property="og:description" content="${htmlEscape(description)}">
  <meta property="og:url" content="${htmlEscape(canonical)}">
  <meta property="og:image" content="${htmlEscape(`${base}/senor-pintando.jpg`)}">
  <meta name="twitter:card" content="summary">
</head>`);
  response.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-cache",
    "x-content-type-options": "nosniff"
  });
  response.end(html);
}

function sendListingNotFound(response) {
  const html = `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Anuncio no disponible — pinta conmigo</title><link rel="stylesheet" href="/styles.css?v=20261130"></head>
<body>
  <header class="topbar"><a class="brand" href="/"><img class="brand-thumb" src="/senor-pintando.jpg" alt="" width="112" height="112"> pinta conmigo</a></header>
  <main>
    <section class="hero"><div><h1>Anuncio no disponible.</h1><p class="page-lead">Puede que haya vencido o que se haya retirado.</p></div></section>
    <p><a class="button" href="/">Volver al directorio</a></p>
  </main>
</body>
</html>`;
  response.writeHead(404, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-cache",
    "x-content-type-options": "nosniff"
  });
  response.end(html);
}

function legalContactMarkup() {
  const email = getLegalContactEmail().trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const safe = htmlEscape(email);
    return `<a href="mailto:${safe}">${safe}</a>`;
  }
  return "la dirección de contacto publicada en el sitio";
}

async function sendLegalPage(response) {
  const replacements = [
    ["{{LEGAL_OPERATOR}}", htmlEscape(getLegalOperatorName())],
    ["{{LEGAL_ADDRESS}}", htmlEscape(getLegalOperatorAddress())],
    ["{{LEGAL_JURISDICTION}}", htmlEscape(getLegalJurisdiction())],
    ["{{LEGAL_COUNTRY}}", htmlEscape(getLegalCountry())],
    ["{{LEGAL_CONTACT}}", legalContactMarkup()]
  ];
  let html = await fsp.readFile(path.join(PUBLIC_DIR, "privacy.html"), "utf8");
  for (const [token, value] of replacements) html = html.split(token).join(value);
  response.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-cache",
    "x-content-type-options": "nosniff"
  });
  response.end(html);
}

function parseExpiryEnd(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const end = new Date(year, month - 1, day, 23, 59, 59, 999);
  if (end.getFullYear() !== year || end.getMonth() !== month - 1 || end.getDate() !== day) return null;
  return end;
}

async function sendReportNotification(notification) {
  if (!ADMIN_EMAIL || !EMAIL_WEBHOOK_URL) return false;
  const payload = JSON.stringify({
    to: ADMIN_EMAIL,
    subject: "Publicación marcada para revisión",
    listingId: notification.listingId,
    validReportCount: notification.validReportCount
  });
  const headers = {"content-type":"application/json"};
  if (EMAIL_WEBHOOK_SECRET) {
    headers["x-webhook-signature"] = crypto.createHmac("sha256", EMAIL_WEBHOOK_SECRET)
      .update(payload).digest("hex");
  }
  try {
    const response = await fetch(EMAIL_WEBHOOK_URL, { method:"POST", headers, body:payload,
      signal: AbortSignal.timeout(8000) });
    return response.ok;
  } catch {
    return false;
  }
}

function validateListing(body) {
  const deleteKey = cleanText(body.deleteKey, 20);
  const listing = {
    alias: cleanText(body.alias, 60),
    title: cleanText(body.title, 100),
    description: cleanText(body.description, 600),
    category: cleanText(body.category, 40),
    type: cleanText(body.type, 30),
    email: cleanText(body.email, 254).toLowerCase(),
    whatsapp: cleanText(body.whatsapp, 30),
    avatar: cleanText(body.avatar, 40),
    whatsappConsent: body.whatsappConsent === true,
    premiumRequested: body.premiumRequested === true,
    premiumPaid: body.premiumPaid === true,
    paymentReference: cleanText(body.paymentReference, 12).toUpperCase(),
    expiresAt: cleanText(body.expiresAt, 10),
    honeypot: cleanText(body.website, 100)
  };
  const errors = {};
  if (!listing.alias) errors.alias = "Escribe un nombre o alias.";
  if (!listing.title) errors.title = "Escribe un título.";
  if (!listing.description) errors.description = "Escribe una descripción.";
  if (!listing.category) errors.category = "Selecciona una categoría.";
  if (!["busco", "ofrezco"].includes(listing.type)) errors.type = "Selecciona el tipo de publicación.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(listing.email)) errors.email = "Escribe un correo válido.";
  if (!/^[+\d][\d\s()-]{7,24}$/.test(listing.whatsapp)) errors.whatsapp = "Escribe un número de WhatsApp válido.";
  if (!listing.whatsappConsent) errors.whatsappConsent = "Autoriza mostrar el botón de WhatsApp.";
  if (!/^avatar-(?:[1-9]|1[0-4])$/.test(listing.avatar)) {
    errors.avatar = "Selecciona un avatar.";
  } else if (Number(listing.avatar.replace("avatar-", "")) > 8
    && !(listing.premiumRequested && listing.premiumPaid)) {
    errors.avatar = "Ese avatar es exclusivo de Premium.";
  }
  if (listing.type === "ofrezco") {
    const end = parseExpiryEnd(listing.expiresAt);
    if (!end) errors.expiresAt = "Elige la fecha en que se eliminará.";
    else if (end.getTime() <= now()) errors.expiresAt = "La fecha debe ser posterior a hoy.";
    else if (end.getTime() > now() + 30 * 86400000) errors.expiresAt = "La fecha no puede superar un mes.";
  }
  if (listing.honeypot) errors.spam = "No se pudo enviar la publicación.";
  const premiumChosen = listing.type === "busco" && listing.premiumRequested && listing.premiumPaid;
  if (premiumChosen) {
    if (!PAYMENT_REFERENCE_PATTERN.test(listing.paymentReference)) {
      errors.paymentReference = "Falta la referencia de pago Premium.";
    } else if (data.listings.some(l => l.paymentReference === listing.paymentReference)) {
      errors.paymentReference = "Esa referencia ya está en uso. Vuelve a intentarlo.";
    }
  }
  let deleteKeyHash = null;
  let deleteKeySalt = null;
  if (deleteKey) {
    if (!DELETE_KEY_PATTERN.test(deleteKey)) {
      errors.deleteKey = "La clave debe tener entre 6 y 10 letras o números, sin espacios.";
    } else {
      ({ hash: deleteKeyHash, salt: deleteKeySalt } = hashDeleteKey(deleteKey));
    }
  }
  return { listing: { ...listing, deleteKeyHash, deleteKeySalt }, errors };
}

const submissions = new Map();
const RATE_LIMIT_WINDOW = 600000;
const RATE_LIMIT_MAX = () => Number(process.env.RATE_LIMIT_MAX) || 12;
const DELETE_RATE_LIMIT_MAX = () => Number(process.env.DELETE_RATE_LIMIT_MAX) || 10;
const REPORT_RATE_LIMIT_MAX = () => Number(process.env.REPORT_RATE_LIMIT_MAX) || 12;
const ADMIN_AUTH_MAX = () => Number(process.env.ADMIN_AUTH_MAX) || 20;
const PREMIUM_RETURN_MAX = () => Number(process.env.PREMIUM_RETURN_MAX) || 30;
function rateLimitExceeded(key, max) {
  const window = Math.floor(now() / RATE_LIMIT_WINDOW);
  const bucket = `${key}:${window}`;
  const count = (submissions.get(bucket) || 0) + 1;
  submissions.set(bucket, count);
  for (const oldKey of submissions.keys()) {
    const oldWindow = Number(oldKey.slice(oldKey.lastIndexOf(":") + 1));
    if (oldWindow !== window) submissions.delete(oldKey);
  }
  return count > max;
}
function clientIp(request) {
  if (process.env.TRUST_PROXY === "1") {
    const forwarded = request.headers["x-forwarded-for"];
    const raw = Array.isArray(forwarded) ? forwarded.join(",") : String(forwarded || "");
    const parts = raw.split(",").map(part => part.trim()).filter(Boolean);
    const last = parts[parts.length - 1];
    if (last && /^[0-9a-fA-F:.]{3,45}$/.test(last)) return last;
  }
  return request.socket.remoteAddress || "unknown";
}
function isRateLimited(request, scope = "general", max = RATE_LIMIT_MAX()) {
  const ip = clientIp(request);
  return rateLimitExceeded(`${scope}:${ip}`, max);
}

async function handleApi(request, response, url) {
  if (request.method === "GET" && url.pathname === "/api/listings") {
    await expireAndSave();
    const type = url.searchParams.get("type");
    const category = url.searchParams.get("category");
    const q = normalizeSearch(url.searchParams.get("q")).slice(0, 80);
    const active = data.listings.filter(l => l.status === "active");
    const filtered = active.filter(l => (!type || l.type === type) &&
      (!category || l.category === category) &&
      (!q || listingSearchText(l).includes(q)));
    const premium = filtered.filter(l => isPremiumActive(l));
    const regular = filtered.filter(l => !premium.includes(l));
    json(response, 200, { listings: [...premium, ...regular].map(publicListing),
      categories: [...new Set(active.map(l => l.category).filter(Boolean))],
      premiumConfigured: Boolean(getPremiumPageUrl()),
      premiumAvailable: Boolean(paypalConfig().planId && paypalConfig().clientId && getPublicBaseUrl()),
      premiumPrice: getPremiumPriceLabel(),
      premiumContact: getPremiumContactEmail(),
      premiumPaymentUrl: getPremiumPaymentUrl(),
      donationUrl: getDonationUrl() });
    return true;
  }

  if (request.method === "GET" && url.pathname.startsWith("/api/listings/")) {
    await expireAndSave();
    const id = url.pathname.split("/").pop();
    const listing = data.listings.find(l => l.id === id && l.status === "active");
    if (!listing) { json(response, 404, { error: "Publicación no encontrada." }); return true; }
    const premium = isPremiumActive(listing);
    json(response, 200, { listing: detailListing({ ...listing, premium }) });
    return true;
  }

  if (request.method === "POST" && url.pathname === "/api/listings") {
    if (!requireJsonContentType(request, response)) return true;
    try {
      const body = await readJson(request);
      if (isRateLimited(request)) { json(response, 429, { error: "Demasiados envíos. Inténtalo más tarde." }); return true; }
      const { listing, errors } = validateListing(body);
      if (Object.keys(errors).length) { json(response, 422, { error: "Revisa los campos.", errors }); return true; }
      const createdAt = new Date().toISOString();
      const expiryEnd = listing.type === "ofrezco" ? parseExpiryEnd(listing.expiresAt) : null;
      const record = {
        id: uid("listing"),
        ...listing,
        status: "active",
        premium: false,
        premiumRequested: listing.type === "busco" && listing.premiumRequested && listing.premiumPaid,
        premiumRequestedAt: listing.type === "busco" && listing.premiumRequested && listing.premiumPaid
          ? createdAt
          : null,
        subscriptionId: null,
        createdAt,
        freeExpiresAt: expiryEnd
          ? expiryEnd.toISOString()
          : new Date(now() + 7 * 86400000).toISOString()
      };
      delete record.honeypot;
      delete record.expiresAt;
      delete record.premiumPaid;
      if (!record.premiumRequested) delete record.paymentReference;
      if (!record.deleteKeyHash) { delete record.deleteKeyHash; delete record.deleteKeySalt; }
      data.listings.unshift(record);
      await saveStore();
      json(response, 201, { listing: publicListing(record),
        message: (record.premiumRequested
          ? "Publicación creada. Confirmaremos tu pago y la destacaremos como Premium."
          : listing.type === "ofrezco"
            ? "Publicación creada. Se eliminará automáticamente en la fecha elegida."
            : "Publicación creada. Será visible durante 7 días.")
          + (record.premiumRequested ? ` Tu referencia de pago es ${record.paymentReference}.` : "")
          + (record.deleteKeyHash ? " Guarda tu correo y clave para borrarlo cuando quieras." : "") });
    } catch (error) {
      json(response, error.statusCode || 400, {
        error: error instanceof SyntaxError ? "JSON inválido."
          : error.statusCode === 413 ? "El envío es demasiado grande."
          : "No se pudo publicar."
      });
    }
    return true;
  }

  if (request.method === "POST" && url.pathname === "/api/listings/remove") {
    if (!requireJsonContentType(request, response)) return true;
    try {
      const body = await readJson(request);
      const email = cleanText(body.email, 254).toLowerCase();
      const key = cleanText(body.key, 20);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !DELETE_KEY_PATTERN.test(key)) {
        json(response, 422, { error: "Escribe el correo y la clave con los que publicaste." }); return true;
      }
      if (isRateLimited(request, "delete", DELETE_RATE_LIMIT_MAX()) ||
        rateLimitExceeded(`delete-email:${email}`, DELETE_RATE_LIMIT_MAX())) {
        json(response, 429, { error: "Demasiados intentos. Inténtalo más tarde." }); return true;
      }
      const candidates = data.listings.filter(l => l.email === email);
      const matches = candidates.filter(l => verifyDeleteKey(key, l));
      if (!candidates.length || candidates.every(l => !l.deleteKeyHash)) {
        crypto.scryptSync(key, "pinta-conmigo-senuelo", 32);
      }
      if (!matches.length) {
        json(response, 403, { error: "El correo y la clave no coinciden con ningún anuncio." }); return true;
      }
      if (body.confirm !== true) {
        json(response, 200, {
          count: matches.length,
          subscriptionActive: matches.some(l => l.premium && l.subscriptionId),
          listings: matches.map(l => ({
            id: l.id,
            title: l.title,
            status: l.status,
            createdAt: l.createdAt
          }))
        });
        return true;
      }
      const ids = new Set(matches.map(l => l.id));
      data.listings = data.listings.filter(l => !ids.has(l.id));
      data.reports = data.reports.filter(r => !ids.has(r.listingId));
      data.notifications = data.notifications.filter(n => !ids.has(n.listingId));
      await saveStore();
      json(response, 200, {
        removed: ids.size,
        message: ids.size === 1 ? "Anuncio eliminado." : `${ids.size} anuncios eliminados.`
      });
    } catch (error) {
      json(response, error.statusCode || 400, {
        error: error instanceof SyntaxError ? "JSON inválido."
          : error.statusCode === 413 ? "El envío es demasiado grande."
          : "No se pudo eliminar el anuncio."
      });
    }
    return true;
  }

  if (request.method === "POST" && url.pathname.startsWith("/api/listings/") && url.pathname.endsWith("/reports")) {
    if (!requireJsonContentType(request, response)) return true;
    try {
      const id = url.pathname.split("/")[3];
      const listing = data.listings.find(l => l.id === id);
      if (!listing) { json(response, 404, { error: "Publicación no encontrada." }); return true; }
      if (isRateLimited(request, "report", REPORT_RATE_LIMIT_MAX())) {
        json(response, 429, { error: "Demasiados reportes. Inténtalo más tarde." }); return true;
      }
      const body = await readJson(request);
      const reason = cleanText(body.reason, 50);
      if (!["spam", "estafa", "contenido-ilegal", "acoso", "otro"].includes(reason)) {
        json(response, 422, { error: "Selecciona un motivo válido." }); return true;
      }
      const explanation = cleanText(body.explanation, 1000);
      const ip = clientIp(request);
      const fingerprint = crypto.createHmac("sha256", REPORT_SECRET).update(`${ip}|${id}`).digest("hex");
      const existing = data.reports.find(r => r.listingId === id && r.fingerprint === fingerprint);
      if (existing) { json(response, 200, { message: "Este reporte ya fue registrado." }); return true; }
      data.reports.push({
        id: uid("report"),
        listingId: id,
        fingerprint,
        reason,
        explanation,
        status: "pending",
        createdAt: new Date().toISOString()
      });
      const validCount = data.reports.filter(r => r.listingId === id && r.status === "pending").length;
      if (validCount >= 4) {
        listing.reviewRequired = true;
        const notification = {
          id: uid("notice"),
          listingId: id,
          validReportCount: validCount,
          emailSent: false,
          adminEmailConfigured: Boolean(ADMIN_EMAIL),
          createdAt: new Date().toISOString()
        };
        notification.emailSent = await sendReportNotification(notification);
        data.notifications.push(notification);
      }
      await saveStore();
      json(response, 201, { message: "Reporte enviado para revisión." });
    } catch (error) {
      json(response, error.statusCode || 400, {
        error: error instanceof SyntaxError ? "JSON inválido."
          : error.statusCode === 413 ? "El envío es demasiado grande."
          : "No se pudo enviar el reporte."
      });
    }
    return true;
  }

  if (request.method === "POST" && url.pathname === "/api/premium/checkout") {
    if (!requireJsonContentType(request, response)) return true;
    try {
      const config = paypalConfig();
      if (!config.clientId || !config.clientSecret || !config.planId || !getPublicBaseUrl()) {
        json(response, 503, { error: "El pago todavía no está disponible." }); return true;
      }
      if (isRateLimited(request)) {
        json(response, 429, { error: "Demasiados envíos. Inténtalo más tarde." }); return true;
      }
      const body = await readJson(request);
      const { listing, errors } = validateListing(body);
      if (Object.keys(errors).length) { json(response, 422, { error: "Revisa los campos.", errors }); return true; }
      const expiryEnd = listing.type === "ofrezco" ? parseExpiryEnd(listing.expiresAt) : null;
      const draft = {
        token: uid("draft"),
        createdAt: new Date().toISOString(),
        expiresAt: expiryEnd ? expiryEnd.toISOString() : null,
        payload: {
          alias: listing.alias,
          title: listing.title,
          description: listing.description,
          category: listing.category,
          type: listing.type,
          email: listing.email,
          whatsapp: listing.whatsapp,
          avatar: listing.avatar,
          whatsappConsent: listing.whatsappConsent,
          paymentReference: listing.paymentReference,
          deleteKeyHash: listing.deleteKeyHash,
          deleteKeySalt: listing.deleteKeySalt
        }
      };
      const subscription = await createPaypalSubscription(draft.token, config);
      if (!subscription) {
        json(response, 502, { error: "PayPal no respondió. Inténtalo de nuevo." }); return true;
      }
      data.drafts.push(draft);
      await saveStore();
      json(response, 201, {
        approveUrl: subscription.approveUrl,
        subscriptionId: subscription.id,
        price: getPremiumPriceLabel()
      });
    } catch (error) {
      json(response, error.statusCode || 400, {
        error: error instanceof SyntaxError ? "JSON inválido."
          : error.statusCode === 413 ? "El envío es demasiado grande."
          : "No se pudo iniciar el pago."
      });
    }
    return true;
  }

  if (request.method === "GET" && url.pathname === "/api/premium/return") {
    const redirect = query => {
      response.writeHead(302, { location: `/${query}` });
      response.end();
      return true;
    };
    const config = paypalConfig();
    const subscriptionId = cleanText(url.searchParams.get("subscription_id"), 64);
    if (!subscriptionId || !/^[A-Za-z0-9-]{1,64}$/.test(subscriptionId) ||
      !config.clientId || !config.clientSecret) return redirect("?pago=pendiente");
    if (isRateLimited(request, "premium-return", PREMIUM_RETURN_MAX())) {
      return redirect("?pago=pendiente");
    }
    try {
      const detail = await getPaypalSubscription(subscriptionId, config);
      if (!detail || detail.status !== "ACTIVE") return redirect("?pago=pendiente");
      const draft = data.drafts.find(d => d.token === cleanText(detail.custom_id, 100));
      if (!draft) {
        const existing = data.listings.find(l => l.subscriptionId === subscriptionId);
        return existing
          ? redirect(`?pago=ok&id=${encodeURIComponent(existing.id)}`)
          : redirect("?pago=revisar");
      }
      const listing = await activateDraft(draft, subscriptionId, detail.billing_info?.next_billing_time);
      return redirect(`?pago=ok&id=${encodeURIComponent(listing.id)}`);
    } catch {
      return redirect("?pago=pendiente");
    }
  }

  if (request.method === "POST" && url.pathname === "/api/payments/paypal") {
    const config = paypalConfig();
    if (!config.clientId || !config.clientSecret || !config.webhookId) {
      json(response, 503, { error: "PayPal no configurado" }); return true;
    }
    let payload;
    try {
      payload = await readRaw(request);
    } catch (error) {
      json(response, 413, { error: "Evento demasiado grande" }); return true;
    }
    let event;
    try {
      event = JSON.parse(payload.toString("utf8"));
    } catch {
      json(response, 400, { error: "Evento inválido" }); return true;
    }
    let valid = false;
    try {
      valid = await verifyPaypalWebhook(request, event, config);
    } catch {
      valid = false;
    }
    if (!valid) { json(response, 401, { error: "Firma inválida" }); return true; }
    const internal = paypalEventToInternal(event);
    if (internal) await applyPaymentEvent(internal);
    json(response, 200, { received: true });
    return true;
  }

  if (request.method === "POST" && url.pathname === "/api/payments/webhook") {
    if (!PAYMENT_WEBHOOK_SECRET) {
      json(response, 503, { error: "PROVIDER_SECRET no configurado" }); return true;
    }
    const signature = request.headers["x-webhook-signature"];
    let payload;
    try {
      payload = await readRaw(request);
    } catch (error) {
      json(response, 413, { error: "Evento demasiado grande" }); return true;
    }
    const expected = crypto.createHmac("sha256", PAYMENT_WEBHOOK_SECRET).update(payload).digest("hex");
    if (typeof signature !== "string" || signature.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      json(response, 401, { error: "Firma inválida" }); return true;
    }
    try {
      const event = JSON.parse(payload.toString("utf8"));
      await applyPaymentEvent(event);
      json(response, 200, { received: true });
    } catch {
      json(response, 400, { error: "Evento inválido" });
    }
    return true;
  }

  if (url.pathname.startsWith("/api/admin")) {
    if (!requireAdmin(request, response)) return true;

    if (request.method === "GET" && url.pathname === "/api/admin/listings") {
      json(response, 200, { listings: data.listings, reports: data.reports,
        notifications: data.notifications });
      return true;
    }
    if (request.method === "POST" && url.pathname.startsWith("/api/admin/listings/")) {
      const parts = url.pathname.split("/");
      const id = parts[4];
      const action = parts[5];
      const listing = data.listings.find(l => l.id === id);
      if (!listing) { json(response, 404, { error: "Publicación no encontrada." }); return true; }
      if (action === "premium") {
        let days = 30;
        try {
          const body = await readJson(request);
          if (Number.isFinite(Number(body.days))) days = Number(body.days);
        } catch {}
        days = Math.min(Math.max(Math.round(days), 1), 365);
        listing.premium = true;
        listing.premiumUntil = new Date(now() + days * 86400000).toISOString();
        listing.premiumEndedAt = null;
        listing.subscriptionId = null;
      } else if (action === "unpremium") {
        listing.premium = false;
        listing.premiumUntil = null;
        listing.premiumEndedAt = new Date().toISOString();
      } else if (action === "hide") listing.status = "hidden";
      else if (action === "remove") listing.status = "removed";
      else if (action === "restore") listing.status = "active";
      else if (action === "purge") {
        data.listings = data.listings.filter(l => l.id !== id);
        data.reports = data.reports.filter(r => r.listingId !== id);
        data.notifications = data.notifications.filter(n => n.listingId !== id);
        await saveStore();
        json(response, 200, { removed: 1, message: "Publicación eliminada definitivamente." });
        return true;
      } else { json(response, 400, { error: "Acción inválida." }); return true; }
      await saveStore();
      json(response, 200, { listing });
      return true;
    }
    if (request.method === "POST" && url.pathname === "/api/admin/expire") {
      await expireAndSave();
      json(response, 200, { message: "Vencimientos aplicados." });
      return true;
    }
  }
  return false;
}

async function createServer() {
  await loadStore();
  const server = http.createServer(async (request, response) => {
    try {
      response.setHeader("content-security-policy", [
        "default-src 'self'",
        "img-src 'self'",
        "style-src 'self'",
        "script-src 'self'",
        "connect-src 'self'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
        "object-src 'none'"
      ].join("; "));
      response.setHeader("x-frame-options", "DENY");
      response.setHeader("referrer-policy", "no-referrer");
      response.setHeader("permissions-policy", "camera=(), microphone=(), geolocation=()");
      response.setHeader("x-content-type-options", "nosniff");
      response.setHeader("strict-transport-security", "max-age=15552000; includeSubDomains");
      response.setHeader("cross-origin-opener-policy", "same-origin");
      response.setHeader("x-permitted-cross-domain-policies", "none");
      const url = new URL(request.url, "http://localhost");
      if (await handleApi(request, response, url)) return;
      if (url.pathname === "/" || url.pathname === "/publicar") {
        sendFile(response, path.join(PUBLIC_DIR, "index.html")); return;
      }
      if (url.pathname === "/privacidad") {
        await sendLegalPage(response); return;
      }
      if (url.pathname === "/admin") {
        response.setHeader("x-robots-tag", "noindex, nofollow");
        sendFile(response, path.join(PUBLIC_DIR, "admin.html")); return;
      }
      if (url.pathname.startsWith("/anuncio/")) {
        let id = "";
        try { id = decodeURIComponent(url.pathname.slice("/anuncio/".length)); } catch { id = ""; }
        await expireAndSave();
        const listing = id && !id.includes("/")
          ? data.listings.find(l => l.id === id && l.status === "active")
          : null;
        if (!listing) { sendListingNotFound(response); return; }
        await sendListingPage(request, response, listing);
        return;
      }
      let filePath = path.join(PUBLIC_DIR, url.pathname.replace(/^\/+/, ""));
      if (url.pathname === "/favicon.ico") filePath = path.join(PUBLIC_DIR, "favicon.svg");
      sendFile(response, filePath);
    } catch (error) {
      console.error(error);
      json(response, 500, { error: "Error interno del servidor." });
    }
  });
  server.headersTimeout = 10000;
  server.requestTimeout = 20000;
  server.keepAliveTimeout = 5000;
  server.maxHeadersCount = 50;
  return server;
}

if (require.main === module) {
  createServer().then(server => {
    const port = Number(process.env.PORT || 3000);
    server.listen(port, () => console.log(`Servidor disponible en http://localhost:${port}`));
    setInterval(() => expireAndSave().catch(console.error), 3600000);
  });
}

module.exports = { createServer, expireListings, validateListing, loadStore, saveStore,
  applyPaymentEvent, paypalEventToInternal, getData: () => data, getStoreFile };
