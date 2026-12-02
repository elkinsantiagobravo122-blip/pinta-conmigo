# pinta conmigo

Directorio web minimalista para artistas digitales, construido con HTML, CSS, JavaScript y Node.js sin dependencias.

## Instalación

Requisitos: Node.js 18 o posterior.

```powershell
cd "C:\Users\Administrator\Desktop\p´royecto namber uan"
Copy-Item .env.example .env
npm start
```

Abre `http://localhost:3000`.

`npm start` carga `.env` automáticamente (`--env-file-if-exists`). Las variables también se pueden pasar directamente en PowerShell. No hagas commit de `.env`.

## Despliegue

Producción actual: **https://pinta-conmigo.onrender.com** (Render, plan Free, región Oregón), desde el repositorio público `elkinsantiagobravo122-blip/pinta-conmigo`.

- Servicio: `srv-dc7jokh7lnhs73bvn270`, build `npm install`, arranque `npm start`, Node 22 (`engines` en `package.json`).
- El plan Free no tiene disco persistente, así que el almacén vive en **Firestore** (`FIRESTORE_PROJECT_ID=pinta-conmigo`, base `default`) mediante la API REST y una cuenta de servicio con rol `roles/datastore.user`. Sin esas variables el servidor vuelve al archivo JSON local.
- El plan Free duerme la instancia tras unos 15 minutos sin tráfico; la primera petición tarda en despertar. Los datos no se pierden porque están en Firestore.
- `TRUST_PROXY=1` hace que los límites de intentos usen la IP real del visitante y no la del proxy.
- Un `git push` a `main` despliega automáticamente. Las variables se cargan en Render, nunca en el repositorio.

## Variables

| Variable | Uso |
|---|---|
| `PORT` | Puerto HTTP; por defecto 3000 |
| `STORE_FILE` | Archivo JSON persistente; por defecto `data/store.json` |
| `TRUST_PROXY` | `1` detrás de un proxy (Render, Cloud Run, túnel) para tomar la IP reenviada en los límites |
| `FIRESTORE_PROJECT_ID` | Proyecto de Firestore; si se define junto a las credenciales, sustituye al archivo JSON |
| `FIRESTORE_DATABASE_ID` | Base de datos de Firestore; por defecto `default` |
| `GOOGLE_SERVICE_ACCOUNT_JSON_BASE64` | Credenciales de cuenta de servicio en base64 (recomendado para Render) |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Credenciales de cuenta de servicio como JSON en una línea |
| `ADMIN_PASSWORD` | Contraseña básica del panel `/admin`; obligatoria para usarlo |
| `ADMIN_EMAIL` | Correo del administrador; no se publica |
| `REPORT_DEDUPE_SECRET` | Secreto estable para huellas únicas de reportes |
| `PAYMENT_WEBHOOK_SECRET` | Secreto HMAC-SHA256 del proveedor de suscripciones |
| `PAYPAL_CLIENT_ID` | Client ID de la app de PayPal |
| `PAYPAL_CLIENT_SECRET` | Secret de la app; no se publica |
| `PAYPAL_MODE` | `sandbox` o `live` |
| `PAYPAL_WEBHOOK_ID` | ID del webhook creado en PayPal |
| `PAYPAL_PLAN_ID` | ID del plan de suscripción |
| `PAYPAL_PRODUCT_ID` | ID del producto de PayPal |
| `PUBLIC_BASE_URL` | URL pública HTTPS para volver de PayPal; sin ella el pago Premium no se ofrece |
| `PREMIUM_PRICE_LABEL` | Texto del precio mostrado; por defecto `2 USD al mes` |
| `PREMIUM_CONTACT_EMAIL` | Correo para pedir Premium a mano; vacío = Premium no se ofrece |
| `PREMIUM_PAYMENT_URL` | Enlace de pago mostrado dentro del formulario (por ejemplo `https://paypal.me/usuario/2USD`) |
| `PREMIUM_PAGE_URL` | Enlace externo configurable para obtener Premium |
| `DONATION_URL` | Enlace externo configurable para donaciones |
| `EMAIL_WEBHOOK_URL` | Endpoint opcional de proveedor de correo |
| `EMAIL_WEBHOOK_SECRET` | Secreto opcional para firmar solicitudes de correo |
| `LEGAL_CONTACT_EMAIL` | Correo para derechos, retiradas y notificaciones legales; si falta usa `PREMIUM_CONTACT_EMAIL` |
| `LEGAL_OPERATOR_NAME` | Nombre o razón social del responsable en el aviso de privacidad |
| `LEGAL_OPERATOR_ADDRESS` | Domicilio del responsable para el aviso de privacidad |
| `LEGAL_JURISDICTION` | Tribunales o ciudad para la cláusula de ley aplicable |
| `LEGAL_COUNTRY` | País cuya legislación rige los términos; por defecto México |
| `RATE_LIMIT_MAX` | Envíos generales por IP cada 10 minutos; por defecto 12 |
| `DELETE_RATE_LIMIT_MAX` | Intentos de borrado por IP y por correo cada 10 minutos; por defecto 10 |
| `REPORT_RATE_LIMIT_MAX` | Reportes por IP cada 10 minutos; por defecto 12 |
| `ADMIN_AUTH_MAX` | Intentos fallidos de acceso al panel por IP cada 10 minutos; por defecto 20 |
| `PREMIUM_RETURN_MAX` | Retornos de PayPal por IP cada 10 minutos; por defecto 30 |

Nunca uses credenciales predeterminadas en producción. Para administración HTTP usa una contraseña fuerte y coloca el servidor detrás de HTTPS.

## Términos y privacidad

- `/privacidad` reúne los términos de uso y el aviso de privacidad: aceptación, elegibilidad, responsabilidad de quien publica, contenido prohibido, moderación y retirada, WhatsApp, Premium y pagos, propiedad intelectual, datos personales y derechos, disponibilidad, limitación de responsabilidad, indemnidad, ley aplicable, cambios y contacto.
- El responsable, el domicilio, la jurisdicción, el país y el correo legal se inyectan desde `LEGAL_OPERATOR_NAME`, `LEGAL_OPERATOR_ADDRESS`, `LEGAL_JURISDICTION`, `LEGAL_COUNTRY` y `LEGAL_CONTACT_EMAIL`; si faltan, la página usa textos genéricos y, para el correo, `PREMIUM_CONTACT_EMAIL`. No hay datos personales del operador escritos en el HTML.
- Antes de publicar el sitio con tu nombre real, completa esas variables y revisa el texto con un abogado de tu país: esta página reduce riesgos, pero no sustituye asesoría legal ni garantiza que una cláusula sea válida en toda jurisdicción.

## Seguridad

- Todas las respuestas incluyen CSP estricta (`script-src 'self'`), `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `nosniff` y HSTS. El panel añade `noindex`.
- El cuerpo de las peticiones se lee por bytes y se rechaza a partir de 100 KB; los webhooks admiten hasta 200 KB.
- Las peticiones de escritura exigen `Content-Type: application/json` y devuelven `415` si no lo son.
- El panel exige Basic Auth, la cabecera `x-admin-request: 1` y mismo origen; así se bloquea CSRF incluso con la sesión abierta.
- Límite de intentos para publicar, borrar, reportar, volver de PayPal y entrar al panel.
- Las llamadas a PayPal y al webhook de correo tienen tiempo máximo; el almacén se escribe de forma atómica (`.tmp` + rename) para no corromperse si el proceso cae.
- La API pública nunca devuelve correo, WhatsApp sin autorización, hash/sal de la clave, referencia de pago ni identificador de suscripción.

## Publicación y vencimiento

- Las publicaciones gratuitas vencen exactamente siete días después de `createdAt`.
- La tarea interna elimina de la galería los anuncios expirados cada hora.
- Para ejecutarla manualmente o mediante cron:

```powershell
npm run expire
```

Ejemplo de Cron/Task Scheduler: ejecutar `npm run expire` cada hora. Los datos deben usar el mismo `STORE_FILE` que el servidor.

## Búsqueda y enlaces permanentes

- `GET /api/listings?q=texto` busca en título, descripción, alias, categoría y tipo, sin distinguir mayúsculas ni acentos. Se puede combinar con `type` y `category`.
- La galería sincroniza la búsqueda con `?q=` para que el enlace se pueda compartir y sobreviva a una recarga.
- Cada anuncio activo tiene una URL propia `/anuncio/:id` con `<title>`, descripción, `canonical` y metadatos Open Graph.
- Al abrir un anuncio se actualiza la URL; al cerrarlo se vuelve al directorio. Los botones atrás/adelante del navegador abren o cierran el detalle.
- Un enlace vencido o inexistente responde `404` con un aviso y un enlace para volver al directorio.

## Borrado propio

- Al publicar se puede elegir una clave de 6 a 10 letras o números. Es opcional, pero sin ella solo el administrador puede retirar el anuncio.
- El servidor guarda solo un hash scrypt con sal; la clave nunca se guarda en claro ni se devuelve en la API pública.
- El botón «Quitar anuncio» del pie abre un formulario con correo y clave. Primero muestra los anuncios encontrados y solo borra tras confirmar.
- El borrado elimina el anuncio, su correo y los reportes/avisos asociados. No se puede deshacer.
- Los intentos fallidos tienen límite por IP y por correo, y reciben una respuesta genérica para no revelar si un correo existe.

## Referencia de pago Premium

- Al elegir Premium, el formulario genera una referencia tipo `PC-7K3M9` y la muestra antes de pagar, con botón para copiarla.
- La persona debe pegarla en la nota del pago de PayPal. Si no puede añadirla, se acepta el comprobante por correo.
- La referencia se guarda con el anuncio pendiente y el servidor exige que sea válida y única. No se usa como contraseña ni se muestra en la API pública.
- En el panel privado, cada solicitud Premium muestra su referencia y hay un buscador por referencia, título, alias o correo. El administrador verifica el pago en PayPal y pulsa «Dar Premium 30 días».

## Reportes

Cuatro reportes válidos marcan una publicación para revisión, sin ocultarla ni retirarla automáticamente. Reportes repetidos desde la misma dirección IP y anuncio se deduplican mediante una huella HMAC. La huella no conserva el dato original de IP.

No se envía correo si faltan `ADMIN_EMAIL`, `EMAIL_WEBHOOK_URL` o si el proveedor rechaza el envío. El reporte permanece disponible en el panel privado.

## Administración

`/admin` usa Basic Auth con usuario `admin` y `ADMIN_PASSWORD`.
Configura `ADMIN_PASSWORD` antes de iniciar. Sin ella, las rutas administrativas responden que falta la configuración.

Cada publicación del panel ofrece estas acciones, tenga o no reportes:

- **Ocultar / Restaurar**: la retira o la devuelve al directorio sin borrar datos.
- **Retirar**: la saca del directorio y su enlace `/anuncio/:id` responde `404`; el registro sigue guardado.
- **Eliminar definitivamente**: borra el anuncio del almacén junto con sus reportes y avisos. Pide confirmación y no se puede deshacer. Si tenía una suscripción de PayPal activa, hay que cancelarla también en PayPal.
- **Dar / Quitar Premium 30 días**: activa o desactiva el destacado manual.

## Pagos premium

No hay cobros ni datos de tarjetas en esta aplicación. Premium está preparado para activarse por un webhook externo firmado.

Formato del encabezado: `x-webhook-signature` con HMAC-SHA256 del cuerpo usando `PAYMENT_WEBHOOK_SECRET`.

Eventos aceptados:

```json
{"type":"subscription.active","subscriptionId":"sub_1","listingId":"listing_1","endsAt":"2026-12-31T00:00:00.000Z"}
```

```json
{"type":"subscription.ended","subscriptionId":"sub_1","endsAt":"2026-11-30T00:00:00.000Z"}
```

Define precios solamente en el proveedor externo. Comisiones, impuestos y requisitos legales dependen del proveedor y del país.

### PayPal

El adaptador vive en `POST /api/payments/paypal`. Verifica la firma con la API oficial de PayPal (`/v1/notifications/verify-webhook-signature`) y traduce:

| Evento PayPal | Evento interno |
|---|---|
| `BILLING.SUBSCRIPTION.ACTIVATED` | `subscription.active` |
| `BILLING.SUBSCRIPTION.CANCELLED` | `subscription.ended` |
| `BILLING.SUBSCRIPTION.SUSPENDED` | `subscription.ended` |
| `BILLING.SUBSCRIPTION.EXPIRED` | `subscription.ended` |

- El `custom_id` de la suscripción se usa como `listingId` para activar Premium en esa publicación.
- La URL pública del webhook debe apuntar a `https://tu-dominio/api/payments/paypal`.
- Requiere `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` y `PAYPAL_WEBHOOK_ID`; sin ellos responde `503`.
- Con firma inválida responde `401` y no modifica nada.
- Sin URL pública HTTPS el webhook real no puede probarse todavía.

### Plan de suscripción creado (Live)

| Dato | Valor |
|---|---|
| Producto | `PROD-3X308736982676444` |
| Plan | `P-5DP30863DT7686142NMGKFMI` |
| Precio | 2.00 USD mensuales |
| Estado | ACTIVE |
| Enlace de pago | `https://www.paypal.com/webapps/billing/plans/subscribe?plan_id=P-5DP30863DT7686142NMGKFMI` |

Las credenciales guardadas en `.env` pertenecen a la app **Live** (producción), no a Sandbox: los cobros son reales. PayPal no permite añadir `custom_id` a ese enlace; para vincular el pago con una publicación hay que crear la suscripción desde el servidor (`POST /v1/billing/subscriptions` con `custom_id`) y redirigir al enlace de aprobación.

### Flujo de pago (opción B: pagar y publicar)

1. La persona elige Premium, llena el formulario y se envía a `POST /api/premium/checkout`.
2. El servidor valida los datos, guarda un borrador privado durante 24 h y crea la suscripción en PayPal con `custom_id` igual al token del borrador.
3. El navegador va al enlace de aprobación de PayPal.
4. Al volver, `GET /api/premium/return` consulta la suscripción: solo si está `ACTIVE` crea la publicación Premium y elimina el borrador.
5. Si la persona cierra el navegador, el webhook `BILLING.SUBSCRIPTION.ACTIVATED` crea la publicación igualmente.
6. Sin `PUBLIC_BASE_URL` el pago responde `503`; con datos inválidos, `422`. Los borradores nunca se exponen en la API pública.

### Premium manual por correo (sin webhook ni HTTPS)

Alternativa más simple, sin coste y sin depender de PayPal automático:

1. Configura `PREMIUM_CONTACT_EMAIL` y `PREMIUM_PAYMENT_URL`, y reinicia.
2. Al publicar **“Busco trabajo”**, el formulario muestra la elección **Gratis por 7 días** o **Premium**. Al elegir Premium aparece una lista de beneficios, el enlace **“Pagar con PayPal”** con el precio y se desbloquean **6 avatares exclusivos**.
3. La persona paga, marca **“Ya realicé el pago”** y envía el formulario. El anuncio se publica con la marca `premiumRequested` pendiente de confirmar.
4. En `/admin` verás **“Pidió Premium · confirma el pago”**. Al comprobarlo, pulsas **“Dar Premium 30 días”**.
5. La publicación pasa a mostrarse primero con la etiqueta Premium, el apodo junto al avatar y un marco dorado si usa un avatar Premium. Vence sola al llegar `premiumUntil`.
6. **“Quitar Premium”** lo desactiva al instante. Siete días después del vencimiento el anuncio se elimina si no se renueva.

El detalle de cada anuncio sin Premium muestra **“Paga y destaca este post”** para quien quiera destacar uno ya publicado. Los avatares Premium se validan en el servidor: sin la opción Premium pagada, la publicación se rechaza. No necesita `PUBLIC_BASE_URL`, webhook ni Cloud Run. El panel usa `ADMIN_PASSWORD` con autenticación básica; cámbiala antes de publicar el sitio.

### Donaciones

Con `DONATION_URL` configurado (por ejemplo `https://paypal.me/pintaconmigo227`), el pie de página muestra el enlace **“Donar”**. Si la variable está vacía, el enlace no aparece.

## Datos privados

El correo y WhatsApp se conservan solo mientras la publicación está activa. Al vencer o retirarla deben revisarse y eliminarse datos privados del almacenamiento. Los reportes conservan motivo, explicación y huella hasta revisión humana.

## Pruebas

```powershell
npm test
```

## Créditos de iconos

Los 14 avatares (`public/icons/avatar-1.svg` … `avatar-14.svg`) provienen de [Game-icons.net](https://game-icons.net), obra de Lorc, Delapouite, Caro Asercion y colaboradores, bajo licencia [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Se adaptaron quitando el fondo negro y aplicando el color de tinta del sitio (`#17203a`). Los Premium usan los personajes Rey y Mago de Caro Asercion, el Guerrero de Delapouite, y el León, Búho y Grifo de Lorc y Delapouite.
