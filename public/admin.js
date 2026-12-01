const esc = value => String(value ?? "").replace(/[&<>"']/g, c => (
  { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]
));
const adminHeaders = { "cache-control": "no-cache", "x-admin-request": "1" };
let adminData = { listings: [], reports: [] };

function premiumLabel(listing) {
  if (listing.premium && listing.premiumUntil) {
    return `Premium hasta ${new Date(listing.premiumUntil).toLocaleDateString("es-MX")}`;
  }
  if (listing.premium) return "Premium activo";
  if (listing.premiumEndedAt) {
    return `Premium terminó el ${new Date(listing.premiumEndedAt).toLocaleDateString("es-MX")}`;
  }
  if (listing.premiumRequested) return "Pidió Premium · confirma el pago";
  return "Sin Premium";
}

function renderListings() {
  const query = document.querySelector("#adminSearch").value.trim().toLowerCase();
  const compactQuery = query.replace(/[^a-z0-9]/g, "");
  const listings = adminData.listings.filter(listing => {
    if (!query) return true;
    const haystack = [listing.paymentReference, listing.title, listing.alias, listing.email, listing.id]
      .join(" ").toLowerCase();
    return haystack.includes(query) || haystack.replace(/[^a-z0-9]/g, "").includes(compactQuery);
  });
  document.querySelector("#adminListings").innerHTML = listings.map(listing => {
    const reports = adminData.reports.filter(r => r.listingId === listing.id);
    const reference = listing.paymentReference
      ? `<p class="admin-reference">Referencia de pago: <code>${esc(listing.paymentReference)}</code> <button type="button" data-copy="${esc(listing.paymentReference)}">Copiar</button></p>`
      : listing.premiumRequested
        ? '<p class="admin-reference">Solicitud Premium sin referencia (anterior).</p>'
        : "";
    return `<article class="card"><strong>${esc(listing.status)}</strong> <em>${esc(premiumLabel(listing))}</em><h2>${esc(listing.title)}</h2>${reference}<p>${esc(listing.description)}</p><p>Alias: ${esc(listing.alias)}<br>Correo: ${esc(listing.email)}<br>WhatsApp: ${esc(listing.whatsapp)}</p><p>${reports.length} reporte(s)</p><div class="detail-actions"><button data-action="premium" data-id="${esc(listing.id)}">Dar Premium 30 días</button><button data-action="unpremium" data-id="${esc(listing.id)}">Quitar Premium</button><button data-action="hide" data-id="${esc(listing.id)}">Ocultar</button><button data-action="restore" data-id="${esc(listing.id)}">Restaurar</button><button data-action="remove" data-id="${esc(listing.id)}">Retirar</button><button class="admin-purge" data-action="purge" data-id="${esc(listing.id)}">Eliminar definitivamente</button></div></article>`;
  }).join("") || `<div class="empty">${query ? "No hay anuncios que coincidan." : "No hay publicaciones."}</div>`;
}

async function load() {
  const status = document.querySelector("#adminStatus");
  try {
    const response = await fetch("/api/admin/listings", { headers: adminHeaders });
    if (!response.ok) {
      const body = await response.json();
      status.textContent = body.error + (body.missing ? " — Falta: " + body.missing.join(", ") : "");
      return;
    }
    adminData = await response.json();
    renderListings();
  } catch {
    status.textContent = "No se pudo acceder al panel.";
  }
}

document.querySelector("#adminSearch").addEventListener("input", renderListings);
document.querySelector("#adminReload").addEventListener("click", load);
document.querySelector("#adminListings").addEventListener("click", async event => {
  const copyButton = event.target.closest("button[data-copy]");
  if (copyButton) {
    try {
      await navigator.clipboard.writeText(copyButton.dataset.copy);
      copyButton.textContent = "Copiada";
    } catch {
      copyButton.textContent = "Copia manual";
    }
    window.setTimeout(() => { copyButton.textContent = "Copiar"; }, 1600);
    return;
  }
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  if (button.dataset.action === "purge") {
    const title = button.closest(".card")?.querySelector("h2")?.textContent || "esta publicación";
    if (!window.confirm(`¿Eliminar definitivamente «${title}»? Se borrarán también sus reportes y avisos. Si tenía una suscripción de PayPal activa, cancélala en PayPal. Esta acción no se puede deshacer.`)) return;
  }
  const options = { method: "POST", headers: { ...adminHeaders } };
  if (button.dataset.action === "premium") {
    options.headers["content-type"] = "application/json";
    options.body = JSON.stringify({ days: 30 });
  }
  const response = await fetch(`/api/admin/listings/${button.dataset.id}/${button.dataset.action}`, options);
  if (response.ok) load();
  else document.querySelector("#adminStatus").textContent = "No se pudo aplicar la acción.";
});
load();
