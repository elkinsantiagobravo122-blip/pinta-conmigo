const freeAvatars = ["Luna","Estrella","Sol","Flor","Diamante","Destello","Ola","Pluma"];
const premiumAvatars = ["Rey","Mago","Guerrero","León","Búho","Grifo"];
const avatars = [...freeAvatars, ...premiumAvatars];
const premiumAvatarStart = freeAvatars.length;
let currentFilters = { type:"", category:"", q:"" };
let premiumState = { available:false, price:"2 USD al mes", contact:"", paymentUrl:"" };

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value ?? "";
  return div.innerHTML;
}

async function api(path, options = {}) {
  const response = await fetch(path, { headers:{ "content-type":"application/json" }, ...options });
  let body = {};
  try { body = await response.json(); } catch {}
  if (!response.ok) {
    const error = new Error(body.error || "Ocurrió un error.");
    error.errors = body.errors || {};
    throw error;
  }
  return body;
}

function avatarIndex(value) {
  return Number(String(value).replace("avatar-", "")) - 1;
}

function avatarMarkup(value) {
  const index = avatarIndex(value);
  const safe = Number.isInteger(index) && index >= 0 && index < avatars.length ? index : 0;
  return `<img class="avatar-icon" src="/icons/avatar-${safe + 1}.svg" alt="" width="28" height="28">`;
}

function avatarOption(index, { premium = false } = {}) {
  const number = index + 1;
  return `<label class="avatar-option${premium ? " avatar-option-premium is-locked" : ""}" title="${escapeHtml(avatars[index])}">
    <input type="radio" name="avatar" value="avatar-${number}" ${number === 1 ? "checked" : ""}${premium ? " disabled" : ""}>
    <span>${avatarMarkup(`avatar-${number}`)}</span>
  </label>`;
}

function isPremiumAvatar(value) {
  const index = avatarIndex(value);
  return Number.isInteger(index) && index >= premiumAvatarStart;
}

function avatarClass(value, extra = "") {
  return `avatar${isPremiumAvatar(value) ? " avatar-premium-mark" : ""}${extra ? ` ${extra}` : ""}`;
}

async function loadGallery() {
  const gallery = document.querySelector("#gallery");
  gallery.innerHTML = '<div class="empty">Cargando publicaciones…</div>';
  try {
    const params = new URLSearchParams();
    if (currentFilters.type) params.set("type", currentFilters.type);
    if (currentFilters.category) params.set("category", currentFilters.category);
    if (currentFilters.q) params.set("q", currentFilters.q);
    const data = await api(`/api/listings?${params}`);
    premiumState = {
      available: Boolean(data.premiumAvailable),
      price: data.premiumPrice || "2 USD al mes",
      contact: data.premiumContact || "",
      paymentUrl: data.premiumPaymentUrl || ""
    };
    if (document.querySelector("#premiumField")) syncPublishOptions();
    const donateLink = document.querySelector("#donateLink");
    if (donateLink) {
      const donationUrl = typeof data.donationUrl === "string" ? data.donationUrl : "";
      donateLink.hidden = !donationUrl;
      if (donationUrl) donateLink.href = donationUrl;
    }
    const select = document.querySelector("#categoryFilter");
    const selected = select.value;
    select.innerHTML = '<option value="">Todas</option>' +
      data.categories.map(c => `<option>${escapeHtml(c)}</option>`).join("");
    select.value = selected;

    if (!data.listings.length) {
      const hasFilters = Boolean(currentFilters.type || currentFilters.category || currentFilters.q);
      gallery.innerHTML = hasFilters
        ? '<div class="empty"><div><strong>No encontramos anuncios con esos filtros.</strong><br>Prueba con otra palabra o quita los filtros.</div></div>'
        : '<div class="empty"><div><strong>No hay publicaciones todavía.</strong><br>Sé la primera persona en publicar.</div></div>';
      return;
    }
    gallery.innerHTML = data.listings.map(listing => `
      <article class="card card-${listing.type}" tabindex="0" data-id="${escapeHtml(listing.id)}">
        <div class="card-head">
          <div class="card-identity">
            <div class="${avatarClass(listing.avatar)}">${avatarMarkup(listing.avatar)}</div>
            <span class="card-alias">${escapeHtml(listing.alias)}</span>
          </div>
          ${listing.premium ? '<span class="badge">Premium</span>' : ""}
        </div>
        <h2>${escapeHtml(listing.title)}</h2>
        <p>${escapeHtml(listing.description)}</p>
        <div class="card-meta">
          <span>${escapeHtml(listing.category)}</span>
          <span class="type-label">${listing.type === "busco" ? "Busco trabajo" : "Ofrezco trabajo"}</span>
        </div>
      </article>`).join("");
  } catch {
    gallery.innerHTML = '<div class="empty">No pudimos cargar las publicaciones. Inténtalo de nuevo.</div>';
  }
}

let detailReturnUrl = "/";
let currentListingId = "";
function openDetail(id, { push = true } = {}) {
  api(`/api/listings/${encodeURIComponent(id)}`).then(({listing}) => {
    const whatsappUrl = listing.whatsappConsent && listing.whatsapp
      ? `https://wa.me/${listing.whatsapp.replace(/\D/g,"")}?text=${encodeURIComponent("Hola, vi tu publicación: " + listing.title)}`
      : "";
    document.querySelector("#detailContent").innerHTML = `
      <form method="dialog"><button class="modal-close" aria-label="Cerrar">×</button></form>
      <div class="detail-head">
        <div class="${avatarClass(listing.avatar, "avatar-detail")}">${avatarMarkup(listing.avatar)}</div>
        <div class="detail-identity">
          <p class="detail-alias">${escapeHtml(listing.alias)}</p>
          ${listing.premium ? '<span class="badge">Premium</span>' : ""}
        </div>
      </div>
      <p class="detail-meta"><span>${escapeHtml(listing.category)}</span><span>${listing.type === "busco" ? "Busco trabajo" : "Ofrezco trabajo"}</span></p>
      <h2>${escapeHtml(listing.title)}</h2>
      <p>${escapeHtml(listing.description)}</p>
      <div class="detail-actions">
        ${whatsappUrl ? `<a href="${whatsappUrl}" target="_blank" rel="noopener">Contactar por WhatsApp</a>` : ""}
        <button id="showReport">Reportar</button>
      </div>
      <form class="report-form" id="reportForm" hidden>
        <label>Motivo
          <select name="reason" required>
            <option value="">Selecciona</option>
            <option value="spam">Spam</option>
            <option value="estafa">Posible estafa</option>
            <option value="contenido-ilegal">Contenido ilegal</option>
            <option value="acoso">Acoso</option>
            <option value="otro">Otro</option>
          </select>
        </label>
        <label>Explicación opcional
          <textarea name="explanation" maxlength="1000" rows="3"></textarea>
        </label>
        <button class="button" type="submit">Enviar reporte</button>
      </form>
      ${listing.premiumRequested && !listing.premium ? '<p class="field-hint">Premium pendiente de confirmación. Te avisaremos cuando esté activo.</p>' : ""}
      ${premiumState.contact && !listing.premium && !listing.premiumRequested ? `
        <div class="detail-premium">
          <strong>¿Quieres que este anuncio destaque?</strong>
          <p>Con Premium aparece primero, lleva etiqueta y tu apodo junto a un avatar exclusivo.</p>
          <a class="premium-cta" href="${escapeHtml(premiumMailto(listing.title))}">Paga y destaca este post</a>
        </div>` : ""}`;
    const dialog = document.querySelector("#detailDialog");
    currentListingId = listing.id;
    if (!dialog.open) dialog.showModal();
    if (push) {
      detailReturnUrl = `${location.pathname}${location.search}`;
      history.pushState({ listingId: listing.id, returnUrl: detailReturnUrl }, "", `/anuncio/${encodeURIComponent(listing.id)}`);
    } else {
      detailReturnUrl = history.state?.returnUrl || "/";
    }
    document.querySelector("#showReport").addEventListener("click", () => {
      document.querySelector("#reportForm").hidden = false;
    });
    document.querySelector("#reportForm").addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.currentTarget;
      try {
        await api(`/api/listings/${listing.id}/reports`, {
          method:"POST",
          body:JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        form.innerHTML = "<p>Reporte enviado para revisión.</p>";
      } catch (error) {
        form.insertAdjacentHTML("beforeend", `<p role="alert">${escapeHtml(error.message)}</p>`);
      }
    });
  }).catch(() => alert("No pudimos abrir esta publicación."));
}

document.querySelector("#gallery").addEventListener("click", event => {
  const card = event.target.closest(".card");
  if (card) openDetail(card.dataset.id);
});
document.querySelector("#gallery").addEventListener("keydown", event => {
  if ((event.key === "Enter" || event.key === " ") && event.target.closest(".card")) {
    event.preventDefault(); openDetail(event.target.closest(".card").dataset.id);
  }
});
document.querySelector("#typeFilters").addEventListener("click", event => {
  if (!event.target.dataset.type && event.target.dataset.type !== "") return;
  document.querySelectorAll("#typeFilters button").forEach(button => button.classList.remove("active"));
  event.target.classList.add("active");
  currentFilters.type = event.target.dataset.type;
  loadGallery();
});
document.querySelector("#categoryFilter").addEventListener("change", event => {
  currentFilters.category = event.target.value;
  loadGallery();
});

const detailDialog = document.querySelector("#detailDialog");
detailDialog.addEventListener("close", () => {
  if (location.pathname.startsWith("/anuncio/")) {
    history.replaceState({}, "", detailReturnUrl || "/");
  }
  currentListingId = "";
});
window.addEventListener("popstate", () => {
  const match = location.pathname.match(/^\/anuncio\/([^/]+)$/);
  if (match) {
    let id = "";
    try { id = decodeURIComponent(match[1]); } catch { id = ""; }
    if (id && (id !== currentListingId || !detailDialog.open)) openDetail(id, { push:false });
  } else if (detailDialog.open) {
    detailDialog.close();
  }
});

document.querySelector("#avatars").innerHTML =
  freeAvatars.map((_, index) => avatarOption(index)).join("") +
  `<div class="avatar-premium-group">
    <span class="avatar-premium-label" id="premiumAvatarLabel">Avatares Premium · personajes exclusivos</span>
    <div class="avatar-premium-list">
      ${premiumAvatars.map((_, i) => avatarOption(premiumAvatarStart + i, { premium: true })).join("")}
    </div>
  </div>`;

document.querySelector("#openPublish").addEventListener("click", () => {
  document.querySelector("#typeDialog").showModal();
});

function toDateInput(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function syncExpiryField() {
  const form = document.querySelector("#publishForm");
  const field = document.querySelector("#expiryField");
  const input = form.elements.expiresAt;
  const isOffer = form.elements.type.value === "ofrezco";
  field.hidden = !isOffer;
  input.required = isOffer;
  if (!isOffer) {
    input.value = "";
    return;
  }
  const min = new Date();
  min.setDate(min.getDate() + 1);
  const max = new Date();
  max.setDate(max.getDate() + 30);
  input.min = toDateInput(min);
  input.max = toDateInput(max);
  if (!input.value || input.value < input.min || input.value > input.max) {
    input.value = toDateInput(max);
  }
}

document.querySelectorAll("#typeDialog .choice").forEach(button => {
  button.addEventListener("click", () => {
    const type = button.dataset.type;
    const form = document.querySelector("#publishForm");
    form.elements.type.value = type;
    document.querySelector("#publishTitle").textContent = type === "ofrezco"
      ? "Cuéntanos qué ofreces"
      : "Cuéntanos qué buscas";
    document.querySelector("#typeDialog").close();
    startPublish();
  });
});

function premiumMailto(title = "") {
  const subject = "Quiero Premium en pinta conmigo";
  const body = `Hola, quiero activar Premium (${premiumState.price}) en pinta conmigo.`
    + (title ? `\n\nPublicación: ${title}` : "")
    + "\n\nMi nombre o alias: ";
  return `mailto:${premiumState.contact}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function syncAvatarOptions() {
  const form = document.querySelector("#publishForm");
  const isPremium = form.elements.type.value === "busco"
    && form.elements.premiumOption.value === "premium";
  const group = document.querySelector(".avatar-premium-group");
  if (group) group.hidden = form.elements.type.value === "ofrezco";
  document.querySelectorAll(".avatar-option-premium").forEach(label => {
    const input = label.querySelector("input");
    input.disabled = !isPremium;
    label.classList.toggle("is-locked", !isPremium);
  });
  const hint = document.querySelector("#premiumAvatarLabel");
  if (hint) {
    hint.textContent = isPremium
      ? "Avatares Premium incluidos"
      : "Avatares Premium · elige Premium para usarlos";
  }
  if (!isPremium && isPremiumAvatar(form.elements.avatar.value)) {
    form.querySelector("input[name='avatar'][value='avatar-1']").checked = true;
  }
}

function syncPremiumPayBox() {
  const form = document.querySelector("#publishForm");
  const isPremium = form.elements.premiumOption.value === "premium";
  document.querySelector("#premiumPayBox").hidden = !isPremium;
  if (isPremium) ensurePaymentReference();
  document.querySelector("#publishSubmit").textContent = isPremium
    ? `Publicar Premium · ${premiumState.price}`
    : form.elements.type.value === "ofrezco"
      ? "Publicar con fecha de borrado"
      : "Publicar por 7 días";
  syncAvatarOptions();
}

const paymentReferenceChars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function ensurePaymentReference() {
  const input = document.querySelector("#paymentReferenceInput");
  if (!input) return "";
  if (!input.value) {
    const bytes = new Uint8Array(5);
    crypto.getRandomValues(bytes);
    input.value = "PC-" + Array.from(bytes, byte => paymentReferenceChars[byte % paymentReferenceChars.length]).join("");
  }
  const label = document.querySelector("#paymentReferenceValue");
  if (label) label.textContent = input.value;
  return input.value;
}

document.querySelector("#copyPaymentReference").addEventListener("click", async event => {
  const code = ensurePaymentReference();
  const button = event.currentTarget;
  let copied = false;
  try {
    await navigator.clipboard.writeText(code);
    copied = true;
  } catch {}
  if (!copied) {
    const helper = document.createElement("textarea");
    helper.value = code;
    helper.setAttribute("readonly", "");
    helper.className = "clipboard-helper";
    document.body.appendChild(helper);
    helper.select();
    try { copied = document.execCommand("copy"); } catch { copied = false; }
    helper.remove();
  }
  button.textContent = copied ? "Copiada" : "Copia manual";
  window.setTimeout(() => { button.textContent = "Copiar"; }, 1600);
});

function syncPublishOptions() {
  const form = document.querySelector("#publishForm");
  const type = form.elements.type.value;
  document.querySelector("#premiumField").hidden = type !== "busco";
  if (type !== "busco") form.elements.premiumOption.value = "free";
  const label = document.querySelector("#premiumPriceLabel");
  if (label) label.textContent = premiumState.price;
  const link = document.querySelector("#premiumPayLink");
  if (link) {
    const url = premiumState.paymentUrl || (premiumState.contact ? premiumMailto() : "");
    link.hidden = !url;
    if (url) link.href = url;
    link.textContent = premiumState.paymentUrl
      ? "Pagar con PayPal"
      : "Pedir enlace de pago por correo";
  }
  syncPremiumPayBox();
  syncExpiryField();
}

function startPublish() {
  syncPublishOptions();
  document.querySelector("#publishDialog").showModal();
}

document.querySelector("#publishForm").elements.type.addEventListener("change", syncPublishOptions);
document.querySelectorAll("#publishForm input[name='premiumOption']").forEach(input => {
  input.addEventListener("change", syncPremiumPayBox);
});
document.querySelector("#openAbout").addEventListener("click", () => {
  document.querySelector("#aboutDialog").showModal();
});

document.querySelector("#publishForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const premiumChosen = form.elements.type.value === "busco"
    && form.elements.premiumOption.value === "premium";
  if (premiumChosen) ensurePaymentReference();
  const body = Object.fromEntries(new FormData(form));
  body.whatsappConsent = form.elements.whatsappConsent.checked;
  const errorsBox = document.querySelector("#formErrors");
  const submit = document.querySelector("#publishSubmit");
  if (premiumChosen && !form.elements.premiumPaid.checked) {
    errorsBox.textContent = "Primero realiza el pago y marca «Ya realicé el pago».";
    return;
  }
  body.premiumRequested = premiumChosen;
  body.premiumPaid = premiumChosen && form.elements.premiumPaid.checked;
  errorsBox.textContent = "Enviando…";
  submit.disabled = true;
  try {
    const result = await api("/api/listings", { method:"POST", body:JSON.stringify(body) });
    form.reset();
    document.querySelector("#publishDialog").close();
    syncPublishOptions();
    alert(result.message || "Publicación creada.");
    await loadGallery();
  } catch (error) {
    if (error.errors.paymentReference && /ya está en uso/.test(error.errors.paymentReference)) {
      const input = document.querySelector("#paymentReferenceInput");
      if (input) {
        input.value = "";
        ensurePaymentReference();
      }
    }
    const fieldErrors = Object.values(error.errors);
    errorsBox.textContent = fieldErrors.length ? fieldErrors.join(" ") : error.message;
  } finally {
    submit.disabled = false;
  }
});

const removeDialog = document.querySelector("#removeDialog");
const removeForm = document.querySelector("#removeForm");
const removeResult = document.querySelector("#removeResult");
const removeErrors = document.querySelector("#removeErrors");
let removeCredentials = null;

document.querySelector("#openRemove").addEventListener("click", () => {
  removeForm.reset();
  removeErrors.textContent = "";
  removeResult.hidden = true;
  removeResult.innerHTML = "";
  removeCredentials = null;
  removeDialog.showModal();
});

removeForm.addEventListener("submit", async event => {
  event.preventDefault();
  const email = removeForm.elements.email.value.trim();
  const key = removeForm.elements.key.value.trim();
  removeErrors.textContent = "";
  removeResult.hidden = true;
  removeResult.innerHTML = "";
  removeCredentials = null;
  if (!email || !key) {
    removeErrors.textContent = "Escribe tu correo y tu clave.";
    return;
  }
  const submit = removeForm.querySelector("button[type='submit']");
  submit.disabled = true;
  try {
    const result = await api("/api/listings/remove", {
      method:"POST",
      body:JSON.stringify({ email, key })
    });
    removeCredentials = { email, key };
    removeResult.innerHTML = `
      <p><strong>${result.count === 1 ? "Encontramos 1 anuncio:" : `Encontramos ${result.count} anuncios:`}</strong></p>
      <ul class="remove-list">
        ${result.listings.map(l => `<li><span>${escapeHtml(l.title)}</span><small>${l.status === "active" ? "Visible" : "No visible"}</small></li>`).join("")}
      </ul>
      <p class="field-hint">Se eliminarán definitivamente, junto con tu correo. Esta acción no se puede deshacer.</p>
      ${result.subscriptionActive ? '<p class="remove-warning">Tu Premium se cobra automáticamente en PayPal. Cancela la suscripción allí para dejar de pagar.</p>' : ""}
      <button type="button" class="button button-danger full-button" id="confirmRemove">Borrar definitivamente</button>`;
    removeResult.hidden = false;
  } catch (error) {
    removeErrors.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

removeResult.addEventListener("click", async event => {
  if (event.target.id !== "confirmRemove" || !removeCredentials) return;
  const button = event.target;
  button.disabled = true;
  try {
    const result = await api("/api/listings/remove", {
      method:"POST",
      body:JSON.stringify({ ...removeCredentials, confirm:true })
    });
    removeDialog.close();
    removeCredentials = null;
    alert(result.message || "Anuncio eliminado.");
    await loadGallery();
  } catch (error) {
    removeErrors.textContent = error.message;
    button.disabled = false;
  }
});

const searchInput = document.querySelector("#searchInput");
if (searchInput) {
  const initialQuery = new URLSearchParams(location.search).get("q") || "";
  searchInput.value = initialQuery;
  currentFilters.q = initialQuery.trim().slice(0, 80);
  let searchTimer = 0;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      currentFilters.q = searchInput.value.trim().slice(0, 80);
      const url = new URL(location.href);
      if (currentFilters.q) url.searchParams.set("q", currentFilters.q);
      else url.searchParams.delete("q");
      if (location.pathname === "/" || location.pathname === "/publicar") {
        history.replaceState({}, "", url);
      }
      loadGallery();
    }, 250);
  });
}

const paymentNotice = new URLSearchParams(window.location.search).get("pago");
if (paymentNotice) {
  const messages = {
    ok: "Pago recibido. Tu publicación Premium ya está visible.",
    cancelado: "Pago cancelado. No se cobró nada.",
    pendiente: "PayPal todavía no confirma el pago. La publicación se activará cuando se apruebe.",
    revisar: "Recibimos el pago, pero falta confirmar la publicación. Escríbenos para terminarla."
  };
  alert(messages[paymentNotice] || "Estado del pago actualizado.");
  window.history.replaceState({}, "", window.location.pathname);
}

loadGallery();

function openDeepLink() {
  const match = location.pathname.match(/^\/anuncio\/([^/]+)$/);
  if (!match) return;
  let id = "";
  try { id = decodeURIComponent(match[1]); } catch { id = ""; }
  if (id) openDetail(id, { push:false });
}
if (document.querySelector("#intro")) {
  window.addEventListener("intro:finished", openDeepLink, { once:true });
} else {
  openDeepLink();
}

(function introSequence() {
  const intro = document.querySelector("#intro");
  if (!intro) return;
  let opened = false;
  let finished = false;
  document.body.classList.add("intro-active");
  function finish() {
    if (finished) return;
    finished = true;
    intro.remove();
    document.body.classList.remove("intro-active");
    window.dispatchEvent(new Event("intro:finished"));
  }
  function open() {
    if (opened) return;
    opened = true;
    intro.classList.add("is-open");
    intro.addEventListener("transitionend", finish, { once:true });
    window.setTimeout(finish, 2000);
  }
  window.setTimeout(open, 1500);
  intro.addEventListener("click", open);
  window.addEventListener("keydown", open, { once:true });
})();
