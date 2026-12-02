# Cola de funciones

Ejecutar estrictamente en orden. Una función permanece bloqueada hasta que tenga prueba verde y validación del tester.

## 1. Fundación del proyecto
- [x] Crear estructura, servidor Node y páginas base.
- [x] Confirmar arranque y contenido público.

## 2. Galería pública
- [x] Publicación de tarjetas y filtros.
- [x] Detalle con WhatsApp autorizado.
- [x] Estado vacío y estados de carga/error.

## 3. Publicación sin cuenta
- [x] Validación completa y avatares.
- [x] Confirmación y expiración gratuita.
- [x] Honeypot y límite básico de envíos.

## 4. Oferta premium
- [x] Modal con opción premium y continuar gratis.
- [x] Sin precios ni cobros simulados.

## 5. Vencimiento y premium
- [x] Vencimiento gratuito a 7 días.
- [x] Vencimiento premium activo y periodo posterior de 7 días.
- [x] Tarea periódica y comando manual documentados.

## 6. Reportes
- [x] Formulario y motivos.
- [x] Deduplicación por huella técnica.
- [x] Umbral de cuatro reportes y revisión humana.

## 7. Administración y privacidad
- [x] Protección con autenticación básica configurable.
- [x] Ocultar, restaurar y retirar anuncios.
- [x] Avisos legales y privacidad.

## 8. Pagos y suscripciones
- [x] Webhook firmado externo.
- [x] Activación premium solo por proveedor.
- [x] Opciones configurables sin cobro propio.

## 9. Calidad y entrega
- [x] Pruebas de publicación, filtros, vencimiento, reportes y administración.
- [x] README con instalación, despliegue y variables.

## 10. Identidad visual con frontend-design
- [x] Descargar la skill `frontend-design` en `.opencode/skills/frontend-design` y verificar su contenido.
- [x] Aplicar una identidad visual propia a las páginas públicas y al panel.
- [x] Probar regresión de API, diseño responsive, foco de teclado y movimiento reducido.
- [x] Validar con el tester y actualizar `memoria.md`.

## 11. Detalle con WhatsApp autorizado
- [x] Añadir prueba: el detalle devuelve WhatsApp solo con consentimiento y nunca expone correo; el listado sigue sin WhatsApp.
- [x] Devolver WhatsApp autorizado únicamente en `GET /api/listings/:id` y evitar el fallo del cliente si falta.
- [x] Verificar en navegador que la publicación se abre y el enlace de WhatsApp aparece solo cuando corresponde.
- [x] Validar con el tester y actualizar `memoria.md`.

## 14. Identidad "pinta conmigo" y portada minimalista
- [x] Cambiar el nombre del sitio en las tres páginas y añadir "pinta conmigo" sobre la imagen de entrada.
- [x] Hacer más lenta la apertura de las dos mitades.
- [x] Reducir el texto de inicio a una frase y mover "Sobre nosotros" a un menú superior con diálogo.
- [x] Probar regresión y navegador; validar con el tester y actualizar `memoria.md`.

## 15. Miniatura del viejo y titular con imagen sin cambiar el alto
- [x] Copiar las dos imágenes nuevas a `public/` y servirlas con MIME JPEG.
- [x] Poner la miniatura del viejo sentado junto a "pinta conmigo" y teñir la barra superior de azul.
- [x] Añadir "viejo pintando montaña" en el titular sin modificar el espacio que ocupa.
- [x] Probar regresión, altos antes/después y navegador; validar con el tester y actualizar `memoria.md`.

## 16. Recuadro de la imagen ampliado en la barra superior
- [x] Ampliar la miniatura de 34 a 72 px y subir la altura de la barra a 96 px.
- [x] Comprobar que no hay desbordamiento en escritorio ni en móvil y actualizar `memoria.md`.

## 17. Recuadro alineado a la referencia adjunta
- [x] Ampliar la miniatura a 88 px en escritorio y 72 px en móvil, con barra de 104 px.
- [x] Verificar tamaños y ausencia de desbordamiento; actualizar `memoria.md`.

## 18. Barra superior en rosado
- [x] Cambiar el fondo azul de la barra por rosado manteniendo contraste.
- [x] Verificar en navegador y actualizar `memoria.md`.

## 19. Rosado suave en la barra superior
- [x] Cambiar el rosado a un tono casi blanco y ajustar textos/borde de la miniatura para mantener contraste.
- [x] Verificar en navegador y actualizar `memoria.md`.

## 20. Tono rosado exacto de la referencia
- [x] Igualar el fondo de la barra a `#ffd6f2` manteniendo texto oscuro.
- [x] Verificar en navegador y actualizar `memoria.md`.

## 21. Miniatura a toda la altura de la barra
- [x] Ampliar la imagen a 112 px en escritorio y 88 px en móvil, sin padding vertical.
- [x] Verificar tamaños y ausencia de desbordamiento; actualizar `memoria.md`.

## 22. Cabecera con menú a la derecha de la imagen
- [x] Pasar "pinta conmigo" a una caja superior y los botones "sobre nosotros"/"publicar" debajo, todo a la derecha de la imagen.
- [x] Mantener la imagen a toda la altura de la barra y verificar escritorio/móvil; actualizar `memoria.md`.

## 23. Imagen de fondo en el titular
- [x] Usar `hero-old-man-mountain.jpg` como fondo del titular y retirar la miniatura frontal.
- [x] Mantener el alto del bloque, comprobar legibilidad y actualizar `memoria.md`.

## 24. Cambiar el retrato superior por el viejo pintando montaña
- [x] Usar `hero-old-man-mountain.jpg` en la cabecera de las tres páginas y retirar el retrato anterior.
- [x] Verificar carga, encuadre y ausencia de desbordamiento; actualizar `memoria.md`.

## 25. Zoom sobre el viejo en la cabecera
- [x] Aplicar zoom y encuadre al retrato de la cabecera para centrar al viejo y recortar la escena.
- [x] Verificar que no desborda y actualizar `memoria.md`.

## 26. Encuadre del viejo como la referencia
- [x] Ampliar el recuadro a 150 px y bajar el zoom a 1.25x para mostrar al viejo con algo de escena.
- [x] Verificar escritorio/móvil y actualizar `memoria.md`.

## 27. Imagen definitiva "señor pintando"
- [x] Copiar `señor pintando.jpg` a `public/senor-pintando.jpg` y usarla en las tres cabeceras.
- [x] Ajustar el recuadro a su proporción, sin zoom adicional, y verificar; actualizar `memoria.md`.

## 28. Fondo de flores en la caja "pinta conmigo"
- [x] Copiar `flores.jpg` a `public/flores.jpg` y usarla como fondo de la caja del título con velo claro.
- [x] Verificar legibilidad, carga y ausencia de desbordamiento; actualizar `memoria.md`.

## 29. Retirar el fondo de flores
- [x] Devolver la caja "pinta conmigo" a fondo blanco y eliminar la copia pública de `flores.jpg`.
- [x] Verificar en navegador y actualizar `memoria.md`.

## 30. Franja degradada en la cabecera de las tarjetas
- [x] Añadir una franja azul claro que se desvanece a blanco detrás del avatar de cada publicación.
- [x] Verificar en navegador y actualizar `memoria.md`.

## 31. Degradado azul desde la esquina superior derecha de la barra
- [x] Mezclar azul claro en la esquina superior derecha con el fondo rosado mediante degradado radial.
- [x] Verificar en navegador y actualizar `memoria.md`.

## 32. Imagen del viejo pintando dentro del formulario de publicación
- [x] Añadir `hero-old-man-mountain.jpg` como columna lateral del formulario de publicar en escritorio y como franja superior en móvil.
- [x] Verificar que la imagen se ve, no tapa campos y no desborda; actualizar `memoria.md`.

## 33. Menú de intención antes del formulario
- [x] Al pulsar "publicar", abrir un menú con "Buscar trabajo" u "Ofrecer trabajo" antes del formulario.
- [x] Preseleccionar el tipo y ajustar el título del formulario según la opción.
- [x] Verificar el flujo completo en navegador y actualizar `memoria.md`.

## 34. Imagen "viejo pintando viejo" en Sobre nosotros
- [x] Copiar `viejo pintando viejo.jpg` a `public/` y usarla como columna lateral del diálogo "Sobre nosotros".
- [x] Verificar escritorio y móvil, sin desbordamiento, y actualizar `memoria.md`.

## 35. Oferta de trabajo sin Premium y con fecha de borrado
- [x] Al elegir "Ofrecer trabajo", ir directo al formulario sin pasar por Premium.
- [x] Añadir un campo de fecha (máximo un mes) que fija el borrado automático de la publicación.
- [x] Validar la fecha en el servidor y probar los casos válidos e inválidos; actualizar `memoria.md`.

## 36. Imagen de chica en el diálogo de continuar
- [x] Copiar `imagen de chica.jpg` a `public/` y usarla como columna lateral del diálogo "Elige cómo continuar".
- [x] Verificar escritorio y móvil, sin desbordamiento, y actualizar `memoria.md`.

## 37. Imagen de chica como fondo completo
- [x] Usar `imagen-de-chica.jpg` como fondo del diálogo "Elige cómo continuar", con proporción igual a la imagen para que se vea completa.
- [x] Verificar escritorio y móvil, legibilidad, sin desbordamiento, y actualizar `memoria.md`.

## 12. PayPal como proveedor externo
- [x] Usuario crea la app en Sandbox y entrega Client ID/Secret; guardados en `.env` (no versionado).
- [x] Implementar `/api/payments/paypal`: verificar la firma con la API de PayPal y traducir `ACTIVATED`/`CANCELLED`/`SUSPENDED`/`EXPIRED` a eventos internos.
- [x] Activar la carga de `.env` en `npm start` y documentar las variables.
- [x] Pruebas de activación, cancelación y firma inválida con la API de PayPal simulada.
- [x] Crear por API el producto y el plan de 2.00 USD mensuales: `PROD-3X308736982676444` / `P-5DP30863DT7686142NMGKFMI`, guardados en `.env`. Las credenciales son de la app **Live**, no Sandbox.
- [x] Vincular el pago a una publicación: `POST /api/premium/checkout` guarda un borrador privado y crea la suscripción con `custom_id`; `GET /api/premium/return` la verifica y publica. El webhook queda como respaldo.
- [x] Mostrar el precio y el botón de pago Premium en la interfaz.
- [ ] Usuario crea el webhook en PayPal y entrega Webhook ID y URL pública HTTPS.
- [ ] Configurar `PUBLIC_BASE_URL` con túnel o dominio y probar de extremo a extremo.
- [x] Conectar el enlace de donación en `DONATION_URL`; el pie de página muestra «Donar».
- [ ] Validar con el tester y actualizar `memoria.md`.

## 13. Portada con imagen que se parte por la mitad
- [x] Copiar la imagen del usuario a `public/intro.webp` y servirla con MIME `image/webp`.
- [x] Mostrarla antes de la portada y separar dos mitades con `clip-path` al 50 % exacto.
- [x] Abrir la página automáticamente, con salida por clic/teclado y respeto a `prefers-reduced-motion`.
- [x] Probar regresión de API, HTTP de la imagen y ausencia de errores; validar con el tester y actualizar `memoria.md`.

## 38. Premium manual por correo
- [x] CTA `Pedir Premium por correo` con asunto y mensaje pregrabados desde `PREMIUM_CONTACT_EMAIL`, en el diálogo y en el detalle del anuncio.
- [x] Acciones de administración `Dar Premium 30 días` y `Quitar Premium` con autenticación básica.
- [x] Vencimiento automático con `premiumUntil` y eliminación 7 días después del vencimiento.
- [x] Pruebas: `node --test` 8/8, incluida activación manual, vencimiento y retirada; UI y consola verificadas.
- [x] Configurar el correo real de contacto (guardado solo en `.env`).
- [x] Contraseña del panel cambiada desde la inicial (verificada: nueva 200, antigua 401).

## 39. Enlace de pago dentro del formulario
- [x] El formulario de «Busco trabajo» muestra la elección Gratis por 7 días o Premium antes de publicar.
- [x] Al elegir Premium aparece el enlace «Pagar con PayPal» desde `PREMIUM_PAYMENT_URL` y la casilla «Ya realicé el pago».
- [x] Sin la casilla marcada no se envía; con ella, el anuncio queda con `premiumRequested` pendiente y el panel muestra «Pidió Premium · confirma el pago».
- [x] Se retiró el diálogo posterior a la publicación; el correo queda solo como opción para destacar anuncios ya publicados.
- [x] Pruebas: `node --test` 9/9 y flujo real en el navegador (aviso sin pago, enlace correcto, publicación pendiente).
- [x] Contraseña del panel cambiada desde la inicial (verificada: nueva 200, antigua 401).

## 40. Avatares Premium, apodo visible y beneficios
- [x] Seis avatares exclusivos con marco dorado, bloqueados con candado hasta elegir Premium.
- [x] El servidor rechaza avatares Premium si la publicación no declara Premium pagado.
- [x] El apodo aparece junto al símbolo en la tarjeta y en la parte superior del detalle; se retiró «Publicado por».
- [x] Al elegir Premium se muestra la lista de beneficios (primero en la galería, etiqueta, avatares y apodo destacado).
- [x] El detalle de anuncios sin Premium muestra «Paga y destaca este post»; si ya pidió Premium, avisa que está pendiente.
- [x] Pruebas: `node --test` 10/10, flujo real en navegador con avatar Premium, tarjeta/detalle y consola sin errores.
- [x] Contraseña del panel cambiada desde la inicial (verificada: nueva 200, antigua 401).

## 41. Orden y color de las acciones del anuncio
- [x] El detalle muestra primero «Contactar por WhatsApp» y luego «Reportar».
- [x] La promoción «Paga y destaca este post» queda al final, en una tarjeta dorada con botón sólido para diferenciarla del contacto y el reporte.
- [x] El formulario de reporte se abre justo debajo de sus botones y la promoción permanece al final.
- [x] Pruebas: `node --test` 10/10 y verificación en navegador del orden, color y consola sin errores.
- [x] Contraseña del panel cambiada desde la inicial (verificada: nueva 200, antigua 401).

## 42. Pie de página con los colores de la cabecera
- [x] El pie usa el mismo fondo rosa con degradado azul que la barra superior.
- [x] «Privacidad y términos» y «Donar» se muestran como botones resaltados, compactos y en la misma fila; Donar usa el azul de acento.
- [x] «Donar» sigue oculto si `DONATION_URL` está vacío.
- [x] Pruebas: verificación en navegador del fondo, botones y ausencia de desbordamiento; `node --test` 10/10.
- [x] Contraseña del panel cambiada desde la inicial (verificada: nueva 200, antigua 401).

## 43. Avatares con iconos de Game-icons.net
- [x] Sustituidos los emojis por 14 SVG de `public/icons/` (8 gratuitos y 6 Premium).
- [x] Iconos adaptados sin fondo negro y con el color de tinta del sitio.
- [x] La tarjeta, el detalle y el selector usan los mismos SVG; los Premium siguen bloqueados hasta elegir Premium.
- [x] Atribución CC BY 3.0 añadida en «Privacidad y términos» y en el README.
- [x] Pruebas: `node --test` 10/10, 14 iconos cargados en el navegador y consola sin errores.
- [x] Contraseña del panel cambiada desde la inicial (verificada: nueva 200, antigua 401).

## 44. Avatares Premium de personajes
- [x] Los Premium ahora son Rey, Mago, Guerrero, León, Búho y Grifo, tomados de los iconos descargados y del paquete de animales.
- [x] Se usan el rey (`tarot-11-justice`) y el mago (`tarot-09-the-hermit`) descargados por el usuario, más el guerrero (`dwarf-face`) y tres criaturas del paquete.
- [x] Los Premium se ven muy superiores: ficha dorada de 54 px con icono de 36 px, doble marco y estrella al desbloquear; 34 px en tarjeta y 64 px con icono de 48 px en el detalle.
- [x] Atribución CC BY 3.0 ampliada a Caro Asercion.
- [x] Pruebas: `node --test` 10/10; navegador con 14/14 iconos cargados, Premium de 54 px y detalle de 64 px, sin errores ni desbordamiento.
- [x] Contraseña del panel cambiada desde la inicial (verificada: nueva 200, antigua 401).

## 45. Buscador y enlaces permanentes
- [x] Buscador por texto en la galería: título, descripción, alias, categoría y tipo, sin distinguir mayúsculas ni acentos.
- [x] La búsqueda se sincroniza con `?q=` y se combina con los filtros de tipo y categoría; hay mensaje propio cuando no hay resultados.
- [x] Cada anuncio activo tiene una URL propia `/anuncio/:id` con `<title>`, descripción y metadatos Open Graph/canonical.
- [x] Al abrir un anuncio se actualiza la URL; al cerrarlo se vuelve al directorio y atrás/adelante abren o cierran el detalle.
- [x] Un enlace vencido o inexistente responde 404 con un aviso y enlace de vuelta.
- [x] Controles reordenados: «Busco trabajo» y «Ofrezco trabajo» en la misma fila, con el buscador debajo y la categoría arriba a la derecha; en móvil, «Todos» arriba y los dos tipos en dos columnas.
- [x] Pruebas: `node --test` 12/12; navegador con búsqueda «goku», URL `?q=goku`, enlace permanente, recarga directa, atrás/adelante, cinco anchos (360–1200 px) sin desbordamiento y consola sin errores.

## 46. Borrado propio con correo y clave
- [x] Al publicar se puede elegir una clave de 6 a 10 letras o números para borrar el anuncio después.
- [x] El servidor guarda solo un hash scrypt con sal; la clave nunca se guarda en claro ni aparece en la API pública.
- [x] «Quitar anuncio» en el pie de página: correo + clave, vista previa de los anuncios encontrados y confirmación antes de borrar.
- [x] El borrado elimina el anuncio, su correo y sus reportes/avisos asociados; los anuncios sin clave solo puede retirarlos el administrador.
- [x] Límite de intentos y respuesta genérica cuando el correo o la clave no coinciden.
- [x] Tras la revisión: límite real por IP y por correo, scrypt señuelo cuando el correo no existe, aviso si hay suscripción PayPal activa y títulos largos sin desbordamiento.
- [x] Pruebas: `node --test` 14/14; navegador con publicación real, vista previa, clave incorrecta, borrado definitivo, móvil a 375 px sin desbordamiento y consola sin errores.
- [x] Contraseña del panel cambiada desde la inicial (verificada: nueva 200, antigua 401).

## 47. Referencia de pago Premium
- [x] Al elegir Premium, el formulario genera una referencia `PC-XXXXX` (sin caracteres ambiguos) y la muestra antes de pagar, con botón «Copiar».
- [x] El servidor exige la referencia solo cuando la publicación es Premium pagada, valida el formato, rechaza duplicados y la guarda con el anuncio pendiente.
- [x] La referencia no aparece en la API pública, en el detalle ni en el HTML del anuncio; sí en el mensaje de confirmación y en el panel privado.
- [x] El panel muestra la referencia de cada solicitud, permite copiarla y buscar por referencia, título, alias o correo.
- [x] Si la referencia ya existe, el formulario genera otra automáticamente y muestra el aviso.
- [x] Pruebas: `node --test` 15/15; navegador con referencia generada y válida, publicación pendiente, aviso con la referencia, panel con búsqueda por referencia, duplicado regenerado, móvil a 320–375 px sin desbordamiento y consola sin errores.
- [x] Contraseña del panel cambiada desde la inicial (verificada: nueva 200, antigua 401).

## 48. Borrado definitivo desde el panel
- [x] Nueva acción `purge` en `/api/admin/listings/:id/purge`, solo con autenticación de administrador.
- [x] Elimina el anuncio del almacén y sus reportes y avisos asociados, aunque no tenga reportes o ya esté retirado.
- [x] Botón rojo «Eliminar definitivamente» en cada tarjeta del panel, con confirmación que indica el título y advierte de la suscripción de PayPal.
- [x] Cancelar la confirmación no borra nada; un id inexistente responde 404 y sin sesión responde 401.
- [x] Pruebas: `node --test` 16/16; navegador con dos anuncios, cancelación sin cambios, confirmación con borrado y recarga, panel a 320 px sin desbordamiento y consola sin errores.

## 49. Revisión de seguridad y cierre de brechas
- [x] Cabeceras en todas las respuestas: CSP (script-src 'self'), HSTS, X-Frame-Options: DENY, Referrer-Policy: no-referrer, Permissions-Policy, 
osniff, Cross-Origin-Opener-Policy y X-Permitted-Cross-Domain-Policies. /admin añade 
oindex, nofollow.
- [x] Panel protegido contra CSRF con Basic Auth + cabecera x-admin-request: 1 + validación de mismo origen; sin la cabecera responde 403 y no ejecuta la acción.
- [x] Límite de intentos fallidos de acceso al panel por IP (ADMIN_AUTH_MAX).
- [x] El cuerpo de las peticiones se lee por bytes (no por texto concatenado) y se limita a 100 KB; JSON inválido 400, demasiado grande 413 y Content-Type incorrecto 415.
- [x] La API pública ya no expone subscriptionId; las categorías solo salen de anuncios activos; los anuncios ocultos no aparecen en el detalle.
- [x] El retorno de PayPal valida el identificador de suscripción y aplica límite por IP para no abusar de la API externa.
- [x] Las llamadas a PayPal y al webhook de correo tienen tiempo máximo (10 s y 8 s).
- [x] El almacén se escribe de forma atómica (.tmp + rename) y se normaliza al cargar: un JSON corrupto o con arrays inválidos no tumba el servidor.
- [x] El HTML del anuncio se genera con reemplazos por función para que un título con $ no altere la plantilla.
- [x] El panel pasa de script incrustado a public/admin.js para cumplir la CSP.
- [x] Pruebas: 
ode --test 18/18 (nuevo caso: almacén corrupto, subscriptionId/referencia ocultos, categorías solo activas, 404 tras ocultar, cabeceras del panel y retorno de PayPal inválido); navegador con la web y el panel sin errores de CSP, tarjeta escapada y botón de purga presente.

## 50. Términos de uso y aviso de privacidad ampliados
- [x] /privacidad ampliada con 18 secciones: aceptación, alcance, elegibilidad, responsabilidad de quien publica y licencia, contenido prohibido, moderación y retirada de derechos, WhatsApp y terceros, Premium/pagos/donaciones, propiedad intelectual, aviso de privacidad (datos, finalidades, bases legales, conservación, encargados, seguridad, derechos, menores y cookies), disponibilidad, limitación de responsabilidad, indemnidad, ley aplicable, cambios, contacto y disposiciones generales.
- [x] Se conservan los derechos irrenunciables de consumidores y titulares de datos: la página advierte que ninguna cláusula busca limitarlos y que prevalece la norma obligatoria.
- [x] Responsable, domicilio, jurisdicción y correo legal se inyectan desde LEGAL_OPERATOR_NAME, LEGAL_OPERATOR_ADDRESS, LEGAL_JURISDICTION y LEGAL_CONTACT_EMAIL (con PREMIUM_CONTACT_EMAIL como respaldo). No hay correo ni domicilio real en el HTML versionado.
- [x] Los valores inyectados se escapan; si no hay correo válido, se usa un texto genérico en lugar de un mailto: roto.
- [x] Índice de contenido con anclas, estilos para listas, subtítulos y avisos, y pie con vuelta al directorio.
- [x] Pruebas: 
ode --test 19/19 (nuevo caso: sustitución de marcadores, escape de HTML, respaldo de correo y texto genérico sin contacto).

## 51. Pie de página fijo
- [x] <footer> con position: sticky; bottom: 0 y z-index: 20: permanece visible mientras se recorre la galería y vuelve a su posición natural al llegar al final.
- [x] main conserva 72 px de relleno inferior, así que la última tarjeta queda por encima del pie y no se pierde contenido.
- [x] Sombra superior sutil para separar el pie del contenido y padding-bottom con env(safe-area-inset-bottom) para móviles con gesto o notch.
- [x] scroll-padding-bottom: 110px para que el foco del teclado y los enlaces con ancla no queden ocultos detrás del pie.
- [x] Se mantiene lex-wrap: a 320 px los tres botones se reparten en dos filas dentro del pie, sin desbordar.
- [x] Pruebas: 
ode --test 19/19; navegador con 60 anuncios a 320×582: pie fijo abajo al inicio y a mitad, botones clicables, 0 superposición al llegar al final (72 px de hueco), sin desbordamiento horizontal, diálogo «Quitar anuncio» por encima del pie y consola sin errores.

## 52. Despliegue público en Render con Firestore
- [x] Repositorio público elkinsantiagobravo122-blip/pinta-conmigo con el código (sin .env, sin data/store.json, sin claves).
- [x] Servicio pinta-conmigo en Render, plan Free, región Oregón, Node 22, build 
pm install, arranque 
pm start, auto-deploy en main.
- [x] Variables cargadas en Render por API: admin, PayPal live, Premium, donaciones y contacto; ninguna en el repositorio.
- [x] Almacén migrado a Firestore (pinta-conmigo, base default) con cuenta de servicio pinta-store y rol oles.datastore.user; escritura por lotes y solo de documentos modificados.
- [x] Sin credenciales de Firestore el servidor sigue usando STORE_FILE; las pruebas locales no tocan la nube.
- [x] TRUST_PROXY=1 y clientIp() para que los límites por IP funcionen detrás del proxy (última IP de X-Forwarded-For).
- [x] engines.node = 22.x para que --env-file-if-exists exista en Render.
- [x] Se corrigió la subida de public/icons/*.svg, que faltaba y provocaba 404 en los avatares.
- [x] Pruebas: 
ode --test 21/21; Firestore real verificado (alta, recarga desde la nube y borrado); en producción, publicación, listado, borrado y persistencia tras reiniciar el servicio; HTTPS, CSP, HSTS y /privacidad sin marcadores.
