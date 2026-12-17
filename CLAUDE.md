# CLAUDE.md — convenciones de Xakolimpo

Lee `PLAN.md` al empezar cada sesión: contiene stack, arquitectura, decisiones y el
estado de la hoja de ruta. Actualízalo al tomar decisiones o cerrar iteraciones.

## Reglas de producto (no negociables)
- 100 % cliente: **ninguna llamada de red en runtime** (ni CDN, ni fuentes remotas, ni analíticas). Todo va en la build.
  Excepciones: (v0.9) la partida entre dos dispositivos usa WebRTC directo en la red local,
  sin STUN/TURN ni servidores; nada sale a internet ni a terceros. (v1.7) Estadísticas anónimas
  con Vercel Web Analytics y su paquete oficial `@vercel/analytics` (v2.1, `src/lib/app/analytics.ts`): solo en builds hechas en Vercel, una página vista por
  pantalla que se abre (v2.2.3) y nada de la partida (ni jugadas, ni nivel, ni resultado); activadas por defecto, con interruptor en Ajustes ›
  Privacidad, y sin enviar nada con Global Privacy Control o Do Not Track. La URL sale sin hash
  (ahí van las invitaciones) ni consulta salvo `utm_*`. Nada de eventos propios ni otros rastreadores.
- El motor de ajedrez corre siempre en un Web Worker; nunca bloquear el hilo principal.
- Debe funcionar offline tras la primera carga y desplegarse en cualquier hosting estático, sin cabeceras ni reglas de servidor (⇒ nada de `SharedArrayBuffer`). Desde la v2.0 es una app SvelteKit con `adapter-static`: cada pantalla se prerenderiza como `pantalla/index.html` (`trailingSlash: 'always'`), `404.html` arranca la app para cualquier otra dirección y la build va a la raíz del dominio; para una subruta, `BASE_PATH=/subruta npm run build`. Las direcciones absolutas (canonical, sitemap, Open Graph) usan `https://xakolimpo.fasl.dev`; otra dirección, con `SITE_URL=https://… npm run build`.
- Una partida en curso nunca se pierde: persistir tras cada jugada; las actualizaciones de la PWA solo se aplican por acción del usuario.
- Legibilidad de las piezas por encima de la ambientación.
- Todo texto visible pasa por el módulo i18n (`es` y `en`); nada de cadenas sueltas en componentes.
  Excepción (decisión del usuario, 2026-12-13): los textos largos de las páginas de contenido
  (SEO, `PLAN.md` §7 quater) van en ficheros por idioma tipados, siempre con las dos versiones.
- Despliegue en Vercel desde el código fuente, pero **sin configuración específica de Vercel y sin más dependencia suya que `@vercel/analytics`** (decisión del usuario, v2.1): `dist/` debe servir en cualquier hosting estático. El paquete solo entra en la build si se hizo con `VERCEL=1` (nunca en desarrollo), y carga el script desde `/_vercel/insights/`, del mismo origen.
- Nada de assets, nombres, texturas, sonidos, fuentes ni logos de Minecraft/Mojang.

## Código
- TypeScript estricto. Idioma del código, identificadores, comentarios y commits: **inglés**. Documentación de proyecto (`PLAN.md`, este fichero) en español; README en inglés con sección en español.
- `src/lib/core` no importa nada de DOM ni Svelte. La lógica de reglas pasa siempre por `GameState`, nunca por chess.js directamente desde fuera de `core/`.
- Estructura SvelteKit (v2.0): `src/lib` (`core`, `engine`, `net`, `audio`, `app`, `ui`, `pwa`, `seo`) y `src/routes`, una ruta por pantalla.
  Las pantallas de la app van en el grupo `src/routes/(app)` (sin SSR); la raíz queda para las páginas de
  contenido con SSR (v2.3) y los ficheros para rastreadores. Lo que leen buscadores y agentes de cada
  pantalla lo escribe `src/hooks.server.ts` al prerenderizar, desde `src/lib/seo` (`PLAN.md` §7 quater).
  Desde las rutas se importa con subpath imports y extensión (`#lib/core/game.ts`); dentro de `src/lib`,
  rutas relativas. Solo `src/lib/app` y `src/lib/pwa` (y las rutas) usan módulos `$app/*`.
- Navegación: el controlador decide la pantalla al instante (`AppController.go`) y el `Router` la
  escribe en la URL; lo que llega por el historial o por un enlace entra por `AppController.arrive`,
  igual que si se pulsara el botón de esa pantalla. Las reglas del historial (`push`/`replace`/`back`)
  están en `src/lib/app/navigation.ts`, con tests.
- Render bajo demanda: no dejar bucles `requestAnimationFrame` corriendo sin animación activa.
- Tablero y piezas en SVG/HTML plano (v0.3, sin Three.js): animaciones con transiciones CSS y
  temporizadores de un solo uso; respetar `prefers-reduced-motion`.
- Formato y lint: Prettier + ESLint; no desactivar reglas sin comentario justificándolo.

## Tests
- Toda regla o cambio en `core/` y `engine/` lleva test (Vitest).
- Flujos de usuario críticos con Playwright en viewport móvil (Pixel 7 y iPhone).
- Sin CI (decisión del usuario): todas las comprobaciones se hacen en local. Antes de cada commit
  o de cerrar trabajo: `npm run check` (licencias, lint, typecheck, unit, build y e2e).

## Skills de agente
- Hay skills de terceros en `.claude/skills/` (ignoradas por git; procedencia en `SOURCES.md`). Úsalas como guía: UI de juego, game feel, gráficos, VFX, perfilado y QA. Ignora sus referencias a skills no instaladas (generadores de assets por API, Godot o Unity). Mandan este fichero y `PLAN.md`.
- Skill propia, versionada: `.claude/skills/user-review/`, revisión funcional y de UI/UX jugando como
  una persona en el móvil. Busca inconsistencias (p. ej. una partida que se reanuda desde un sitio y
  no desde otro), escribe un informe en `artifacts/reviews/<fecha>/` y no toca código hasta que el
  usuario elige qué arreglar. Se inspira en `dogfood` (Vercel Labs), `qa-only` y `design-review`
  (gstack) y `ux-audit` (jezweb).

## Licencias
- Código GPL-3.0-or-later; assets originales CC BY-SA 4.0.
- Antes de añadir una dependencia: comprobar licencia compatible con GPL-3, añadirla a `THIRD_PARTY_NOTICES.md`.
- Todo asset nuevo se documenta en `ASSETS.md` (origen, autor, licencia).

## Git
- **Por defecto, un commit por versión**: `chore(release): vX.Y.Z — título breve`, con en el cuerpo
  la lista de cambios en formato Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`…).
- **Versiones en varios commits** (decisión del usuario, desde la v2.0.0): una versión grande, como
  una mayor, puede repartirse en varios commits Conventional Commits (`feat:`, `feat!:`, `fix:`…),
  uno por bloque de cambios y con la lista en el cuerpo. Cada uno pasa `npm run check` por sí solo.
  La versión se cierra con un último commit `chore(release): vX.Y.Z — título breve`, que lleva la
  etiqueta y el registro en `PLAN.md`; mientras tanto, `PLAN.md` la marca «en curso».
- Excepción: un cambio solo de documentación (`PLAN.md`, `README.md`, este fichero…) que no
  forma parte de una versión puede ir en su propio commit `docs:` sin etiqueta, para no dejar
  cambios sin subir.
- Nunca commitear secretos, rutas locales absolutas ni datos personales.
- Etiqueta `vX.Y.Z` al cerrar cada iteración (SemVer) y anotar el resumen en el registro de `PLAN.md`.
