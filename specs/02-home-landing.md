# SPEC 02 — Home (landing) de Arcade Vault

> **Status:** Implementado
> **Depends on:** SPEC 01
> **Date:** 2026-11-28
> **Objective:** Portar la landing de `references/templates/home-about/home.jsx` a la ruta `/` y mover la biblioteca actual a `/biblioteca`, con datos mock y sin cambiar el diseño.

---

## Por qué existe esta spec

En la SPEC 01 la biblioteca ocupa `/`. El nuevo template `references/templates/home-about/` añade una landing (home) que debe ser la puerta de entrada del sitio. Eso obliga a mover la biblioteca de ruta y a actualizar todos los enlaces que hoy apuntan a `/` con la intención de "volver a la biblioteca".

La carpeta también contiene `about.jsx` (Acerca de + contacto). Queda fuera: va en su propia spec.

Estado actual relevante:

- `app/page.tsx` renderiza el hero `.av-hero` y `<Library />`.
- Enlaces a `/` con sentido "biblioteca": `components/nav.tsx` (enlace Biblioteca, escritorio y móvil), `components/game-player.tsx:156`, `components/hall-of-fame.tsx:121`, `app/juegos/[id]/page.tsx:72`.
- `components/auth-form.tsx` redirige a `/` tras login o invitado. Ese destino se mantiene: ahora lleva al home.
- `app/globals.css` no contiene ninguna clase del home (`.home-hero`, `.feature-card`, `.mini-card`, `.activity-card`, `.price-card`, `.home-final`, `.reveal`, etc.).

## Scope

**In:**

- Nueva ruta `/biblioteca` (`app/biblioteca/page.tsx`) con el contenido actual de `app/page.tsx` (hero `.av-hero` + `<Library />`), sin cambios visuales.
- `app/page.tsx` pasa a ser el home, con las 7 secciones del template en este orden: hero, "¿POR QUÉ ARCADE VAULT?", "JUEGOS DISPONIBLES AHORA", stats, "ACTIVIDAD EN VIVO", "PRECIOS", CTA final.
- Componentes del home en `components/home/`.
- Siluetas pixel flotantes del hero e iconos de features como SVG inline, portados del template.
- Animación `reveal` al hacer scroll con `IntersectionObserver` en un componente cliente.
- Soporte de `prefers-reduced-motion`: secciones visibles de inmediato y sin animaciones de flotado, pulse ni blink en el home.
- Datos mock fijos del home en `lib/home.ts` (features, stats, últimas puntuaciones, top jugadores, FAQ, beneficios del plan).
- "JUEGOS DISPONIBLES AHORA" usa `GAMES.slice(0, 6)` de `lib/games.ts`; cada mini-card enlaza a `/juegos/<id>`.
- Copy ajustado al catálogo real: "8 JUEGOS" en lugar de "12+", y juegos propios (Bloque Buster, Caída, Serpentina) en lugar de Arkanoid, Tetris y Snake.
- Destinos de los CTAs:
  - "▶ EXPLORAR JUEGOS", "VER TODOS LOS JUEGOS →" e "INSERTAR MONEDA →" → `/biblioteca`.
  - "✦ CREAR CUENTA" y "EMPEZAR GRATIS →" → `/auth` (pestaña por defecto, sin parámetros).
  - "VER SALÓN →" → `/salon`.
- Nav: enlaces Inicio, Biblioteca y Salón de la Fama (escritorio y panel móvil). Inicio activo solo en `/`. Biblioteca activo en `/biblioteca` y `/juegos/*`. El logo lleva a `/`.
- Enlaces "volver a la biblioteca" (detalle, reproductor, salón) apuntan a `/biblioteca`.
- Port a `app/globals.css` de los bloques CSS del home desde `references/templates/home-about/styles.css`, conservando nombres de clase.
- Revisión visual y responsive con `/frontend-design` (CLAUDE.md).

**Out of scope (para futuras specs):**

- Página Acerca de / contacto (`about.jsx`) y su enlace en el nav.
- Datos en vivo o derivados para actividad, top jugadores o stats (son texto fijo).
- Abrir `/auth` directamente en la pestaña CREAR CUENTA.
- Leer `av_scores` en el home.
- Cambios en biblioteca, detalle, reproductor, auth o salón más allá de los enlaces.
- Redirecciones o compatibilidad de URLs antiguas.
- Tests automatizados.

## Data model

```ts
// lib/home.ts
import type { AccentColor } from "@/lib/games";

export type FeatureIconKind = "GAMEPAD" | "FREE" | "TROPHY" | "ROCKET";

export interface Feature { icon: FeatureIconKind; title: string; desc: string; color: AccentColor }
export interface HomeStat { n: string; u: string; s: string }
export interface RecentScore { player: string; game: string; score: number; ago: string; color: AccentColor }
export interface TopPlayer { rank: number; player: string; score: number }
export interface FaqItem { q: string; a: string }

export const FEATURES: Feature[];        // 4, del template; la de JUEGOS CLÁSICOS con copy ajustado
export const HOME_STATS: HomeStat[];     // 3: { n: "8", u: "JUEGOS", s: "Y CONTANDO" }, MILES, GLOBAL
export const RECENT_SCORES: RecentScore[]; // 7 filas, del template
export const TOP_PLAYERS: TopPlayer[];   // 5 filas, del template
export const PLAN_PERKS: string[];       // 6 líneas de la tarjeta de precio
export const FAQ: FaqItem[];             // 3 preguntas del template
```

Convenciones:

- Reutiliza `Game`, `GAMES` y `AccentColor` de SPEC 01. No modifica su forma.
- Números con `toLocaleString("es-ES")`, como en SPEC 01.
- Ancho de barra de top jugadores: `100 - index * 16` por ciento, como el template.
- Rango con dos dígitos: `#01`…`#05`.

## Implementation plan

Antes del paso 1: releer en `node_modules/next/dist/docs/` la guía de `cacheComponents` y la de `Link` / `usePathname`. Las APIs de Next 16 difieren del conocimiento previo.

1. **Mover biblioteca.** Crear `app/biblioteca/page.tsx` con el contenido actual de `app/page.tsx`. Dejar `app/page.tsx` temporalmente igual. Verificación: `/biblioteca` y `/` muestran la biblioteca.
2. **Enlaces y nav.** En `components/nav.tsx` añadir Inicio (`/`), apuntar Biblioteca a `/biblioteca` y recalcular estados activos (escritorio y móvil). Cambiar a `/biblioteca` los enlaces de `components/game-player.tsx`, `components/hall-of-fame.tsx` y `app/juegos/[id]/page.tsx`. Verificación: cada botón "volver" lleva a `/biblioteca`.
3. **Estilos.** Portar a `app/globals.css` los bloques del home desde `references/templates/home-about/styles.css` (`.home`, `.home-hero`, `.home-silos`, `.silo`, `.hero-*`, `.home-title`, `.home-sub`, `.home-ctas`, `.btn.xl`, `.pulse`, `.home-section`, `.section-*`, `.kicker`, `.feature-*`, `.ft-*`, `.mini-*`, `.home-stats`, `.stat-*`, `.activity-*`, `.ac-*`, `.ticker`, `.tick-row`, `.tk-*`, `.top-*`, `.tp-*`, `.lb-link`, `.pricing-*`, `.price-card`, `.pc-*`, `.faq-*`, `.home-final`, `.final-*`, `.reveal`) solo si no existen ya. Añadir bloque `@media (prefers-reduced-motion: reduce)` para el home. Verificación: `npm run build` pasa.
4. **Datos.** Crear `lib/home.ts` con los tipos y constantes de arriba. Verificación: `npx tsc --noEmit` pasa.
5. **Piezas estáticas.** Crear `components/home/floating-silhouettes.tsx`, `components/home/feature-icon.tsx` y `components/home/mini-card.tsx` (con `next/link` a `/juegos/<id>`). Verificación: `npx tsc --noEmit` pasa.
6. **Reveal.** Crear `components/home/reveal-observer.tsx` (client): añade la clase `in` a cada `.reveal` visible y se desconecta al desmontar. Con reduced-motion añade `in` a todos sin observar. Verificación: tipado correcto.
7. **Home.** Reemplazar `app/page.tsx` por el home (Server Component) con las 7 secciones, `<RevealObserver />` y los destinos de CTA del Scope. Verificación: `/` muestra el home y `/biblioteca` la biblioteca.
8. **Pulido.** Revisar responsive (375 px, 768 px, 1280 px) con `/frontend-design`, correr `npm run lint` y `npm run build`.

## Acceptance criteria

- [x] `npm run lint` termina sin errores.
- [x] `npm run build` termina sin errores y lista las rutas `/`, `/biblioteca`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/auth` y `/salon`.
- [x] `/` muestra el hero con "EL ARCADE / CLÁSICO ESTÁ / DE VUELTA" y los botones EXPLORAR JUEGOS y CREAR CUENTA.
- [x] `/` muestra las 7 secciones en el orden del Scope.
- [x] La sección "JUEGOS DISPONIBLES AHORA" muestra exactamente 6 mini-cards, de BLOQUE BUSTER a ROCAS.
- [x] Clic en una mini-card navega a `/juegos/<id>` sin recarga completa.
- [x] EXPLORAR JUEGOS, VER TODOS LOS JUEGOS e INSERTAR MONEDA navegan a `/biblioteca`.
- [x] CREAR CUENTA y EMPEZAR GRATIS navegan a `/auth`.
- [x] VER SALÓN navega a `/salon`.
- [x] El texto del home no contiene "12+", "Arkanoid", "Tetris" ni "Snake".
- [x] La tarjeta de stats muestra "8" con "JUEGOS".
- [x] "ÚLTIMAS PUNTUACIONES" muestra 7 filas y "TOP JUGADORES · HOY" muestra 5 filas con #01 a #05.
- [x] `/biblioteca` muestra el hero "ARCADE VAULT" y 8 tarjetas, con búsqueda y chips funcionando como en SPEC 01.
- [x] El nav muestra Inicio, Biblioteca y Salón de la Fama, en escritorio y en el panel móvil.
- [x] En `/` solo Inicio está activo; en `/biblioteca` y `/juegos/caida` solo Biblioteca está activo.
- [x] VOLVER AL VAULT en el detalle, el enlace de biblioteca del reproductor y VOLVER A LA BIBLIOTECA en `/salon` navegan a `/biblioteca`.
- [x] Iniciar sesión o JUGAR COMO INVITADO en `/auth` redirige a `/` (home).
- [x] Al hacer scroll, cada sección `.reveal` pasa a visible al entrar en pantalla.
- [x] Con `prefers-reduced-motion: reduce` emulado en DevTools, todas las secciones son visibles sin scroll y las siluetas no se mueven.
- [x] A 375 px de ancho no hay scroll horizontal en `/`.
- [x] La consola del navegador no muestra errores ni warnings de hidratación en `/` ni en `/biblioteca`.

## Decisions

- **Sí:** el home ocupa `/` y la biblioteca pasa a `/biblioteca`. El nombre coincide con la ruta `biblioteca` del template.
- **No:** `/juegos` para la biblioteca. Diverge del template sin beneficio claro.
- **Sí:** solo home en esta spec. About y contacto van en otra spec con su formulario.
- **No:** mostrar "Acerca de" en el nav ya. Dejaría un enlace a una ruta inexistente.
- **Sí:** portar los estilos del home a `app/globals.css` con las mismas clases. Sigue la convención de SPEC 01.
- **No:** un `app/home.css` aparte. Rompe la convención de un único archivo de estilos.
- **Sí:** datos fijos del template en `lib/home.ts`. Es una landing; el contenido es de marketing.
- **No:** derivar top jugadores de `seededScores`. Añade lógica sin cambiar lo que ve el usuario.
- **Sí:** copy ajustado al catálogo (8 juegos, nombres propios). Evita afirmaciones falsas y marcas de terceros.
- **No:** abrir `/auth` en CREAR CUENTA con un parámetro. Obliga a tocar `auth-form.tsx` y leer `searchParams`.
- **Sí:** respetar `prefers-reduced-motion`. Mejora la accesibilidad con coste mínimo.
- **Sí:** `app/page.tsx` como Server Component; solo `RevealObserver` es cliente. Minimiza JS en el cliente.
- **Sí:** el login sigue redirigiendo a `/`. Ahora el usuario aterriza en el home.

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Algún enlace a `/` queda apuntando al home cuando debía ir a la biblioteca. | Paso 2 lista los 4 archivos afectados; buscar `href="/"` antes de cerrar la spec. |
| Clases de `styles.css` nuevo chocan con reglas ya portadas en `globals.css` (`.btn`, `.kicker`, `.fade-in`). | Portar solo bloques ausentes; comparar antes de añadir y no duplicar selectores existentes. |
| `.reveal` oculto por CSS deja secciones invisibles si el JS falla o tarda. | Con reduced-motion se muestran de inmediato; el observer se monta en el primer render cliente. |
| `cacheComponents` y un componente cliente que toca `document` en render. | Acceder a `document` solo dentro de `useEffect`. |

## What is **not** in this spec

- Página Acerca de / contacto.
- Datos en vivo en el home.
- Pestaña CREAR CUENTA preseleccionada en `/auth`.
- Lectura de `av_scores`.
- Redirecciones de URLs antiguas.
- Tests automatizados.
