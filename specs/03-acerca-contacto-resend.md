# SPEC 03 — Página Acerca de y formulario de contacto con Resend

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 02
> **Date:** 2026-11-28
> **Objective:** Portar `references/templates/home-about/about.jsx` a la ruta `/acerca`, idéntico al template, y hacer que su formulario de contacto envíe un correo real al equipo mediante Resend.

---

## Por qué existe esta spec

La SPEC 02 portó el home y dejó fuera `about.jsx` (Acerca de + contacto) y su enlace en el nav. Esta spec cierra ese hueco.

El template simula el envío: valida en cliente y muestra la terminal de éxito sin red. Aquí el envío pasa a ser real, con Resend desde el servidor. El template no define estados de carga ni de error, así que esta spec los añade con el mínimo cambio visual.

Estado actual relevante:

- `components/nav.tsx` tiene Inicio, Biblioteca y Salón de la Fama (escritorio y panel móvil). Falta "Acerca de".
- `components/home/reveal-observer.tsx` ya implementa la animación `.reveal` (con `prefers-reduced-motion`). Se reutiliza.
- `app/globals.css` ya tiene `.field`, `.field label`, `.field input`, `.btn`, `.btn.xl`, `.kicker`, `.reveal`, `.fade-in` y `@keyframes caret`. No tiene ninguna clase de about/contacto ni `@keyframes shake` / `pxblink`.
- `package.json` no incluye `resend`.
- `.gitignore` ignora `.env*`.

## Scope

**In:**

- Nueva ruta `/acerca` (`app/acerca/page.tsx`, Server Component) con la estructura y el copy exactos del template, en este orden:
  - Hero: kicker "▸ ACERCA DE", título "ACERCA DE ARCADE VAULT", párrafo de misión.
  - Fila de 3 highlights (HEART magenta, BROWSER cyan, PLANT green) con sus iconos SVG pixel inline.
  - Divisor `.about-divider` con 24 píxeles animados.
  - Sección contacto: intro (kicker "▸ CONTACTO", "CONTÁCTANOS", subtítulo, 3 tips con LED) y formulario.
- Formulario de contacto como componente cliente con campos NOMBRE, CORREO ELECTRÓNICO y MENSAJE, placeholders del template y botón "▶  ENVIAR MENSAJE".
- Validación en cliente como el template: si algún campo está vacío tras `trim()`, animación `shake` de 400 ms y no se envía.
- `maxLength` en inputs: nombre 80, email 254, mensaje 2000.
- Campo honeypot `website` oculto (fuera de pantalla, `tabIndex={-1}`, `autoComplete="off"`, `aria-hidden`).
- Envío mediante Server Action `sendContactMessage` en `app/acerca/actions.ts`.
- Validación en servidor: campos obligatorios, formato de email, longitudes máximas (80 / 254 / 2000).
- Honeypot relleno: la acción devuelve éxito sin enviar correo.
- Un único correo al equipo vía Resend:
  - `to`: `CONTACT_TO_EMAIL`.
  - `from`: `CONTACT_FROM_EMAIL`, o `Arcade Vault <onboarding@resend.dev>` si no está definida.
  - `replyTo`: correo introducido por el usuario.
  - `subject`: `[Arcade Vault] Mensaje de <nombre>`.
  - Cuerpo en `html` (temático arcade, estilos inline, valores escapados) y en `text` (versión plana).
- Estado de carga: botón deshabilitado con texto "▶  TRANSMITIENDO…" e inputs deshabilitados mientras la acción está pendiente.
- Estado de éxito: terminal `.terminal-success` del template con "GRACIAS, <NOMBRE EN MAYÚSCULAS>." y botón "ENVIAR OTRO MENSAJE" que limpia el formulario.
- Estado de error: mensaje inline encima del botón (`role="alert"`, color magenta). El formulario conserva los datos y permite reintentar.
- Enlace "Acerca de" en el nav, tras Salón de la Fama, en escritorio y panel móvil. Activo solo en `/acerca`.
- Port a `app/globals.css` de los bloques about/contacto desde `references/templates/home-about/styles.css` (líneas ~1068–1180), conservando nombres de clase, solo si no existen.
- Bloque `@media (prefers-reduced-motion: reduce)` que desactiva `pxblink`, `shake` y el `caret` de la terminal en `/acerca`.
- Dependencia `resend` en `package.json`.
- `.env.example` versionado con `RESEND_API_KEY`, `CONTACT_TO_EMAIL` y `CONTACT_FROM_EMAIL`; excepción `!.env.example` en `.gitignore`.
- Revisión visual y responsive con `/frontend-design` (CLAUDE.md).

**Out of scope (para futuras specs):**

- Correo de confirmación al usuario.
- Rate limiting por IP o captcha.
- Plantillas con React Email.
- Guardar mensajes en base de datos o en `localStorage`.
- Verificación de dominio en Resend (tarea de configuración, no de código).
- Cambios en home, biblioteca, detalle, reproductor, auth o salón más allá del nav.
- Tests automatizados.

## Data model

```ts
// lib/contact.ts — compartido por cliente y servidor (sin secretos)
export const CONTACT_LIMITS = { name: 80, email: 254, msg: 2000 } as const;

export interface ContactInput {
  name: string;
  email: string;
  msg: string;
  website: string; // honeypot, debe llegar vacío
}

export type ContactResult =
  | { ok: true; name: string }      // name ya recortado, para la terminal
  | { ok: false; error: string };   // texto listo para mostrar
```

```ts
// app/acerca/actions.ts
"use server";
export async function sendContactMessage(input: ContactInput): Promise<ContactResult>;
```

Variables de entorno (solo servidor, nunca con prefijo `NEXT_PUBLIC_`):

```bash
# .env.example
RESEND_API_KEY=
CONTACT_TO_EMAIL=
CONTACT_FROM_EMAIL="Arcade Vault <onboarding@resend.dev>"
```

Mensajes de error (texto exacto):

- Campos vacíos: `COMPLETA TODOS LOS CAMPOS.`
- Email inválido: `CORREO ELECTRÓNICO NO VÁLIDO.`
- Longitud excedida: `MENSAJE DEMASIADO LARGO.`
- Falta `RESEND_API_KEY` o `CONTACT_TO_EMAIL`, o Resend devuelve error: `NO PUDIMOS ENVIAR EL MENSAJE. INTÉNTALO MÁS TARDE.`

Convenciones:

- Validación de email: regex simple `^[^\s@]+@[^\s@]+\.[^\s@]+$`. No se busca cumplir el RFC completo.
- Todos los valores interpolados en el HTML del correo pasan por una función `escapeHtml` (`& < > " '`). Los saltos de línea del mensaje se convierten en `<br>` después de escapar.
- El error real de Resend se registra con `console.error` en el servidor y nunca se envía al cliente.
- Correo HTML: fondo `#0a0a0f`, títulos cyan `#00f5ff`, acentos magenta `#ff2bd6`, fuente monospace, todo con estilos inline y layout en `<table>`.

## Implementation plan

Antes del paso 1: leer en `node_modules/next/dist/docs/` las guías de Server Actions / `use server`, `useActionState` o formularios, y `cacheComponents`. Las APIs de Next 16 difieren del conocimiento previo.

1. **Dependencia y entorno.** `npm install resend`. Crear `.env.example` con las 3 variables vacías (sin correos reales). Añadir `!.env.example` a `.gitignore`. Crear `.env.local` (ignorado) con `CONTACT_TO_EMAIL` = correo del dueño de la cuenta Resend y `RESEND_API_KEY` vacío; el usuario pega la key él mismo. Verificación: `git status` muestra `.env.example` como nuevo y no muestra `.env.local`.
2. **Estilos.** Portar a `app/globals.css` los bloques `.about`, `.about-hero`, `.about-title`, `.about-mission`, `.highlight-row`, `.highlight`, `.hl-*`, `.about-divider`, `.div-bar`, `.div-pixels`, `.about-contact`, `.contact-*`, `.tip*`, `.terminal-success`, `.term-*`, `.dot`, `.line`, `.prompt`, `.caret`, `@keyframes shake` y `@keyframes pxblink`, y sus `@media`. Comparar antes con lo existente (`.btn`, `.reveal`, `.field`) y no duplicar. Añadir el bloque reduced-motion. Añadir estilos del honeypot (`.hp-field`) y del error inline (`.form-error`). Verificación: `npm run build` pasa.
3. **Tipos compartidos.** Crear `lib/contact.ts` con `CONTACT_LIMITS`, `ContactInput` y `ContactResult`. Verificación: `npx tsc --noEmit` pasa.
4. **Server Action.** Crear `app/acerca/actions.ts` con `sendContactMessage`: honeypot, validación, lectura de variables, construcción de `html` y `text` escapados, llamada a `resend.emails.send` y mapeo a `ContactResult`. Verificación: `npx tsc --noEmit` pasa.
5. **Iconos.** Crear `components/about/highlight-icon.tsx` con los SVG HEART, BROWSER y PLANT del template. Verificación: tipado correcto.
6. **Formulario.** Crear `components/about/contact-form.tsx` (client): estado del formulario, shake en cliente, llamada a `sendContactMessage` dentro de una transición, estados carga / éxito / error, terminal de éxito y reset. Verificación: tipado correcto.
7. **Página.** Crear `app/acerca/page.tsx` con hero, highlights, divisor, sección contacto y `<RevealObserver />` de `components/home/reveal-observer.tsx`. Incluir `metadata` con título "Acerca de · Arcade Vault". Verificación: `/acerca` renderiza igual que el template.
8. **Nav.** En `components/nav.tsx` añadir "Acerca de" (`/acerca`) tras Salón de la Fama en escritorio y panel móvil, con su estado activo. Verificación: el enlace aparece y se marca activo solo en `/acerca`.
9. **Pulido.** Revisar responsive (375 px, 768 px, 1280 px) con `/frontend-design`. Probar un envío real con `.env.local` configurado. Correr `npm run lint` y `npm run build`.

## Acceptance criteria

- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores y lista la ruta `/acerca`.
- [ ] `package.json` incluye `resend` en `dependencies`.
- [ ] `.env.example` está versionado con `RESEND_API_KEY`, `CONTACT_TO_EMAIL` y `CONTACT_FROM_EMAIL`; `.env.local` sigue ignorado.
- [ ] `/acerca` muestra "ACERCA DE ARCADE VAULT", el párrafo de misión y 3 highlights con los textos del template.
- [ ] `/acerca` muestra el divisor con 24 píxeles y la sección "CONTÁCTANOS" con los 3 tips.
- [ ] El nav muestra "Acerca de" tras "Salón de la Fama" en escritorio y en el panel móvil.
- [ ] En `/acerca` solo "Acerca de" está activo en el nav; en `/` no está activo.
- [ ] Enviar con algún campo vacío hace shake del formulario y no hace ninguna petición de red.
- [ ] Los inputs no aceptan más de 80 / 254 / 2000 caracteres.
- [ ] Durante el envío el botón muestra "▶  TRANSMITIENDO…" y está deshabilitado.
- [ ] Con variables válidas, enviar el formulario entrega un correo en `CONTACT_TO_EMAIL` con asunto `[Arcade Vault] Mensaje de <nombre>`.
- [ ] Responder ese correo desde el cliente de correo dirige la respuesta al email del usuario (reply-to).
- [ ] El correo recibido tiene versión HTML con fondo oscuro y versión de texto plano.
- [ ] Un mensaje con `<script>alert(1)</script>` llega al correo como texto visible, no como HTML ejecutado.
- [ ] Tras el éxito se ve la terminal con "GRACIAS, <NOMBRE EN MAYÚSCULAS>."; "ENVIAR OTRO MENSAJE" vuelve al formulario vacío.
- [ ] Sin `RESEND_API_KEY` en el entorno, enviar muestra "NO PUDIMOS ENVIAR EL MENSAJE. INTÉNTALO MÁS TARDE." encima del botón y los campos conservan su contenido.
- [ ] Llamar a la acción con `website` no vacío devuelve éxito y no envía correo.
- [ ] La API key no aparece en ningún archivo bajo `.next/static` tras `npm run build`.
- [ ] Al hacer scroll, `.about-divider` y `.about-contact` pasan a visibles al entrar en pantalla.
- [ ] Con `prefers-reduced-motion: reduce` emulado, todo es visible sin scroll y los píxeles del divisor no parpadean.
- [ ] A 375 px de ancho no hay scroll horizontal en `/acerca` y el grid de contacto queda en una columna.
- [ ] La consola del navegador no muestra errores ni warnings de hidratación en `/acerca`.

## Decisions

- **Sí:** ruta `/acerca`. Coherente con `/biblioteca` y `/salon`.
- **No:** `/about`. Rompe la convención de rutas en español.
- **Sí:** Server Action. Sin endpoint público extra y la API key queda en el servidor.
- **No:** Route Handler en `app/api/contact`. Más código sin un segundo consumidor.
- **Sí:** un solo correo al equipo con `replyTo` del usuario. Funciona con `onboarding@resend.dev` sin dominio verificado.
- **No:** correo de confirmación al usuario. Exige dominio verificado y abre la puerta a usar el formulario para enviar correo a terceros.
- **Sí:** error inline sobre el botón conservando datos. Permite reintentar sin reescribir.
- **No:** terminal de error. Más diseño nuevo fuera del template.
- **Sí:** honeypot + límites de longitud. Frena bots básicos sin dependencias.
- **No:** rate limit en memoria. No es fiable en serverless; si hace falta, va en otra spec con un store externo.
- **Sí:** HTML temático arcade + texto plano. Encaja con la marca; el texto plano cubre clientes que no renderizan HTML.
- **No:** React Email. Añade dependencias para un único correo.
- **Sí:** `CONTACT_FROM_EMAIL` con default `onboarding@resend.dev`. Permite probar sin dominio verificado.
- **Sí:** `.env.example` versionado. Documenta la configuración sin exponer secretos.
- **Sí:** reutilizar `RevealObserver` de SPEC 02. Evita duplicar el observer del template.
- **Sí:** `app/acerca/page.tsx` como Server Component; solo el formulario es cliente.

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Con `onboarding@resend.dev`, Resend solo entrega al correo dueño de la cuenta. | Documentarlo en `.env.example`; `CONTACT_TO_EMAIL` debe ser ese correo hasta verificar dominio. |
| Inyección HTML en el correo a través del mensaje o el nombre. | `escapeHtml` en todo valor interpolado; criterio de aceptación con `<script>`. |
| Inyección de cabeceras vía nombre en el asunto. | Quitar `\r` y `\n` del nombre antes de construir el asunto. |
| Filtrar la API key al cliente. | Solo se lee en `actions.ts` (`"use server"`); sin `NEXT_PUBLIC_`; criterio que revisa `.next/static`. |
| Clases del template chocan con reglas ya portadas (`.btn`, `.field`, `.line`, `.dot`). | Portar solo bloques ausentes y limitar selectores genéricos bajo `.terminal-success` si chocan. |
| El honeypot lo rellena el autocompletado del navegador. | Nombre `website`, `autoComplete="off"` y `tabIndex={-1}`. |
| `cacheComponents` y un componente cliente que toca `document` en render. | Reutilizar `RevealObserver`, que accede a `document` solo en `useEffect`. |

## What is **not** in this spec

- Correo de confirmación al usuario.
- Rate limiting o captcha.
- React Email.
- Persistencia de mensajes.
- Verificación de dominio en Resend.
- Tests automatizados.
