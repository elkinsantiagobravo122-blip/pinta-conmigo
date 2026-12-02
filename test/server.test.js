const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

process.env.ADMIN_PASSWORD = "prueba-admin";
process.env.ADMIN_EMAIL = "";
process.env.REPORT_DEDUPE_SECRET = "secreto-prueba-no-productivo";
process.env.PAYMENT_WEBHOOK_SECRET = "";
process.env.RATE_LIMIT_MAX = "1000";
process.env.DELETE_RATE_LIMIT_MAX = "1000";
process.env.REPORT_RATE_LIMIT_MAX = "1000";
process.env.ADMIN_AUTH_MAX = "1000";

const app = require("../server");

async function startServer(storeFile) {
  process.env.STORE_FILE = storeFile;
  await app.loadStore();
  const server = await app.createServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  return {
    server,
    base: `http://127.0.0.1:${address.port}`
  };
}

async function request(base, url, options = {}) {
  const response = await fetch(base + url, options);
  const body = await response.json();
  return { response, body };
}

function dateInDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

test("publicación válida, filtros y datos privados", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "directorio-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  try {
    const result = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: {"content-type":"application/json"},
      body: JSON.stringify({
        alias:"Luna",
        title:"Ilustradora disponible",
        description:"Trabajo con editoriales independientes.",
        category:"Ilustración",
        type:"busco",
        email:"privado@example.com",
        whatsapp:"+52 55 1234 5678",
        whatsappConsent:true,
        avatar:"avatar-1",
        website:""
      })
    });
    assert.equal(result.response.status, 201);
    assert.equal(result.body.listing.email, undefined);
    assert.equal(result.body.listing.whatsapp, undefined);

    const filtered = await request(instance.base, "/api/listings?type=busco&category=Ilustración");
    assert.equal(filtered.response.status, 200);
    assert.equal(filtered.body.listings.length, 1);

    const invalid = await request(instance.base, "/api/listings", {
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({alias:"", type:"otro"})
    });
    assert.equal(invalid.response.status, 422);
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("detalle expone WhatsApp solo con autorización", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "detalle-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  try {
    const base = {
      alias:"Luna", title:"Ilustración disponible", description:"Cubiertas editoriales.",
      category:"Ilustración", type:"busco", email:"privado@example.com",
      whatsapp:"+52 55 1111 2222", avatar:"avatar-1", website:""
    };
    const allowed = await request(instance.base, "/api/listings", {
      method:"POST", headers:{"content-type":"application/json"},
      body:JSON.stringify({ ...base, whatsappConsent:true })
    });
    assert.equal(allowed.response.status, 201);

    const id = allowed.body.listing.id;
    const allowedDetail = await request(instance.base, `/api/listings/${id}`);
    assert.equal(allowedDetail.response.status, 200);
    assert.equal(allowedDetail.body.listing.whatsapp, "+52 55 1111 2222");
    assert.equal(allowedDetail.body.listing.email, undefined);

    const record = app.getData().listings.find(l => l.id === id);
    const originalConsent = record.whatsappConsent;
    try {
      record.whatsappConsent = false;
      const deniedDetail = await request(instance.base, `/api/listings/${id}`);
      assert.equal(deniedDetail.response.status, 200);
      assert.equal(deniedDetail.body.listing.whatsapp, undefined);
      assert.equal(deniedDetail.body.listing.email, undefined);
    } finally {
      record.whatsappConsent = originalConsent;
    }

    const list = await request(instance.base, "/api/listings");
    assert.ok(list.body.listings.every(l => l.whatsapp === undefined));
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("vencimiento gratuito y transición premium", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vencimiento-"));
  const storeFile = path.join(dir, "store.json");
  const data = app.getData();
  data.listings = [
    {id:"free", status:"active", freeExpiresAt:new Date(Date.now()-1000).toISOString()},
    {id:"premium", status:"active", premium:true, subscriptionId:"sub-1", freeExpiresAt:new Date(Date.now()+100000).toISOString()},
  ];
  data.subscriptions = [
    {id:"sub-1", status:"ended", endsAt:new Date(Date.now()-8*86400000).toISOString()}
  ];
  await fs.writeFile(storeFile, JSON.stringify(data));
  process.env.STORE_FILE = storeFile;
  await app.loadStore();
  assert.equal(app.expireListings(), true);
  assert.equal(app.getData().listings.find(l=>l.id==="free").status, "expired");
  assert.equal(app.getData().listings.find(l=>l.id==="premium").status, "expired");
});

test("ofrezco elige fecha de borrado hasta un mes", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "fecha-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  try {
    const base = {
      alias:"Ana", title:"Diseñadora", description:"Diseño identidades.",
      category:"Diseño gráfico", type:"ofrezco", email:"ana@example.com",
      whatsapp:"+34 600 000 000", whatsappConsent:true, avatar:"avatar-2"
    };
    const missing = await request(instance.base, "/api/listings", {
      method:"POST", headers:{"content-type":"application/json"},
      body:JSON.stringify(base)
    });
    assert.equal(missing.response.status, 422);
    assert.ok(missing.body.errors.expiresAt);

    const tooFar = await request(instance.base, "/api/listings", {
      method:"POST", headers:{"content-type":"application/json"},
      body:JSON.stringify({ ...base, expiresAt: dateInDays(40) })
    });
    assert.equal(tooFar.response.status, 422);
    assert.ok(tooFar.body.errors.expiresAt);

    const ok = await request(instance.base, "/api/listings", {
      method:"POST", headers:{"content-type":"application/json"},
      body:JSON.stringify({ ...base, expiresAt: dateInDays(5) })
    });
    assert.equal(ok.response.status, 201);
    const expires = new Date(ok.body.listing.freeExpiresAt).getTime();
    assert.ok(expires > Date.now() + 4 * 86400000);
    assert.ok(expires < Date.now() + 6 * 86400000);

    const busco = await request(instance.base, "/api/listings", {
      method:"POST", headers:{"content-type":"application/json"},
      body:JSON.stringify({ ...base, type:"busco", expiresAt:"" })
    });
    assert.equal(busco.response.status, 201);
    const free = new Date(busco.body.listing.freeExpiresAt).getTime();
    assert.ok(free > Date.now() + 6 * 86400000);
    assert.ok(free < Date.now() + 8 * 86400000);
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("reportes deduplican y administración requiere contraseña", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "reportes-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  try {
    const created = await request(instance.base, "/api/listings", {
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({
        alias:"Ana",title:"Diseñadora",description:"Diseño identidades visuales.",
        category:"Diseño gráfico",type:"ofrezco",email:"ana@example.com",
        whatsapp:"+34 600 000 000",whatsappConsent:true,avatar:"avatar-2",
        expiresAt: dateInDays(10)
      })
    });
    assert.equal(created.response.status, 201);
    const id = created.body.listing.id;
    await request(instance.base, `/api/listings/${id}/reports`, {
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({reason:"spam", explanation:"Repetido"})
    });
    const repeated = await request(instance.base, `/api/listings/${id}/reports`, {
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({reason:"spam", explanation:"Repetido"})
    });
    assert.equal(repeated.response.status, 200);

    const noAuth = await request(instance.base, "/api/admin/listings");
    assert.equal(noAuth.response.status, 401);

    const auth = await request(instance.base, "/api/admin/listings", {
      headers:{
        authorization:"Basic " + Buffer.from("admin:prueba-admin").toString("base64"),
        "x-admin-request":"1"
      }
    });
    assert.equal(auth.response.status, 200);
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("PayPal verifica la firma y activa o cancela Premium", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "paypal-"));
  const storeFile = path.join(dir, "store.json");
  process.env.PAYPAL_CLIENT_ID = "cliente-prueba";
  process.env.PAYPAL_CLIENT_SECRET = "secreto-prueba";
  process.env.PAYPAL_WEBHOOK_ID = "webhook-prueba";
  process.env.PAYPAL_MODE = "sandbox";
  const instance = await startServer(storeFile);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.endsWith("/v1/oauth2/token")) {
      return new Response(JSON.stringify({ access_token: "token-prueba" }), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
    if (url.endsWith("/v1/notifications/verify-webhook-signature")) {
      const body = JSON.parse(init.body || "{}");
      const ok = body.transmission_id === "firma-valida";
      return new Response(JSON.stringify({ verification_status: ok ? "SUCCESS" : "FAILURE" }), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
    return originalFetch(input, init);
  };
  try {
    const data = app.getData();
    data.listings = [{ id: "listing-premium", status: "active", premium: false,
      freeExpiresAt: new Date(Date.now() + 86400000).toISOString() }];
    data.subscriptions = [];
    await app.saveStore();

    const headers = transmissionId => ({
      "content-type": "application/json",
      "paypal-auth-algo": "SHA256withRSA",
      "paypal-cert-url": "https://example.com/cert.pem",
      "paypal-transmission-id": transmissionId,
      "paypal-transmission-sig": "firma",
      "paypal-transmission-time": new Date().toISOString()
    });

    const activated = await request(instance.base, "/api/payments/paypal", {
      method: "POST",
      headers: headers("firma-valida"),
      body: JSON.stringify({
        event_type: "BILLING.SUBSCRIPTION.ACTIVATED",
        resource: {
          id: "I-SUB-1",
          custom_id: "listing-premium",
          billing_info: { next_billing_time: "2026-12-31T00:00:00.000Z" }
        }
      })
    });
    assert.equal(activated.response.status, 200);
    assert.equal(app.getData().subscriptions[0].status, "active");
    assert.equal(app.getData().listings[0].premium, true);

    const rejected = await request(instance.base, "/api/payments/paypal", {
      method: "POST",
      headers: headers("firma-invalida"),
      body: JSON.stringify({ event_type: "BILLING.SUBSCRIPTION.CANCELLED", resource: { id: "I-SUB-1" } })
    });
    assert.equal(rejected.response.status, 401);
    assert.equal(app.getData().listings[0].premium, true);

    const cancelled = await request(instance.base, "/api/payments/paypal", {
      method: "POST",
      headers: headers("firma-valida"),
      body: JSON.stringify({ event_type: "BILLING.SUBSCRIPTION.CANCELLED", resource: { id: "I-SUB-1" } })
    });
    assert.equal(cancelled.response.status, 200);
    assert.equal(app.getData().subscriptions[0].status, "ended");
    assert.equal(app.getData().listings[0].premium, false);
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("pago premium crea la publicación solo con la suscripción activa", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "premium-"));
  const storeFile = path.join(dir, "store.json");
  process.env.PAYPAL_CLIENT_ID = "cliente-prueba";
  process.env.PAYPAL_CLIENT_SECRET = "secreto-prueba";
  process.env.PAYPAL_PLAN_ID = "P-PRUEBA123456789";
  process.env.PAYPAL_MODE = "sandbox";
  process.env.PUBLIC_BASE_URL = "https://ejemplo.test";
  const instance = await startServer(storeFile);
  const originalFetch = globalThis.fetch;
  let customId = "";
  let subscriptionStatus = "APPROVAL_PENDING";
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.endsWith("/v1/oauth2/token")) {
      return new Response(JSON.stringify({ access_token: "token-prueba" }), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
    if (url.endsWith("/v1/billing/subscriptions") && init.method === "POST") {
      const body = JSON.parse(init.body);
      customId = body.custom_id;
      assert.equal(body.plan_id, "P-PRUEBA123456789");
      assert.ok(body.application_context.return_url.endsWith("/api/premium/return"));
      return new Response(JSON.stringify({
        id: "I-DRAFT-1",
        status: "APPROVAL_PENDING",
        links: [{ rel: "approve", href: "https://paypal.test/aprobar" }]
      }), { status: 201, headers: { "content-type": "application/json" } });
    }
    if (url.includes("/v1/billing/subscriptions/I-DRAFT-1")) {
      return new Response(JSON.stringify({
        id: "I-DRAFT-1",
        status: subscriptionStatus,
        custom_id: customId,
        billing_info: { next_billing_time: new Date(Date.now() + 30 * 86400000).toISOString() }
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    return originalFetch(input, init);
  };
  try {
    const checkout = await request(instance.base, "/api/premium/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        alias: "Luna",
        title: "Ilustradora premium",
        description: "Busco encargos de ilustración editorial.",
        category: "Ilustración",
        type: "busco",
        email: "privado@example.com",
        whatsapp: "+52 55 1234 5678",
        whatsappConsent: true,
        avatar: "avatar-1"
      })
    });
    assert.equal(checkout.response.status, 201);
    assert.equal(checkout.body.approveUrl, "https://paypal.test/aprobar");
    assert.equal(app.getData().drafts.length, 1);
    assert.equal(app.getData().drafts[0].token, customId);

    const pending = await fetch(`${instance.base}/api/premium/return?subscription_id=I-DRAFT-1`, {
      redirect: "manual"
    });
    assert.equal(pending.status, 302);
    assert.match(pending.headers.get("location"), /pago=pendiente/);
    assert.equal(app.getData().listings.length, 0);

    subscriptionStatus = "ACTIVE";
    const approved = await fetch(`${instance.base}/api/premium/return?subscription_id=I-DRAFT-1`, {
      redirect: "manual"
    });
    assert.equal(approved.status, 302);
    assert.match(approved.headers.get("location"), /pago=ok/);
    const listing = app.getData().listings[0];
    assert.equal(listing.premium, true);
    assert.equal(listing.subscriptionId, "I-DRAFT-1");
    assert.equal(app.getData().drafts.length, 0);
    assert.equal(app.getData().subscriptions[0].status, "active");

    const gallery = await request(instance.base, "/api/listings");
    assert.equal(gallery.body.listings[0].email, undefined);
    assert.equal(gallery.body.listings[0].whatsapp, undefined);
    assert.equal(gallery.body.premiumAvailable, true);
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("administración activa Premium a mano y vence solo", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "premium-manual-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  const auth = { authorization: "Basic " + Buffer.from("admin:prueba-admin").toString("base64"), "x-admin-request": "1" };
  try {
    const created = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        alias: "Sol",
        title: "Busco encargos",
        description: "Disponible para proyectos pequeños.",
        category: "Ilustración",
        type: "busco",
        email: "privado@example.com",
        whatsapp: "+52 55 1111 2222",
        whatsappConsent: true,
        avatar: "avatar-2"
      })
    });
    assert.equal(created.response.status, 201);
    const id = created.body.listing.id;

    const premium = await request(instance.base, `/api/admin/listings/${id}/premium`, {
      method: "POST",
      headers: { ...auth, "content-type": "application/json" },
      body: JSON.stringify({ days: 30 })
    });
    assert.equal(premium.response.status, 200);
    assert.equal(premium.body.listing.premium, true);
    assert.ok(premium.body.listing.premiumUntil);

    const gallery = await request(instance.base, "/api/listings");
    assert.equal(gallery.body.listings[0].premium, true);
    assert.equal(gallery.body.premiumContact, "");

    app.getData().listings[0].premiumUntil = new Date(Date.now() - 86400000).toISOString();
    await app.saveStore();
    const afterExpiry = await request(instance.base, "/api/listings");
    assert.equal(afterExpiry.body.listings[0].premium, false);
    assert.ok(app.getData().listings[0].premiumEndedAt);
    assert.equal(afterExpiry.body.listings[0].status, "active");

    const again = await request(instance.base, `/api/admin/listings/${id}/premium`, {
      method: "POST",
      headers: { ...auth, "content-type": "application/json" },
      body: JSON.stringify({ days: 5 })
    });
    assert.equal(again.body.listing.premium, true);
    const removed = await request(instance.base, `/api/admin/listings/${id}/unpremium`, {
      method: "POST",
      headers: auth
    });
    assert.equal(removed.body.listing.premium, false);
    assert.equal(removed.body.listing.premiumUntil, null);
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("el formulario pide Premium antes de publicar y queda pendiente de confirmar", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "premium-form-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  try {
    const base = {
      alias: "Sol",
      title: "Busco encargos",
      description: "Disponible para proyectos pequeños.",
      category: "Ilustración",
      type: "busco",
      email: "privado@example.com",
      whatsapp: "+52 55 1111 2222",
      whatsappConsent: true,
      avatar: "avatar-2"
    };

    const unpaid = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...base, premiumRequested: true, premiumPaid: false })
    });
    assert.equal(unpaid.response.status, 201);
    assert.equal(unpaid.body.listing.premiumRequested, false);
    assert.equal(unpaid.body.listing.premium, false);

    const paid = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...base, premiumRequested: true, premiumPaid: true, paymentReference: "PC-7K3M9" })
    });
    assert.equal(paid.response.status, 201);
    assert.equal(paid.body.listing.premiumRequested, true);
    assert.equal(paid.body.listing.premium, false);
    assert.match(paid.body.message, /Premium/);

    const gallery = await request(instance.base, "/api/listings");
    const pending = gallery.body.listings.find(l => l.premiumRequested);
    assert.ok(pending);
    assert.equal(gallery.body.premiumPaymentUrl !== undefined, true);
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("los avatares Premium exigen la opción Premium pagada", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "premium-avatar-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  try {
    const base = {
      alias: "Sol",
      title: "Busco encargos",
      description: "Disponible para proyectos pequeños.",
      category: "Ilustración",
      type: "busco",
      email: "privado@example.com",
      whatsapp: "+52 55 1111 2222",
      whatsappConsent: true,
      avatar: "avatar-10"
    };

    const free = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(base)
    });
    assert.equal(free.response.status, 422);
    assert.match(free.body.errors.avatar, /exclusivo de Premium/);

    const paid = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...base, premiumRequested: true, premiumPaid: true, paymentReference: "PC-8N4Q2" })
    });
    assert.equal(paid.response.status, 201);
    assert.equal(paid.body.listing.avatar, "avatar-10");
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("búsqueda por texto ignora acentos y combina filtros", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "busqueda-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  try {
    const base = {
      alias: "Luna", category: "Ilustración", type: "busco",
      email: "privado@example.com", whatsapp: "+52 55 1111 2222",
      whatsappConsent: true, avatar: "avatar-1"
    };
    const posts = [
      { title: "Mural para cafetería", description: "Pinto murales grandes en interiores.", alias: "Luna", category: "Ilustración" },
      { title: "Animación 2D", description: "Personajes y ciclos de caminata.", alias: "Sol", category: "Animación" },
      { title: "Portadas editoriales", description: "Diseño de cubiertas para novelas.", alias: "Ana", category: "Diseño gráfico" }
    ];
    for (const post of posts) {
      const created = await request(instance.base, "/api/listings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...base, ...post })
      });
      assert.equal(created.response.status, 201);
    }

    const mural = await request(instance.base, "/api/listings?q=mural");
    assert.equal(mural.body.listings.length, 1);
    assert.equal(mural.body.listings[0].title, "Mural para cafetería");

    const accent = await request(instance.base, "/api/listings?q=ILUSTRACION");
    assert.equal(accent.body.listings.length, 1);
    assert.equal(accent.body.listings[0].title, "Mural para cafetería");

    const alias = await request(instance.base, "/api/listings?q=sol");
    assert.equal(alias.body.listings.length, 1);
    assert.equal(alias.body.listings[0].title, "Animación 2D");

    const combined = await request(instance.base, "/api/listings?q=mural&type=ofrezco");
    assert.equal(combined.body.listings.length, 0);

    const none = await request(instance.base, "/api/listings?q=zzzz");
    assert.equal(none.body.listings.length, 0);
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("enlace permanente sirve el anuncio con metadatos y 404 si no existe", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "enlace-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  try {
    const created = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        alias: "Luna",
        title: "Ilustración disponible",
        description: "Cubiertas editoriales y personajes.",
        category: "Ilustración",
        type: "busco",
        email: "privado@example.com",
        whatsapp: "+52 55 1111 2222",
        whatsappConsent: true,
        avatar: "avatar-1"
      })
    });
    assert.equal(created.response.status, 201);
    const id = created.body.listing.id;

    const page = await fetch(`${instance.base}/anuncio/${id}`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-type"), /text\/html/);
    const html = await page.text();
    assert.match(html, /<title>Ilustración disponible — pinta conmigo<\/title>/);
    assert.match(html, new RegExp(`/anuncio/${id}`));
    assert.match(html, /property="og:title"/);
    assert.match(html, /property="og:url"/);
    assert.match(html, /rel="canonical"/);

    const missing = await fetch(`${instance.base}/anuncio/no-existe`);
    assert.equal(missing.status, 404);
    assert.match(await missing.text(), /Anuncio no disponible/);
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("la clave de borrado se guarda cifrada y no se expone", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "clave-borrado-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  try {
    const created = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        alias: "Luna",
        title: "Anuncio con clave",
        description: "Prueba de borrado propio.",
        category: "Ilustración",
        type: "busco",
        email: "dueno@example.com",
        whatsapp: "+52 55 1111 2222",
        whatsappConsent: true,
        avatar: "avatar-1",
        deleteKey: "abcd12"
      })
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.body.listing.deleteKey, undefined);
    assert.equal(created.body.listing.deleteKeyHash, undefined);
    assert.equal(created.body.listing.deleteKeySalt, undefined);
    assert.match(created.body.message, /Guarda tu correo y clave/);

    const stored = JSON.parse(await fs.readFile(storeFile, "utf8"));
    const record = stored.listings.find(l => l.id === created.body.listing.id);
    assert.match(record.deleteKeyHash, /^[a-f0-9]{64}$/);
    assert.match(record.deleteKeySalt, /^[a-f0-9]{32}$/);
    assert.equal(record.deleteKey, undefined);

    const gallery = await request(instance.base, "/api/listings");
    const listed = gallery.body.listings.find(l => l.id === created.body.listing.id);
    assert.equal(listed.deleteKeyHash, undefined);
    assert.equal(listed.deleteKeySalt, undefined);

    const detail = await request(instance.base, `/api/listings/${created.body.listing.id}`);
    assert.equal(detail.body.listing.deleteKeyHash, undefined);

    const short = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        alias: "Luna",
        title: "Clave inválida",
        description: "La clave es demasiado corta.",
        category: "Ilustración",
        type: "busco",
        email: "dueno@example.com",
        whatsapp: "+52 55 1111 2222",
        whatsappConsent: true,
        avatar: "avatar-1",
        deleteKey: "ab"
      })
    });
    assert.equal(short.response.status, 422);
    assert.match(short.body.errors.deleteKey, /6 y 10/);
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("el anuncio se puede borrar con correo y clave", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "borrado-propio-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  try {
    const base = {
      alias: "Luna",
      description: "Publicación de prueba.",
      category: "Ilustración",
      type: "busco",
      whatsapp: "+52 55 1111 2222",
      whatsappConsent: true,
      avatar: "avatar-1"
    };
    const publish = overrides => request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...base, ...overrides })
    });
    const first = await publish({ title: "Primero", email: "dueno@example.com", deleteKey: "clave123" });
    const second = await publish({ title: "Segundo", email: "dueno@example.com", deleteKey: "otra4567" });
    const third = await publish({ title: "Tercero", email: "otra@example.com", deleteKey: "clave123" });
    assert.equal(first.response.status, 201);
    assert.equal(second.response.status, 201);
    assert.equal(third.response.status, 201);

    const preview = await request(instance.base, "/api/listings/remove", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "dueno@example.com", key: "clave123" })
    });
    assert.equal(preview.response.status, 200);
    assert.equal(preview.body.count, 1);
    assert.equal(preview.body.listings[0].id, first.body.listing.id);
    assert.equal(preview.body.listings[0].title, "Primero");

    const stillVisible = await request(instance.base, `/api/listings/${first.body.listing.id}`);
    assert.equal(stillVisible.response.status, 200);

    const wrongKey = await request(instance.base, "/api/listings/remove", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "dueno@example.com", key: "nopass1" })
    });
    assert.equal(wrongKey.response.status, 403);

    const wrongEmail = await request(instance.base, "/api/listings/remove", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "otra@example.com", key: "otra4567" })
    });
    assert.equal(wrongEmail.response.status, 403);

    const shortKey = await request(instance.base, "/api/listings/remove", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "dueno@example.com", key: "ab" })
    });
    assert.equal(shortKey.response.status, 422);

    const removed = await request(instance.base, "/api/listings/remove", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "dueno@example.com", key: "clave123", confirm: true })
    });
    assert.equal(removed.response.status, 200);
    assert.equal(removed.body.removed, 1);

    const gone = await request(instance.base, `/api/listings/${first.body.listing.id}`);
    assert.equal(gone.response.status, 404);
    const secondStill = await request(instance.base, `/api/listings/${second.body.listing.id}`);
    assert.equal(secondStill.response.status, 200);
    const thirdStill = await request(instance.base, `/api/listings/${third.body.listing.id}`);
    assert.equal(thirdStill.response.status, 200);

    const stored = JSON.parse(await fs.readFile(storeFile, "utf8"));
    assert.equal(stored.listings.some(l => l.id === first.body.listing.id), false);

    const repeated = await request(instance.base, "/api/listings/remove", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "dueno@example.com", key: "clave123" })
    });
    assert.equal(repeated.response.status, 403);
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("la referencia de pago Premium se exige, es única y no se expone", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "referencia-pago-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  try {
    const base = {
      alias: "Sol",
      title: "Encargos Premium",
      description: "Publicación de prueba con referencia.",
      category: "Ilustración",
      type: "busco",
      email: "dueno@example.com",
      whatsapp: "+52 55 1111 2222",
      whatsappConsent: true,
      avatar: "avatar-2",
      premiumRequested: true,
      premiumPaid: true
    };
    const publish = overrides => request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...base, ...overrides })
    });

    const missing = await publish({});
    assert.equal(missing.response.status, 422);
    assert.match(missing.body.errors.paymentReference, /referencia de pago/);

    const invalid = await publish({ paymentReference: "PC-00000" });
    assert.equal(invalid.response.status, 422);
    assert.match(invalid.body.errors.paymentReference, /referencia de pago/);

    const created = await publish({ paymentReference: "PC-7K3M9" });
    assert.equal(created.response.status, 201);
    assert.equal(created.body.listing.paymentReference, undefined);
    assert.match(created.body.message, /PC-7K3M9/);

    const stored = JSON.parse(await fs.readFile(storeFile, "utf8"));
    const record = stored.listings.find(l => l.id === created.body.listing.id);
    assert.equal(record.paymentReference, "PC-7K3M9");

    const gallery = await request(instance.base, "/api/listings");
    const listed = gallery.body.listings.find(l => l.id === created.body.listing.id);
    assert.equal(listed.paymentReference, undefined);

    const detail = await request(instance.base, `/api/listings/${created.body.listing.id}`);
    assert.equal(detail.body.listing.paymentReference, undefined);

    const duplicate = await publish({ email: "otra@example.com", paymentReference: "PC-7K3M9" });
    assert.equal(duplicate.response.status, 422);
    assert.match(duplicate.body.errors.paymentReference, /ya está en uso/);

    const admin = await fetch(`${instance.base}/api/admin/listings`, {
      headers: {
        authorization: `Basic ${Buffer.from("admin:prueba-admin").toString("base64")}`,
        "x-admin-request": "1"
      }
    });
    assert.equal(admin.status, 200);
    const adminData = await admin.json();
    const adminListing = adminData.listings.find(l => l.id === created.body.listing.id);
    assert.equal(adminListing.paymentReference, "PC-7K3M9");
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("el administrador elimina definitivamente un anuncio sin reportes", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "purga-admin-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  const auth = { authorization: "Basic " + Buffer.from("admin:prueba-admin").toString("base64"), "x-admin-request": "1" };
  const base = {
    alias: "Luna",
    title: "Anuncio temporal",
    description: "Prueba de borrado administrativo.",
    category: "Ilustración",
    type: "busco",
    email: "purga@example.com",
    whatsapp: "+52 55 1111 2222",
    whatsappConsent: true,
    avatar: "avatar-1",
    deleteKey: "clave123"
  };
  try {
    const created = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(base)
    });
    assert.equal(created.response.status, 201);
    const id = created.body.listing.id;

    const report = await request(instance.base, `/api/listings/${id}/reports`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason: "spam" })
    });
    assert.equal(report.response.status, 201);
    app.getData().notifications.push({
      id: "notice_prueba",
      listingId: id,
      validReportCount: 4,
      emailSent: false,
      adminEmailConfigured: false,
      createdAt: new Date().toISOString()
    });
    await app.saveStore();

    const noAuth = await request(instance.base, `/api/admin/listings/${id}/purge`, { method: "POST" });
    assert.equal(noAuth.response.status, 401);

    const purge = await request(instance.base, `/api/admin/listings/${id}/purge`, {
      method: "POST",
      headers: auth
    });
    assert.equal(purge.response.status, 200);
    assert.equal(purge.body.removed, 1);

    const gone = await request(instance.base, `/api/listings/${id}`);
    assert.equal(gone.response.status, 404);
    const gallery = await request(instance.base, "/api/listings");
    assert.equal(gallery.body.listings.length, 0);

    const stored = JSON.parse(await fs.readFile(storeFile, "utf8"));
    assert.equal(stored.listings.some(l => l.id === id), false);
    assert.equal(stored.reports.some(r => r.listingId === id), false);
    assert.equal(stored.notifications.some(n => n.listingId === id), false);

    const second = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...base, email: "purga2@example.com", title: "Sin reportes" })
    });
    assert.equal(second.response.status, 201);
    const secondId = second.body.listing.id;
    const soft = await request(instance.base, `/api/admin/listings/${secondId}/remove`, {
      method: "POST",
      headers: auth
    });
    assert.equal(soft.response.status, 200);
    const purgeSecond = await request(instance.base, `/api/admin/listings/${secondId}/purge`, {
      method: "POST",
      headers: auth
    });
    assert.equal(purgeSecond.response.status, 200);
    assert.equal(app.getData().listings.length, 0);

    const missing = await request(instance.base, "/api/admin/listings/listing_inexistente/purge", {
      method: "POST",
      headers: auth
    });
    assert.equal(missing.response.status, 404);
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("cabeceras de seguridad, CSRF y validación de entrada", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "seguridad-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  const authHeader = "Basic " + Buffer.from("admin:prueba-admin").toString("base64");
  const auth = { authorization: authHeader, "x-admin-request": "1" };
  const base = {
    alias: "Luna",
    title: "Anuncio seguro",
    description: "Prueba de endurecimiento.",
    category: "Ilustración",
    type: "busco",
    email: "seguro@example.com",
    whatsapp: "+52 55 1111 2222",
    whatsappConsent: true,
    avatar: "avatar-1"
  };
  try {
    const home = await fetch(`${instance.base}/`);
    assert.equal(home.status, 200);
    assert.match(home.headers.get("content-security-policy") || "", /script-src 'self'/);
    assert.match(home.headers.get("content-security-policy") || "", /frame-ancestors 'none'/);
    assert.equal(home.headers.get("x-frame-options"), "DENY");
    assert.equal(home.headers.get("x-content-type-options"), "nosniff");
    assert.equal(home.headers.get("referrer-policy"), "no-referrer");
    assert.match(home.headers.get("permissions-policy") || "", /camera=\(\)/);
    await home.text();

    const created = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(base)
    });
    assert.equal(created.response.status, 201);
    const id = created.body.listing.id;

    const csrf = await request(instance.base, `/api/admin/listings/${id}/hide`, {
      method: "POST",
      headers: { authorization: authHeader }
    });
    assert.equal(csrf.response.status, 403);

    const hidden = await request(instance.base, `/api/admin/listings/${id}/hide`, {
      method: "POST",
      headers: auth
    });
    assert.equal(hidden.response.status, 200);
    assert.equal(hidden.body.listing.status, "hidden");

    const foreignOrigin = await request(instance.base, `/api/admin/listings/${id}/restore`, {
      method: "POST",
      headers: { ...auth, origin: "https://evil.example" }
    });
    assert.equal(foreignOrigin.response.status, 403);

    const wrongType = await fetch(`${instance.base}/api/listings`, {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: JSON.stringify(base)
    });
    assert.equal(wrongType.status, 415);
    await wrongType.text();

    const oversized = await fetch(`${instance.base}/api/listings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...base, description: "x".repeat(120000) })
    });
    assert.equal(oversized.status, 413);
    await oversized.text();

    const shortKey = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...base, title: "Clave corta", email: "corta@example.com", deleteKey: "abc12" })
    });
    assert.equal(shortKey.response.status, 422);
    assert.match(shortKey.body.errors.deleteKey, /6 y 10/);

    const traversal = await fetch(`${instance.base}/..%2f..%2fdata%2fstore.json`);
    assert.equal(traversal.status, 404);
    await traversal.text();
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("endurecimiento: almacén corrupto, datos privados y cabeceras del panel", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "endurecer-"));
  const storeFile = path.join(dir, "store.json");
  await fs.writeFile(storeFile, JSON.stringify({ listings: "roto", reports: null, drafts: 7 }), "utf8");
  const instance = await startServer(storeFile);
  const auth = {
    authorization: "Basic " + Buffer.from("admin:prueba-admin").toString("base64"),
    "x-admin-request": "1"
  };
  try {
    const empty = await request(instance.base, "/api/listings");
    assert.equal(empty.response.status, 200);
    assert.deepEqual(empty.body.listings, []);
    assert.deepEqual(empty.body.categories, []);

    const created = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        alias: "Sol",
        title: "Anuncio reservado",
        description: "Comprobación de datos privados.",
        category: "Música",
        type: "busco",
        email: "privado@example.com",
        whatsapp: "+52 55 1111 2222",
        whatsappConsent: true,
        avatar: "avatar-1"
      })
    });
    assert.equal(created.response.status, 201);
    const id = created.body.listing.id;
    assert.equal(created.body.listing.subscriptionId, undefined);

    const record = app.getData().listings.find(listing => listing.id === id);
    record.subscriptionId = "I-SECRETO123";
    record.premium = true;
    record.premiumUntil = new Date(Date.now() + 86400000).toISOString();
    record.paymentReference = "PC-ABC23";
    await app.saveStore();

    const listed = await request(instance.base, "/api/listings");
    const exposed = listed.body.listings.find(listing => listing.id === id);
    assert.equal(exposed.subscriptionId, undefined);
    assert.equal(exposed.paymentReference, undefined);

    const detail = await request(instance.base, `/api/listings/${id}`);
    assert.equal(detail.body.listing.subscriptionId, undefined);

    const adminPage = await fetch(`${instance.base}/admin`);
    assert.equal(adminPage.status, 200);
    assert.match(adminPage.headers.get("x-robots-tag") || "", /noindex/);
    assert.equal(adminPage.headers.get("x-frame-options"), "DENY");
    assert.match(adminPage.headers.get("strict-transport-security") || "", /max-age=/);
    assert.match(await adminPage.text(), /name="robots" content="noindex/);

    const hidden = await request(instance.base, `/api/admin/listings/${id}/hide`, {
      method: "POST",
      headers: auth
    });
    assert.equal(hidden.response.status, 200);

    const afterHide = await request(instance.base, "/api/listings");
    assert.deepEqual(afterHide.body.categories, []);
    assert.equal(afterHide.body.listings.some(listing => listing.id === id), false);

    const missingDetail = await request(instance.base, `/api/listings/${id}`);
    assert.equal(missingDetail.response.status, 404);

    const badReturn = await fetch(
      `${instance.base}/api/premium/return?subscription_id=${"x".repeat(200)}`,
      { redirect: "manual" }
    );
    assert.equal(badReturn.status, 302);
    assert.match(badReturn.headers.get("location") || "", /pago=pendiente/);
    await badReturn.text();
  } finally {
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("la página legal inyecta responsable y contacto sin datos en el código", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "legal-"));
  const storeFile = path.join(dir, "store.json");
  const instance = await startServer(storeFile);
  process.env.LEGAL_CONTACT_EMAIL = "legal@example.com";
  process.env.LEGAL_OPERATOR_NAME = "Estudio <b>Prueba</b>";
  process.env.LEGAL_OPERATOR_ADDRESS = "Calle Falsa 123";
  process.env.LEGAL_JURISDICTION = "los tribunales de la Ciudad de Prueba";
  process.env.LEGAL_COUNTRY = "la República de Prueba";
  try {
    const page = await fetch(`${instance.base}/privacidad`);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.equal(html.includes("{{LEGAL_"), false);
    assert.match(html, /mailto:legal@example\.com/);
    assert.match(html, /Estudio &lt;b&gt;Prueba&lt;\/b&gt;/);
    assert.equal(html.includes("Estudio <b>Prueba</b>"), false);
    assert.match(html, /Calle Falsa 123/);
    assert.match(html, /los tribunales de la Ciudad de Prueba/);
    assert.match(html, /la República de Prueba/);
    assert.match(html, /Aviso de privacidad/);
    assert.match(html, /derechos que la ley reconoce/i);

    delete process.env.LEGAL_CONTACT_EMAIL;
    process.env.PREMIUM_CONTACT_EMAIL = "premium@example.com";
    const fallback = await (await fetch(`${instance.base}/privacidad`)).text();
    assert.match(fallback, /mailto:premium@example\.com/);
    delete process.env.PREMIUM_CONTACT_EMAIL;
    const noContact = await (await fetch(`${instance.base}/privacidad`)).text();
    assert.match(noContact, /la dirección de contacto publicada en el sitio/);
  } finally {
    delete process.env.LEGAL_CONTACT_EMAIL;
    delete process.env.LEGAL_OPERATOR_NAME;
    delete process.env.LEGAL_OPERATOR_ADDRESS;
    delete process.env.LEGAL_JURISDICTION;
    delete process.env.LEGAL_COUNTRY;
    delete process.env.PREMIUM_CONTACT_EMAIL;
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("detrás de un proxy cada IP conserva su propio límite", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "proxy-"));
  const instance = await startServer(path.join(dir, "store.json"));
  const prevMax = process.env.RATE_LIMIT_MAX;
  const prevTrust = process.env.TRUST_PROXY;
  process.env.RATE_LIMIT_MAX = "2";
  process.env.TRUST_PROXY = "1";
  const payload = JSON.stringify({
    alias: "Proxy", title: "Prueba de límite por IP", description: "Comprobación del límite detrás de un proxy.",
    category: "Ilustración", type: "busco", email: "proxy@example.com",
    whatsapp: "+52 55 1111 2222", whatsappConsent: true, avatar: "avatar-1", website: ""
  });
  const send = ip => fetch(`${instance.base}/api/listings`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: payload
  });
  try {
    assert.equal((await send("203.0.113.10")).status, 201);
    assert.equal((await send("203.0.113.10")).status, 201);
    assert.equal((await send("203.0.113.10")).status, 429);
    assert.equal((await send("203.0.113.11")).status, 201);
  } finally {
    if (prevMax === undefined) delete process.env.RATE_LIMIT_MAX;
    else process.env.RATE_LIMIT_MAX = prevMax;
    if (prevTrust === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prevTrust;
    await new Promise(resolve => instance.server.close(resolve));
  }
});

test("sin credenciales de Firestore se usa el archivo local", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "firestore-fallback-"));
  const storeFile = path.join(dir, "store.json");
  const prevProject = process.env.FIRESTORE_PROJECT_ID;
  process.env.FIRESTORE_PROJECT_ID = "pinta-pruebas-sin-credenciales";
  const instance = await startServer(storeFile);
  try {
    const result = await request(instance.base, "/api/listings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        alias: "Respaldo", title: "Prueba de respaldo local", description: "Sin credenciales debe escribir en el archivo.",
        category: "Diseño", type: "busco", email: "respaldo@example.com",
        whatsapp: "+52 55 3333 4444", whatsappConsent: true, avatar: "avatar-2", website: ""
      })
    });
    assert.equal(result.response.status, 201);
    const stored = JSON.parse(await fs.readFile(storeFile, "utf8"));
    assert.equal(stored.listings.length, 1);
  } finally {
    if (prevProject === undefined) delete process.env.FIRESTORE_PROJECT_ID;
    else process.env.FIRESTORE_PROJECT_ID = prevProject;
    await new Promise(resolve => instance.server.close(resolve));
  }
});
