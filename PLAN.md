# Xakolimpo — Plan del proyecto

> Estado: **VALIDADO** (2026-12-07). v2.2.4 cerrada (2026-12-18): la analítica cuenta también las pantallas a las que se llega reemplazando la dirección, como la partida (§7, v1.7). v2.2.3 cerrada (2026-12-17): la analítica cuenta cada pantalla que se abre, no solo la apertura (§7, v1.7). v2.2.2 cerrada (2026-12-15): con reloj, el bot piensa como mucho unos segundos y a un ritmo que depende de la jugada (§7 bis). v2.2.1 cerrada (2026-12-14): fondos de partida, piezas, personajes, búho e ilustración del menú con más detalle y acabado (§4 quater). v2.2.0 cerrada (2026-12-14): base indexable para buscadores y agentes de IA (`<head>` y JSON-LD prerenderizados, introducción en HTML, `sitemap.xml`, `robots.txt`, `llms.txt`, imagen para compartir), sobre la v2.1.0. Siguiente: páginas de contenido (§7 quater, v2.3).
> Este documento recoge el plan, las decisiones y su justificación. Se actualiza al
> cerrar cada iteración (ver «Registro de iteraciones» al final).

## 1. Resumen

Ajedrez 3D de estética voxel ambientado en la mitología griega. PWA móvil-first,
100 % cliente, offline, open source (código GPL-3.0, assets CC BY-SA 4.0).

## 2. Stack elegido

| Área | Elección | Por qué | Descartado |
|---|---|---|---|
| Lenguaje / build | **TypeScript (strict) + SvelteKit 3** (`adapter-static`, sobre Vite 8) desde la v2.0 | Estructura estándar de Svelte: una ruta por pantalla (botón atrás del sistema, direcciones propias, recarga en la misma pantalla), integraciones oficiales y prerender de cada pantalla como página estática que cualquier hosting sirve. Build para la raíz del dominio; `BASE_PATH` para una subruta | Vite + Svelte sin framework (v0.1–v1.7: una sola URL, pantallas por estado), router por hash (URLs `/#/…` y choque con las invitaciones, que viajan en el hash), Webpack |
| 3D | **Three.js** (MIT), sin framework encima | Ligero, maduro, control total de draw calls y memoria: lo que importa en gama media. Las piezas voxel son geometría propia, no necesitamos un motor de juego | Babylon.js (más pesado, más de lo que necesitamos), react-three-fiber (sobrecoste de React en el bucle de render), PlayCanvas (orientado a su editor) |
| UI (menús, HUD, diálogos) | **Svelte 5** (MIT) como capa HTML sobre el canvas | Compila a JS mínimo, reactivo, sin runtime pesado; menús accesibles con HTML real (lectores de pantalla, foco, texto nítido) | React/Preact (más runtime), UI dentro de WebGL (mala accesibilidad, texto borroso), vanilla (demasiado código de estado a mano) |
| Reglas | **chess.js** (BSD-2) detrás de una interfaz propia `GameState` | Muy usado y probado; cubre enroque, al paso, promoción, jaque/mate, ahogado, triple repetición, 50 movimientos y material insuficiente; FEN/PGN/SAN. La envolvemos para poder cambiarla | chessops (GPL-3, excelente, pero API más baja de nivel; queda como plan B), reglas propias (riesgo innecesario) |
| Motor | **Stockfish (build WASM de un solo hilo, «lite» NNUE)**, GPL-3, en **Web Worker** | El motor open source más fuerte; protocolo UCI; nunca bloquea la UI al correr en worker. GPL-3 compatible con nuestra licencia | Multihilo (exige `SharedArrayBuffer` ⇒ cabeceras COOP/COEP ⇒ rompe «cualquier hosting sin config»), motores en JS puro (mucho más débiles), motores en la nube (prohibido) |
| Bot principiante | **Muestreo guiado** sobre Stockfish (`MultiPV` + softmax con temperatura + despistes) y un bot mínimo en JS para el nivel 1 y como respaldo | Stockfish, incluso con `UCI_Elo` mínimo (1320), es demasiado fuerte para un principiante real; el muestreo da errores humanos y calibrables | Solo Stockfish (no cumple «principiante real»), minimax propio (errores poco humanos), Maia/Lc0 (muy humano, pero pesado para móvil; queda como idea futura) |
| Audio | **Web Audio API con síntesis procedural** (cuerda pulsada tipo lira con Karplus-Strong, golpes de piedra, campanas) | Sin ficheros de audio ⇒ cero problemas de licencia, peso casi nulo, variaciones infinitas | Samples (licencias, peso) |
| Texturas | **Pixel-art generado por código** (canvas 16×16, `NearestFilter`) + atlas | Original por construcción, ligero, regenerable | Texturas dibujadas a mano (posible más adelante, CC BY-SA) |
| Tipografía | Fuente pixel **con licencia OFL**, autoalojada (candidata: *Pixelify Sans*) o fuente bitmap propia | OFL compatible con distribución junto a GPL; sin CDN | Google Fonts por CDN (prohibido en runtime) |
| PWA | **Service worker de SvelteKit** (`src/service-worker`, v2.0) con `$app/manifest`: precache completo por versión, sin `skipWaiting` hasta que el jugador actualiza; manifest estático en `static/`. **@vite-pwa/assets-generator** para iconos/splash | Lo que precachear lo da SvelteKit (build, estáticos y pantallas prerenderizadas): unas 60 líneas propias sin dependencias, con el flujo «actualizar cuando el jugador quiera» explícito | vite-plugin-pwa + Workbox (v0.1–v1.7; no encaja con el build de SvelteKit), `@vite-pwa/sveltekit` (arrastra un fork de Workbox y unplugin-pwa) |
| Persistencia | `localStorage` (FEN inicial + lista de jugadas + config), con versión de esquema | Datos pequeños y síncronos: se guarda tras cada jugada y se restaura al abrir | IndexedDB (innecesario por ahora) |
| Tests | **Vitest** (unidad/integración) + **Playwright** (e2e en viewport móvil, incluido offline) | Rápidos, nativos de Vite; Playwright emula Pixel/iPhone y permite capturas para README | Jest (peor integración con Vite), Cypress (más pesado) |
| Calidad | ESLint (flat config) + Prettier + `tsc`/`svelte-check` | Estándar | — |
| Comprobaciones | **En local**, sin CI: licencias → lint → typecheck → test → build → e2e antes de cada commit | Aplicación personal; sin coste ni mantenimiento de CI | GitHub Actions (descartado por decisión del usuario) |
| Despliegue | **Vercel** construyendo desde el código fuente (`npm run build` → `dist/`), conectado al repo de GitHub | Decisión del usuario. **Sin configuración específica de Vercel y sin más dependencia suya que `@vercel/analytics`** (v2.1), que solo entra en las builds hechas en Vercel: `dist/` sirve igual en cualquier hosting estático. Vercel Web Analytics desde la v1.7, montado a mano hasta la v2.0 y con el paquete oficial desde la v2.1 (§7). `adapter-static` escribe en `dist/` (Vercel avisa de que existe su modo sin configuración y lo ignora: se usan las opciones del proyecto) | GitHub Pages (propuesta inicial) |
| i18n | Módulo propio mínimo (diccionarios tipados es/en); idioma automático según `navigator.languages`, con cambio manual en Ajustes que se guarda | Dos idiomas no justifican una librería; con tipos, una clave que falte da error de compilación | i18next (demasiado para 2 idiomas) |

Las versiones exactas se fijan en `package.json` (lockfile commiteado) al crear el proyecto.

## 3. Arquitectura

Estructura desde la v2.0 (SvelteKit). Lo que queda del plan inicial en 3D (Three.js, voxel) se
sustituyó por SVG/HTML plano en la v0.3 (§4 quater).

```
src/
  app.html         # plantilla: iconos, pantallas de arranque de iOS y marcadores del <head> SEO
  hooks.server.ts  # al prerenderizar, escribe en cada página lo que leen buscadores y agentes
  routes/
    (app)/         # una ruta por pantalla, prerenderizada como pantalla/index.html (ssr = false)
      +layout.svelte # arranque: crea el controlador, lo pone en contexto, sigue la navegación
      +page.svelte   # menú (/)            setup/  play/  games/  games/review/?game=  pair/
                     #                     friends/  editor/
    +error.svelte  # dirección desconocida ⇒ menú
    robots.txt/  sitemap.xml/  llms.txt/   # ficheros para rastreadores, prerenderizados
  service-worker/  # precache por versión, offline completo; actualiza cuando el jugador quiere
  lib/
    core/          # lógica pura, sin DOM ni Svelte: reglas (GameState), reloj, niveles, ajustes,
                   #   persistencia, historial, revisión, amigos, i18n — 100 % testeable
    engine/        # Stockfish en Web Worker (UCI), bots, muestreo guiado, análisis
    net/           # dos dispositivos: WebRTC en la red local, protocolo firmado, señalización por QR
    audio/         # síntesis procedural (Web Audio)
    app/           # estado de la app: AppController, navegación (Router + reglas del historial),
                   #   sesión remota, historial, analíticas
    pwa/           # registro del service worker e instalación
    seo/           # metadatos, datos estructurados y ficheros para rastreadores (puro, con tests)
    ui/            # componentes, diálogos, estilos y AppShell (lo que está sobre toda pantalla)
static/            # ficheros tal cual: iconos, manifest, motor (copiado de node_modules), licencias
tests/             # unit (vitest) y e2e (playwright, Pixel 7 y iPhone)
scripts/           # motor, avisos de licencia, iconos/splash, calibración, capturas
```

**Navegación (v2.0).** El controlador decide la pantalla al instante (`AppController.go`): la
lógica de juego nunca espera al router. El `Router` (`lib/app/router.svelte.ts`) la escribe en la
URL con `goto`, y lo que llega de fuera (botón atrás o adelante, un enlace, una recarga) entra por
`AppController.arrive`, que abre esa pantalla como si se pulsara su botón: salir de una partida
entre dos móviles con el botón atrás avisa al rival igual que el botón del menú. Las reglas del
historial (`lib/app/navigation.ts`, con tests): volver a la pantalla anterior usa `history.back()`
(el botón atrás de la app y el del sistema coinciden y el historial no crece en cada ida y
vuelta); la pantalla que prepara una partida se reemplaza al empezarla (atrás desde la partida es
el menú) y una partida terminada, al revisarla; lo demás es un paso adelante. `/play/` sin partida
y cualquier dirección desconocida llevan al menú. Los diálogos son `<dialog>` nativos: el gesto
atrás de Android los cierra sin cambiar de pantalla. Las pantallas se deslizan con
`document.startViewTransition` en `onNavigate`.

Principios:
- **Un único dueño del estado** (`app/`): el núcleo de reglas es la fuente de verdad; render y UI solo reflejan estado y emiten intenciones (`select`, `move`, `undo`…).
- **Render bajo demanda**: solo se dibuja cuando hay animación o interacción ⇒ batería y temperatura en móvil.
- **Piezas voxel como datos**: cada pieza es una lista de capas (o función generadora) → se malla una vez → `InstancedMesh`/geometría compartida por tipo y bando. Pocas draw calls.
- **Calidad gráfica escalable**: niveles Bajo/Medio/Alto (sombras, pixel ratio, partículas, entorno), con autodetección inicial por rendimiento medido.
- **El motor nunca en el hilo principal**; el ritmo del bot se controla con un retardo mínimo variable (≈0,6–1,5 s según la posición) para que no sea instantáneo, y un tope de tiempo para que no haga esperar.

### Niveles de dificultad: una escalera sin Elo (desde la v2.0)

Objetivo: que un principiante sepa por dónde empezar y vea que progresa. La escalera tiene más
peldaños abajo, que es donde están casi todos los jugadores nuevos. Cada nivel es **algo más listo
que el anterior**, sin número de Elo (decisión del usuario, v2.0: un Elo es una promesa que se
compara con herramientas más fieles a él; esta app es lúdica). Y cada nivel **juega igual en
cualquier dispositivo**: solo tarda más en uno lento.

| Nivel | Nombre | Cómo juega (texto que ve el usuario) | Cómo se consigue |
|---|---|---|---|
| 1 | Mortal | Acaba de aprender a mover. Se deja piezas sin defender. | Sin motor: jugada al azar, pero si puede da mate en una o captura la pieza más valiosa (no mira lo que deja colgado) |
| 2 | Pastor | Ve las capturas fáciles, pero no se defiende. | Muestreo guiado a profundidad 1, mucho ruido (T 150, despiste 22 %) |
| 3 | Hoplita | Defiende a veces y no ve las trampas. | Muestreo guiado a profundidad 2 (T 170, despiste 25 %) |
| 4 | Atleta | Conoce lo básico y castiga los errores gordos. | Muestreo guiado a profundidad 2 (T 110, despiste 15 %) |
| 5 | Héroe | Ve la táctica sencilla y no regala piezas. | Muestreo guiado a profundidad 2 (T 100, despiste 13 %) |
| 6 | Semidiós | Piensa un par de jugadas por delante. | Stockfish `Skill Level` 3, 20 000 nodos |
| 7 | Titán | Sólido. Hay que ganarle con un plan. | `Skill Level` 7, 40 000 nodos |
| 8 | Oráculo | Calcula hondo y rara vez falla. | `Skill Level` 10, 60 000 nodos |
| 9 | Olímpico | Casi no comete errores. | `Skill Level` 15, 130 000 nodos |
| 10 | Zeus | Toda la fuerza del motor. | Stockfish sin límite, 200 000 nodos |

**Muestreo guiado** (niveles 2–5): Stockfish analiza la posición con `MultiPV` (varias jugadas
candidatas con su evaluación) y elegimos una con probabilidad `softmax(eval / temperatura)`,
más una probabilidad de «despiste» por nivel. Así los errores son **humanos**: se le escapan
tácticas, no hace jugadas absurdas. Sustituye al minimax propio del plan anterior. Se mantiene
un bot mínimo en JS, sin Stockfish (nivel 1 y respaldo mientras se descarga el WASM).

**El mismo nivel en cualquier dispositivo** (v2.0). Hasta la v1.7 los niveles 6–10 pensaban
un tiempo fijo con `UCI_Elo`: un móvil lento calculaba menos en ese tiempo y jugaba peor. Un
problema mayor apareció en un Pixel 6a: si el motor se colgaba una vez (tiempo agotado), el bot no
lo volvía a arrancar y todos los niveles 2–10 caían al respaldo casi aleatorio, peor que el nivel
1 (que es codicioso). Ahora:
- Todos los niveles con motor se limitan por **trabajo, nunca por tiempo**: profundidad fija (2–5)
  o nodos fijos (6–10, con el `Skill Level` de Stockfish, que no depende del tiempo como
  `UCI_Elo`). La misma posición recibe el mismo esfuerzo en cualquier aparato.
- El bot vuelve a arrancar un motor caído en la siguiente jugada (`Bot.preload`), y uno que no
  arrancó lo reintenta en la siguiente partida.
- **Velocidad del dispositivo** (`engine/speed.ts`): al arrancar el motor se mide una búsqueda
  fija (40 000 nodos de una posición de medio juego) y cada jugada afina la cifra (media móvil);
  se guarda para la próxima visita. Un nivel cuya jugada tardaría más de **6 s** de motor (con un
  margen de 1,3 para posiciones complicadas) **no se ofrece** en ese aparato: aparece en la
  escalera atenuado, con «Demasiado exigente para este móvil». Solo ocurre si hace falta;
  mientras no hay medida se ofrecen todos. La sugerencia de subir, la recomendación inicial y el
  último nivel jugado se ajustan al más fuerte que sí se puede. En el Mac de desarrollo (~900 000
  nodos/s en WASM) Zeus tarda ~0,3 s; con ~45 000 nodos/s dejaría de ofrecerse el 10.
- Con reloj, el bot reparte su tiempo como un jugador de su nivel (`timing.ts`) y ese presupuesto
  puede cortar la búsqueda: bajo presión del reloj juega algo peor, como una persona.
  El presupuesto tiene un techo de 4,5 s y cada jugada lo estira o lo encoge según la posición
  (§7 bis): esa espera es ritmo, no cómputo.
- **Sin «Pista»** (quitada en la v2.1; decisión del usuario, 2026-12-13): la mejor jugada del
  motor a plena fuerza propone sacrificios o planes que un principiante no puede seguir, y sin
  explicación no enseña. Para aprender está la revisión al terminar, con sus explicaciones. Queda
  como idea una pista para principiantes, sencilla y explicada (§7, «Ideas sin versión»).

**Calibración (v2.0, 2026-12-13, `npm run calibrate`)**: ahora entre niveles vecinos, sin ancla
de Elo (la diferencia en el modelo logístico es solo una medida interna). Como todo se limita por
profundidad o nodos, vale para cualquier dispositivo. Stockfish lite en Node, 40 partidas por
enfrentamiento alternando colores; a 240 jugadas se juzga por material. Requisito: cada nivel gana
al anterior con claridad.

| Enfrentamiento | Resultado (el más débil) | Diferencia |
|---|---|---|
| 5 contra 6 | +4 =0 −36 | −382 [−759, −249] |
| 6 contra 7 | +3 =6 −31 | −301 [−555, −181] |
| 7 contra 8 | +3 =1 −36 | −407 [−759, −269] |
| 8 contra 9 | +5 =11 −24 | −179 [−336, −71] |
| 9 contra 10 | +0 =6 −34 | −436 [−759, −292] |

Primera prueba con el nivel 8 en `Skill Level` 11 y 80 000 nodos: el 7 solo le sacaba 1 de 40
(−636) y el salto 7→8 era una pared; con 10 y 60 000 queda repartido.

Los niveles 1–5 no cambian desde la calibración del 2026-12-08 (60–80 partidas por
enfrentamiento, diferencias de 150 a 360 puntos entre vecinos, cada uno por encima del anterior).

**UX de la escalera** (menú «Jugar contra el bot»):
- Lista vertical de peldaños, con el sello de cada nivel, su nombre y su frase (sin Elo desde la v2.0).
- Primera vez: el búho pregunta «¿Cuánto sabes de ajedrez?» con tres respuestas (*Estoy
  aprendiendo* → Pastor, *Juego a veces* → Atleta, *Juego mucho* → Titán) y deja preseleccionado
  ese peldaño. La escalera completa sigue visible.
- **Una sola partida guardada para continuar** (bot, dos jugadores aquí o práctica; las de dos
  dispositivos tienen además su hueco por amigo). Se ofrece en «Continuar partida» si no ha
  terminado y tiene al menos una jugada, igual en el menú, tras recargar y desde el tablero libre.
  Empezar otra (o reiniciar) no pregunta: la que se sustituye pasa al historial como «Sin
  terminar», se puede revisar y no cuenta en el progreso (decisión del usuario, 2026-12-13, tras
  la revisión funcional). Las de dos dispositivos no se archivan: siguen pendientes con su amigo.
  Excepción (decisión del usuario, 2026-12-13): practicar otra vez desde el tablero libre tras
  «Editar posición», sin haber jugado más esa práctica, la sustituye sin archivarla (es el mismo
  intento: su posición ya está en el tablero libre). Si se vuelve a ella con «Continuar», se archiva
  como cualquier otra.
- Progreso guardado en local por nivel: victorias, derrotas y tablas, y una estrella al ganar.
  Tras 2 victorias seguidas se sugiere subir un peldaño («¿Pruebas con Atleta?»), y tras
  3 derrotas seguidas se ofrece bajar, sin imponerlo.
- Ayudas para principiantes (por defecto en niveles 1–5, configurables): jugadas legales
  visibles, deshacer sin límite y aviso de pieza colgada. El botón «Pista» queda para la v0.4.

### Modo 2 jugadores (hot-seat)
Tres opciones de orientación en Ajustes:
1. **Girar cámara al cambiar de turno** (por defecto): rotación animada de 180° tras una breve pausa.
2. **Modo mesa**: el móvil plano entre dos personas; cámara cenital fija y HUD duplicado/invertido para cada lado.
3. **Fija**: sin giro.

### PWA y actualizaciones
- Precache de todo (incluido el WASM del motor) ⇒ offline completo tras la primera carga.
- El HTML/JS principal carga primero; **el motor se descarga en segundo plano** y en paralelo con el menú, para no penalizar el primer render.
- Actualización: el SW nuevo queda en espera; aviso discreto «Nueva versión disponible». Si hay partida en curso se ofrece **al terminarla** o al pulsar «Actualizar» (la partida está guardada, así que recargar no la pierde). El esquema de guardado está versionado con migraciones.
- Manifest con `display: standalone`, orientación vertical, iconos *maskable*, *apple-touch-icon* y *startup images* de iOS.

## 4. Dirección de arte — dos propuestas

Regla común: **silueta de ajedrez Staunton simplificada primero, tema después**. La
temática va en detalles (cascos, coronas, alas, laurel), nunca a costa de la forma.
Se validará con una prueba de legibilidad: captura a 360 px de ancho, en escala de
grises y desenfocada; cada pieza debe identificarse.

### A) «Olimpo contra Inframundo» (recomendada)
- **Blancas — Olimpo**: mármol blanco cálido con ribetes de oro. Rey con corona de laurel y rayo; Dama con diadema; Alfil como sacerdote/oráculo con mitra de hojas; Caballo como **Pegaso** (cabeza de caballo con alas pequeñas pegadas); Torre como torre-columna dórica; Peón como **hoplita** (casco corintio con penacho).
- **Negras — Inframundo**: basalto/obsidiana con bronce y acentos de fuego azul-verdoso (el Estigia). Mismas siluetas con detalles propios: corona de pinchos, caballo de Hades con crin de llamas, peones con casco de sombras.
- **Tablero**: plinto de templo flotando sobre nubes; casillas de mármol claro/verde serpentina; borde de greca dorada con coordenadas.
- **Entorno**: columnas, braseros, cielo al atardecer con nubes voxel; partículas suaves (ascuas, motas de luz). Contraste alto entre bandos: claro/cálido vs oscuro/frío.

### B) «Cerámica ática»
- Bandos inspirados en la cerámica griega: **terracota (figuras rojas)** contra **negro brillante (figuras negras)**, con detalles en crema.
- Tablero como mosaico de suelo de templo; entorno de taller/ágora diurna.
- Muy legible y con identidad fuerte, pero ambos bandos tienen tonos más cercanos en luminancia (riesgo con daltonismo y al sol) y menos «épica» que A.

Paleta concreta, sprites de UI e iconografía se definirán en la iteración de arte.

## 4 bis. Diseño de UI y menús (propuesta, dirección A)

Elaborado con la skill `frontend-design` y las pautas de `threejs-game-ui-designer` y
`game-ui-ux` (ver §4 ter). La UI es de un juego, no de una web: nada de tarjetas SaaS,
botones-píldora ni paneles crema.

**Público y tono**: niños y adultos. Colorido, luminoso y amable, sin caer en lo infantil.

**Referencia del usuario: egunsaio.fasl.dev** (analizada el 2026-12-07: CSS y capturas móviles en
claro y oscuro). Se toma su base y se le añade color:
| De egunsaio se toma | En Xakolimpo |
|---|---|
| *Atkinson Hyperlegible Next* como fuente de texto | La misma (OFL, autoalojada) |
| Superficies limpias y tranquilas, bordes finos, mucho aire | Hojas y paneles igual de limpios; el color va a las acciones, los bandos y la escena |
| Turquesa profundo como color de marca (`#0E5E6F` / `#62B6C4`) | El turquesa se convierte en el **Egeo**, el color de marca, más saturado |
| Tema claro y oscuro (`theme-init.js` sin parpadeo, `theme-color` por esquema) | **Olimpo de día** (claro) y **Olimpo de noche** (oscuro, cielo estrellado): cambian la UI y la iluminación de la escena |
| Guía paso a paso con globos («Paso 1 de 4», se puede cerrar) | Tutorial de la primera partida guiado por el búho de Atenea |
| Barra superior con iconos (deshacer, rehacer, ayuda, ajustes, tema) | Barra de acciones con iconos grandes, en la zona del pulgar |
| CSP estricta en `<meta>` (`default-src 'self'`) | La misma idea, sin `connect-src` externo: refuerza el «cero red» |
| Etiquetas y textos en minúscula inicial, tono directo | Igual |

Lo que cambia respecto a egunsaio: colores mucho más saturados, botones-bloque con relieve
pixelado en lugar de los planos, y esquinas «escalonadas» en píxeles (2–3 escalones con
`clip-path`). Conservan la suavidad de sus radios de 0,5–1 rem, pero en clave voxel.

**Tokens de color** (v2, más saturados; la escena 3D es el fondo y la UI solo la enmarca):
| Nombre | Hex | Uso |
|---|---|---|
| Egeo (marca) | `#0FA3B8` (oscuro `#0B6E7F`) | Color de marca, botones secundarios, cabeceras; heredero del turquesa de egunsaio |
| Cielo | `#3BA7F0` | Cielo de la escena de día |
| Mármol | `#F5F7FF` | Bando blanco, texto sobre colores oscuros |
| Oro solar | `#FFC233` | Acción primaria, último movimiento, turno de blancas |
| Obsidiana violeta | `#3A2A6B` | Bando negro, contornos gruesos de botones, texto sobre colores claros |
| Fuego del Estigia | `#2EE6C5` | Turno de negras, jugadas legales, foco |
| Olivo | `#6BCB3B` | Confirmaciones, victoria, vegetación del entorno |
| Brasa | `#FF4136` | Jaque y acciones destructivas; siempre con icono, nunca solo color |

Los bandos quedan como **mármol y oro (Olimpo)** contra **obsidiana violeta y fuego turquesa
(Inframundo)**: mucho contraste de luminosidad y de tono, y siguen siendo distinguibles con
daltonismo.

**Toque para niños (propuesta)**: un búho de Atenea en vóxeles como mascota. Da la bienvenida,
explica cómo instalar la app y reacciona a los finales de partida. Es opcional y se puede
desactivar.

**Tipografía** (dos familias, autoalojadas, OFL):
- *Pixelify Sans* para títulos, nombres de nivel y números del marcador (cifras tabulares).
- *Atkinson Hyperlegible Next* (la de egunsaio) para texto corrido, ajustes e historial: legibilidad a tamaño pequeño, buen soporte de tildes y de la «ñ».
- El logotipo «Xakolimpo» no es texto: se construye en vóxeles dentro de la escena 3D.

**Lenguaje visual**: los botones son **bloques de colores** gruesos, con contorno obsidiana de
3 px y bisel pixelado (luz arriba a la izquierda, sombra abajo a la derecha). Al pulsarlos se
hunden con un pequeño rebote; sin `border-radius` uniforme ni sombras difusas. La greca (meandro) es el único adorno y tiene una función: marca el
borde superior de los modales y del panel del jugador al que le toca mover. Toda la audacia
visual va al tablero y al logotipo en vóxeles; la UI que los rodea es sobria.

**Pantalla de juego** (vertical, una mano):
```
┌──────────────────────────────┐  ← safe-area superior
│ ◆ Titán (bot)   ♟♟♞   ⋯piensa│  franja rival: sello, nombre, capturas, estado
├──────────────────────────────┤
│                              │
│        TABLERO 3D            │  último movimiento en oro, jaque = pulso brasa en el rey
│     (ocupa todo el ancho)    │  y borde del tablero teñido con el color del turno
│                              │
├══════════════════════════════┤  greca = es tu turno
│ ◆ Tú            ♙♙♗    Jaque!│  franja propia
├──────────────────────────────┤
│  [↶ Deshacer] [☰ Jugadas] [⚙]│  barra de acciones en la zona del pulgar (≥48 px)
└──────────────────────────────┘  ← safe-area inferior
```
En modo mesa (hot-seat), la franja superior y su barra se duplican y giran 180°.

**Menú principal**: la escena 3D de fondo con la cámara girando despacio alrededor del tablero
(quieta si `prefers-reduced-motion`), el logotipo en vóxeles arriba y una hoja inferior con:
*Continuar partida* (solo si hay una guardada, como acción primaria) · *Jugar contra el bot* ·
*Dos jugadores* · icono de ajustes. Configurar partida contra el bot: escalera de 10 niveles
(Mortal → Zeus), cada uno con su sello y una frase que describe
cómo juega (ver §3, «Niveles de dificultad»); color en tres bloques
grandes (Blancas / Negras / Al azar).

**Flujo de pantallas** como pila (menú → configuración → partida → modal); «atrás» siempre
desapila. Estados obligatorios: carga del motor, partida, promoción, confirmación de
abandonar/reiniciar, fin de partida (victoria/derrota/tablas con el motivo), ajustes, aviso de
actualización, ayuda de instalación en iOS.

**Textos**: verbos claros y en minúscula inicial («Deshacer jugada», «Rendirse»); el resultado
repite la acción («Por rendición»); una acción se llama igual en todas partes («Volver al menú»
en el menú de la partida y en el resultado); los errores dicen qué hacer, sin disculpas. El
aparato es «móvil» en español y «device» en inglés. Los textos con el nombre del otro jugador no
suponen su género («Bea no está disponible», no «conectado»).

**Revisión frente a estilos por defecto**: descartados el fondo crema, los botones-píldora, las
etiquetas en mayúsculas, la tipografía monoespaciada y las tarjetas iguales. La v1 (oro sobre
lapislázuli oscuro) se cambió porque se quedaba en un «lujo oscuro» genérico y no era lo bastante
alegre para niños. Riesgo de la v2: que tanto color resulte chillón. Se controla así: la saturación
alta va a las acciones y a los bandos, y las superficies grandes (cielo, mármol) son limpias.

## 4 quater. Rediseño 2D (decidido el 2026-12-08, sustituye a §4 y §4 bis)

Tras probar la v0.2, el usuario descarta el 3D vóxel: las piezas no se distinguían bien, los menús
no se parecían a egunsaio y los vóxeles parecían polígonos. Se valida una maqueta nueva:

- **Tablero plano visto desde arriba**, sin perspectiva (más claro para jugar). HTML + SVG; se
  eliminan Three.js, los vóxeles y la fuente pixel. Cada casilla es un `<button>` (accesible).
- **Piezas planas en SVG**, originales: silueta Staunton y detalle mitológico pequeño (casco con
  penacho, columna dórica, caballo alado, mitra, diadema, corona con cruz).
- **Cuatro estilos seleccionables** en Ajustes: *Mármol y bronce* (por defecto), *Cerámica ática*
  (terracota contra negro), *Marfil y lapislázuli* e *Infantil* (pedido el 2026-12-08: colores vivos
  pero armónicos, amarillo mantequilla contra violeta sobre crema y menta, acentos coral). Cada uno
  con su tablero y acentos.
- **UI de egunsaio**: fondo `#eef2f2`, superficies blancas, bordes finos `#dce3e7`, radio 8 px,
  tinta `#1b2b34`, iconos de línea, Atkinson Hyperlegible Next; tema claro/oscuro con sus tokens.
  Lo griego va en los acentos: greca, templo dórico del menú (mismo trazo que las piezas).
- **Contra el bot**: franjas de jugador arriba y abajo y barra Deshacer · Jugadas · Menú.
- **Modo mesa** (dos jugadores): el móvil plano entre ambos, el tablero no gira nunca. La franja
  de negras y sus piezas van giradas 180°. Sin barra: un botón de menú pequeño en cada lado; el menú
  se abre girado hacia quien lo pulsa y pausa la partida. Deshacer (sin confirmación del rival) va
  dentro del menú; «Rendirse» rinde a quien abrió el menú. «Ajustes» y «Volver al menú» solo están
  en el menú del jugador de abajo (el dueño del móvil, que lo ve al derecho; decisión del usuario).
- **Arrastrar con el dedo** además de tocar-tocar: la pieza sube por encima del dedo y se resalta
  la casilla de destino.
- **Capturas**: la pieza comida estalla en fragmentos cuando llega la atacante (solo se desvanece
  con `prefers-reduced-motion`).
- **Fondo de la partida** (pedido el 2026-12-09): en Ajustes, «Olimpo» por defecto (decidido el
  2026-12-09; «Liso» deja el fondo claro u oscuro de la app). «Olimpo» pone detrás del tablero una escena SVG propia de cada
  estilo, con versión de día y de noche. Rehechos en la v1.1 (2026-12-09): el tablero se apoya en
  un **suelo** dibujado con su misma perspectiva (la misma `project()`, mismo punto de fuga) y el
  paisaje queda **detrás del horizonte**, anclado al borde del fondo de ese suelo y no al borde de la
  pantalla; nada de nubes ni mar delante del tablero, que en perspectiva parecían tiradas en el
  suelo. Todo se mide en anchos de tablero desde su caja (unidades de contenedor), así que guarda
  las proporciones en cualquier pantalla. En perspectiva, en pantallas anchas el horizonte no sube
  del 18 % y el paisaje se ve a los lados y detrás. Con el tablero **plano** el horizonte va siempre
  justo encima del tablero (v1.1.1: antes el tablero tapaba la base del dibujo). Si el cielo no da
  para lo más alto (~145 unidades: el sol y su halo), el paisaje lejano se encoge en vez de cortarse,
  sin dejar de cubrir el ancho; en pantalla ancha y plano no queda cielo y se ve solo el suelo. *Mármol*: terraza de losas con greca dorada, mar de nubes tras el
  borde, cordilleras nevadas y la cumbre con el templo. *Cerámica*: patio con baldosas en rombo y
  greca; la pared pintada como un vaso (rayos, greca, palmetas, lengüetas) con ánforas; de noche,
  figuras rojas. *Lapislázuli*: terraza cicládica de losas con juntas encaladas, pretil blanco con
  macetas, el Egeo con islas y un promontorio con templo y cipreses. *Infantil*: césped con franjas
  de corte y margaritas, loma con matas de arbustos en flor, colinas con olivos y un Olimpo pequeño (sin arcoíris, que
  no gustó). La escena no recibe toques; el tablero conserva su marco y sus casillas, así que la legibilidad no cambia.
  **Acabado** (pedido el 2026-12-14, v2.2.1: más detalle y mejores acabados, «muy profesional, sin
  estridencias»). Se mantiene el dibujo plano con contorno de tinta de las piezas y se le añade un
  segundo tono a todo: caras en sombra en montañas, nieve, islas, nubes, macetas y setos; cielos de
  tres tonos con el resplandor del sol y de la luna; calima al pie del paisaje; el suelo se
  oscurece un poco hacia los lados y hacia quien mira, y recibe la sombra de lo que hay en el
  horizonte. El **tablero proyecta su sombra** en el suelo (antes parecía flotar): una para el
  tablero inclinado, con su perspectiva, y otra para el plano, en una capa colocada desde la caja
  del tablero y no desde el horizonte (en pantallas anchas no coinciden). *Mármol*: tercera
  cordillera en la calima, vetas y bisel en las losas, bordillo con cara y canto, vía sagrada
  hasta el templo, fuego en el templo de noche, un águila y un velo de bruma al pie de la cumbre (antes,
  bancos de nubes dibujadas: parecían una cenefa y se quitaron el 2026-12-14). *Cerámica*: hiedra en el borde, hilera de puntos, líneas de color añadido
  (rojo vinoso de día, blanco de noche), incisiones en las figuras, rayos y sombra en las ánforas,
  baldosas en dos tonos con tacos oscuros en los cruces. *Lapislázuli*: mar en degradado con la
  estela de luz bajo el sol o la luna, oleaje que se mece, un velero que sale de detrás del
  promontorio, pueblo blanco en la isla, cenefa de azulejos. *Infantil*: rayos del sol que giran,
  mariposas sobre el seto, matas de hierba y flores de colores entre las margaritas. De noche el
  cielo tiene tres capas de estrellas (antes casi todas quedaban fuera de la vista) y, muy de vez
  en cuando, una fugaz. Las nubes cruzan el cielo sin vuelta atrás, en dos alturas. Técnica: la
  geometría pasa a `src/lib/ui/scenery.ts` (con tests); cada parte que se mueve es un `<svg>`
  pequeño, un «parche» del paisaje de su tamaño justo (antes cada capa medía el paisaje entero),
  así que hay más movimiento con menos memoria de GPU. Todo sigue parado con «Fondo animado»
  apagado o con `prefers-reduced-motion`.
- **Solo en vertical en el móvil** (decidido el 2026-12-09): el manifiesto fija `portrait` (Android
  instalada); iOS no deja bloquear el giro a una web, así que un móvil tumbado (táctil y de menos
  de 500 px de alto) muestra un aviso «Gira el móvil» a pantalla completa que bloquea la app y
  pausa el reloj (salvo entre dos móviles). Tablets y ordenador funcionan en horizontal. Se
  descartó girar la vista con CSS (barras del sistema y gestos quedan de lado) y adaptar el juego a
  horizontal en el móvil (el tablero queda pequeño; el modo mesa solo tiene sentido en vertical).
  En la v1.0, `main.ts` reescribía la etiqueta `viewport` tras cada giro contra un margen seguro
  desfasado (bug 191363 de WebKit). Se quitó en la v1.1 (2026-12-09): en el iPhone con la app
  instalada, tras girar y volver, lo dibujado quedaba más abajo que la zona que recibe los toques
  hasta cerrar la app. Ahora solo se devuelve el documento a su sitio si un giro lo deja desplazado.

## 4 ter. Skills de agente usadas en el desarrollo

Revisadas el 2026-12-07 (contenido leído antes de proponerlas). Se usan como guía de trabajo,
no forman parte del juego ni del repositorio.

| Skill | Origen / licencia | Para qué | Notas |
|---|---|---|---|
| `frontend-design` | Anthropic (ya instalada) | Dirección visual de menús y HUD | Usada para §4 bis |
| `modern-web-guidance` | ya instalada | APIs web actuales (diálogos, safe areas, view transitions, INP) | Antes de escribir HTML/CSS/JS de cliente |
| `webapp-testing` | Anthropic (ya instalada) | Playwright: capturas móviles y e2e | Cierre de cada iteración |
| `threejs-game-ui-designer`, `threejs-gameplay-systems` (solo `game-feel.md`), `threejs-aaa-graphics-builder`, `threejs-aaa-vfx-builder`, `threejs-debug-profiler`, `threejs-qa-release` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills), MIT | UI de juego, game feel, presupuestos de render móvil, efectos (captura → la pieza estalla en vóxeles), perfilado, QA con inspección del canvas | **Excluidas** `threejs-3d/image/audio-generator` (usan APIs externas de pago y contradicen «assets generados por código»); no usamos su plantilla de proyecto ni su sondeo de credenciales |
| `game-ui-ux`, `game-feel`, `camera-systems`, `save-systems`, `performance-optimization`, `audio-design` | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills), Apache-2.0 | Principios independientes del motor: pila de pantallas, accesibilidad, reducción de movimiento y destellos, guardado versionado, mezcla de audio | Sus ejemplos son de Godot/Unity; se usan solo como principios |

Descartadas: `web-games`/`mobile-games` (sickn33), demasiado genéricas y sin nada que no
cubran las anteriores; `game-ux-ui-skill` (SillyToolValley), su método consiste en copiar
pantallas de juegos ya publicados, lo que choca con «inspirado en, nunca copiado».

**Instalación (no se versionan; `.claude/skills/` está en `.gitignore`).** Versiones auditadas:
- `majidmanzarpour/threejs-game-skills` @ `8cbda8b` (MIT): copiar solo las seis carpetas de la tabla.
- `gamedev-skills/awesome-gamedev-agent-skills` @ `38c4a02` (Apache-2.0): copiar solo las seis de la tabla.
- Copiar también sus ficheros LICENSE junto a las skills y anotar la procedencia en
  `.claude/skills/SOURCES.md`.
- Auditoría del 2026-12-07: sin instrucciones maliciosas. **Edición obligatoria** tras instalar:
  en `threejs-aaa-graphics-builder/SKILL.md`, borrar el párrafo que ordena sondear credenciales
  de APIs y usar por defecto generadores externos de pago.
- Si se instala otra versión, repetir la auditoría antes de usarlas.
- `frontend-design`, `modern-web-guidance` y `webapp-testing` son plugins de Claude Code a nivel
  de usuario: hay que tenerlos instalados en cada ordenador.

Las instrucciones del usuario y este plan prevalecen sobre las de las skills. Por ejemplo, la
pauta de `threejs-game-director` de «no cerrar turno hasta llegar al nivel premium» no se aplica:
mandan las iteraciones validadas.

## 5. Licencias

- Código: **GPL-3.0-or-later**. Assets originales: **CC BY-SA 4.0** (`assets/LICENSE`).
- Dependencias previstas y compatibilidad con GPL-3:
  - Stockfish (GPL-3) ✔ — se distribuye su WASM; incluimos aviso, licencia y enlace al código fuente correspondiente. Verificar también la licencia de la red NNUE incluida.
  - chess.js (BSD-2) ✔, Three.js (MIT) ✔, Svelte (MIT) ✔, Workbox (MIT) ✔, fuente OFL ✔.
- `THIRD_PARTY_NOTICES.md` revisado en local con `npm run licenses:check` (comprobación de licencias de dependencias de producción con una lista permitida).
- `ASSETS.md` documenta el origen de cada asset (casi todo generado por código).
- Nada de nombres, texturas, sonidos, fuentes ni logos de Minecraft/Mojang.

## 6. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Peso de Stockfish (varios MB) vs «carga rápida» | Build lite de un hilo; descarga diferida en segundo plano; precache; el bot mínimo en JS cubre el nivel 1 mientras tanto |
| Stockfish demasiado fuerte para principiantes | Muestreo guiado en los niveles 2–5 y bot mínimo en el nivel 1 |
| Un nivel no gana al anterior, o juega distinto según el aparato | Sin Elo (v2.0); niveles limitados por profundidad o nodos, no por tiempo; calibración entre vecinos; recalibrar al cambiar de versión de Stockfish |
| Multihilo imposible sin cabeceras especiales | Un solo hilo; suficiente para «muy fuerte» en móvil |
| Rendimiento WebGL en gama media | Render bajo demanda, geometrías mergeadas/instanciadas, niveles de calidad, presupuesto de draw calls y FPS medido en e2e |
| Peculiaridades de iOS (sin aviso de instalación, audio solo tras gesto, sin `navigator.vibrate`) | Pantalla de ayuda «Añadir a pantalla de inicio» en iOS; desbloqueo de audio en primer toque; la háptica será solo Android (limitación de la plataforma) |
| Legibilidad de piezas voxel a tamaño pequeño | Siluetas validadas con capturas a 360 px antes de añadir detalle; cámara y escala ajustadas para vertical |
| Cachés de SW que rompen una partida | Actualización solo por acción del usuario; estado persistido y versionado |
| La revisión automática es lenta en móviles modestos | Tiempo fijo por posición, análisis progresivo en el worker, resultado guardado; se puede cancelar |
| El reloj se desincroniza o se pierde al cerrar la app | Tiempos guardados tras cada jugada; pausa en segundo plano; cálculo con marcas de tiempo (`performance.now()`), no contando ticks |
| Licencias de dependencias | `npm run licenses:check` en local + aviso de terceros |

## 7. Hoja de ruta

Cada iteración cierra con: tests en verde, build limpia, revisión visual en viewport
móvil (capturas Playwright), README al día, etiqueta `vX.Y.0` y resumen.

- **v0.1 — Jugable de punta a punta** (arte provisional)
  Andamiaje (Vite/TS/Svelte/Three), licencias, README/CONTRIBUTING. Núcleo de reglas
  con tests (perft, posiciones especiales, tablas). Tablero 3D y piezas voxel provisionales,
  tocar-tocar con resaltado de jugadas legales y último movimiento, indicador de turno y jaque.
  Bot (Stockfish en worker + muestreo guiado + bot mínimo; los 10 niveles con Elo provisional), elección de color. Hot-seat con
  giro de cámara. Selector de promoción, deshacer, reiniciar, abandonar, historial.
  Persistencia. Ajustes básicos. PWA instalable y offline con aviso de actualización.
- **v0.2 — Arte**: dirección elegida aplicada: piezas voxel definitivas, tablero, entorno,
  texturas procedurales, paleta, tipografía, iconos y splash, menús con estilo.
- **v0.3 — Rediseño 2D** (§4 quater): tablero y piezas SVG, tres estilos, UI de egunsaio, modo
  mesa, arrastrar, capturas que estallan.
- **v0.4 — Animación y game feel** (lo que quede): arrastrar, arcos de movimiento, capturas (la pieza se
  rompe en vóxeles), pulso de jaque, secuencia de final, transiciones de menús, háptica,
  diseño sonoro completo, `prefers-reduced-motion`.
- **v0.5 — UX y pulido**: calibración automática del Elo, accesibilidad, ayuda de instalación
  en iOS. (La revisión de partidas pasa a la v0.6; la autodetección de calidad gráfica se
  descarta: era para el 3D, eliminado en la v0.3.)
- **v0.6 — Historial y revisión** (§7 bis): historial completo de partidas con borrado de una,
  de una selección o de todas; repaso jugada a jugada y revisión automática con explicaciones,
  offline y en segundo plano.
- **v0.7 — Reloj** (§7 bis): partidas con reloj opcional (bala, blitz, rápida, clásica), contra
  el bot y entre dos personas, elegido al empezar la partida; el bot gestiona el tiempo según su
  nivel. Va después de la v0.5 porque necesita los niveles ya calibrados.
- **v0.8 — Vista en perspectiva** (§7 bis): tablero inclinado, como sentado a la mesa, con las
  piezas de pie; **vista por defecto** contra el bot y entre dos dispositivos (la plana sigue
  como opción; el modo mesa, siempre plano). CSS 3D, sin volver a Three.js.
- **v0.9 — Partida entre dos dispositivos** (§7 bis): cada persona en su móvil, conectados
  directamente por la red local (WebRTC) y emparejados con un código QR, sin servidor.
- **v1.0 — Publicación**: auditoría de rendimiento (Lighthouse sobre la build en local, peso del
  bundle), capturas y demo en el README, revisión de licencias y de `npm audit`, despliegue final
  (Vercel despliega al subir a `main`). Hacer público el repositorio queda **fuera de la v1.0**
  (decisión del usuario, 2026-12-09): se hará más adelante con el interruptor `SOURCE_PUBLIC`. Las pruebas en
  móviles reales las ha ido haciendo el usuario durante el desarrollo; no forman parte de la v1.0.
  Ajustes incluidos en la v1.0 (2026-12-09): fondo «Olimpo» detrás del tablero (por defecto, uno
  por estilo, de día y de noche), aviso «Gira el móvil» en horizontal, arreglo del margen seguro
  de iOS tras girar, margen de la franja del rival, arrastre con ratón bajo el puntero, tablero en
  perspectiva oculto durante el deslizamiento entre pantallas, y README con capturas nuevas y el
  enlace a la demo.
  Revisión de licencias y `npm audit` (2026-12-09): todas las dependencias del lockfile tienen
  licencia compatible con GPL-3 (`npm run licenses:check`). La build lleva ahora el texto de cada
  licencia empaquetada en `licenses.txt` (generado por `scripts/sync-notices.mjs`, se lee en Ajustes ›
  Acerca de › Licencias): la minificación quitaba los avisos que piden MIT, BSD, Apache y OFL. `npm audit`
  marcaba 4 avisos moderados en `glob`/`minimatch`, solo de build (vía `workbox-build`); se fuerza
  `glob` 14.0.9 dentro de `workbox-build` (`overrides`), con el mismo precache. 0 vulnerabilidades.
  Sección «Acerca de» al final de Ajustes, como en las apps nativas: versión, código fuente ↗,
  licencias › (pantalla propia que lee `licenses.txt`, con el texto reflowado para el móvil) y
  autor ↗. El menú principal se queda sin pie de enlaces (se borra `Credits.svelte`).
  Mientras el repositorio fue privado, la fila «Código fuente» se ocultaba y la app no mencionaba
  su propia licencia (`SOURCE_PUBLIC = false` en `src/ui/links.ts`). Desde la v1.2.2 es público
  (`true`): enlace al código, GPL-3.0-or-later en Ajustes y en `licenses.txt`, y mapas de código
  en la build.
- **v1.1 — Tablero libre y partidas con ventaja** (pedido el 2026-12-09; ver §7 ter). Cerrada el
  2026-12-09 (ver registro).
- **v1.4 — El bot, al otro lado de la mesa** (pedido el 2026-12-11, tras el primer vídeo de
  Xakolimpo, donde el Pastor hacía de rival detrás del tablero). Contra el bot y con el fondo
  «Olimpo», la figura del bot de la escalera (`BOT_SHAPES`, coloreada como allí) se pone de pie en el
  cielo, detrás de sus piezas: la base queda tapada por el borde lejano del tablero (más hundida en
  perspectiva, donde la fila del fondo queda delante). Se coloca desde la caja del tablero y toma el
  alto que quepa (hasta 0,46 anchos de tablero en perspectiva y 0,36 en plano); si queda por debajo
  de 72 px, no se pone. **Reacciones** a la jugada del jugador (`src/app/reaction.ts`): al perder una
  pieza se encoge y aprieta los ojos con un «¡ay!»; con el jaque (también si además come) se echa atrás,
  tiembla y abre los ojos con un «¡uh-oh!» que baja; con el mate se hunde, gris y con los ojos cerrados, hasta la partida
  siguiente o deshacer. La cara se anima por el rol `eye` de cada dibujo (ojos, cejas y boca a la
  vez), así que sirve para los diez sin datos por figura. **Voces** sintetizadas (vocales cantadas
  con dos formantes y vibrato), con tono y timbre propios de cada nivel; Zeus, con trueno. Con
  `prefers-reduced-motion` solo cambia la cara. **Tablero plano**: comprobado en Pixel 7 (cabe) y en
  iPhone 14 y SE (no queda cielo: el tablero plano ocupa casi todo el alto). Cuando la figura no
  cabe o el fondo es «Liso», reacciona el retrato de la franja del bot. No se encoge el tablero para
  hacerle sitio: manda la legibilidad.
- **v1.5 — La derrota del bot, a lo grande** (pedido el 2026-12-11, tras el vídeo del Hoplita). Con
  el mate la partida ha terminado, así que la figura de la mesa puede tomarse su tiempo sin distraer:
  salta del susto, tiembla con los ojos muy abiertos, **deja caer lo que lleva** y se hunde, gris y
  con los ojos cerrados (≈ 2,6 s, animaciones CSS de una vez que acaban quietas). Lo que cae es una
  parte de su propio dibujo (`BOT_DROPS` en `src/ui/bots.ts`: índices en `BOT_SHAPES`, pivote y
  posición final): el remolino del Mortal se aplasta, el Pastor suelta el cayado, al Hoplita se le
  cae la cresta sobre la visera, el Atleta el disco, el Héroe la maza, el Semidiós la espada, al
  Titán se le escapa la esfera, al Oráculo se le apaga el humo, el Olímpico suelta la lira y Zeus
  el rayo. Cada caída suena (madera, bronce, piedra, cuerdas, siseo; `Sfx.drop`), lanzada por el
  inicio de su animación, así que solo suena si la figura está a la vista. No se añaden objetos
  nuevos (la lanza y el escudo del Hoplita son solo del vídeo) y el retrato de la franja conserva la
  reacción corta: recorta la figura. Con `prefers-reduced-motion`, directamente la pose final.
- **v1.6 — El cielo a su hora** (pedido el 2026-12-13). Cuarta opción de tema, **«Automática»** («Según la hora» en la v1.6.0),
  por defecto para quien no había elegido tema (quien guardó «Sistema», «Clara» u «Oscura» lo
  conserva). Toda la interfaz es clara de la salida a la puesta del sol y oscura el resto (decisión
  del usuario: un menú blanco bajo un cielo de noche quedaría raro). El sol cruza el cielo de
  izquierda a derecha entre el amanecer y la puesta, y la luna igual durante la noche; unos 40 min
  a cada lado de la salida y la puesta, el cielo se tiñe de naranja desde el horizonte. **Sin pedir
  la ubicación** (sería un aviso de permiso): la zona horaria del navegador nombra una ciudad
  (tabla de ~60 zonas de `src/core/sky.ts`; si no está, latitud 40° y el meridiano del reloj) y el
  amanecer y la puesta salen del algoritmo de baja precisión de la NOAA (error de pocos minutos),
  con sol de medianoche y noche polar. Se recalcula una vez por minuto con un temporizador de un
  solo uso y al volver la app a primer plano; nada corre si el tema no es por la hora. En el menú el
  sol asoma sobre el frontón a mediodía y se pone tras las colinas (recortado por su silueta); en
  el fondo de partida sube rápido por encima de las cordilleras (arco «levantado») y se pone tras
  ellas o en el mar. Cerámica no tiene cielo: solo cambia de día a noche.
- **v1.7 — Estadísticas anónimas** (pedido el 2026-12-13). Para aprender a atraer visitas y
  hacer SEO (decisión del usuario, plan Hobby de Vercel): **Vercel Web Analytics**, que da visitas,
  visitantes (hash diario, sin cookies), páginas, referencias, UTM, país, dispositivo, sistema y
  navegador. En Hobby no hay eventos propios, y no se añaden. Excepción a la regla de red,
  acotada así:
  - Sin dependencia (hasta la v2.0; desde la v2.1, con el paquete oficial): `src/app/analytics.ts` monta la cola `window.va` y añade
    `/_vercel/insights/script.js` como lo hace el paquete `@vercel/analytics` (mismo origen, la CSP
    sigue en `'self'`). Solo si la build se hizo con `VERCEL=1` (`__VERCEL_ANALYTICS__`): en
    cualquier otro hosting `dist/` no carga nada.
  - Se carga al final del arranque y una sola vez: se envía una visita al abrirla y nada durante
    la partida. (Desde la v2.0 cada pantalla tiene su URL y el script cuenta cada cambio como
    visita: `AnalyticsGate` dejaba salir solo la primera. Desde la v2.2.3, una por pantalla que se
    abre, para ver la navegación: decisión del usuario. Desde la v2.2.4 la app envía cada vista
    ella misma tras abrir la pantalla, con el seguimiento automático del script apagado: este no
    cuenta `replaceState`.) Sin conexión o con bloqueador, no cuenta y nada
    falla. El service worker no lo precachea ni lo intercepta.
  - `beforeSend` (`src/core/analytics.ts`, con tests) deja salir solo origen, ruta y `utm_*`:
    nunca el hash, donde viajan las invitaciones entre dispositivos.
  - Ajuste **«Estadísticas anónimas de uso»** en Ajustes › Privacidad, **activado por defecto**
    (decisión del usuario), también para quien ya tenía ajustes guardados. Apagarlo descarta todo
    envío desde ese momento. Con Global Privacy Control, Do Not Track o un navegador automatizado
    no se carga.
  - Complemento sin código: Google Search Console verificado por DNS (búsquedas, posición, clics).
- **v2.0 — SvelteKit** (pedido el 2026-12-13). La app pasa de Vite + Svelte con una sola URL a
  **SvelteKit 3** con `adapter-static` y una ruta por pantalla (§2, §3): direcciones propias,
  botón atrás del sistema, recarga en la misma pantalla. Decisiones del usuario: rutas reales (no
  una sola ruta), URLs limpias en la raíz del dominio (no router por hash; una subruta pide
  recompilar con `BASE_PATH`) y la migración sola, sin cambios visibles, antes de la analítica
  estándar. Service worker propio de SvelteKit en lugar de vite-plugin-pwa; la CSP la genera
  SvelteKit con hashes.
- **v2.1 — Sin pista y analítica estándar** (pedidos el 2026-12-13, hecha en la v2.1.0). Fuera el botón
  «Pista» de la partida contra el bot y de la práctica (§3, «Niveles de dificultad»): la barra
  vuelve a Deshacer · Jugadas · Menú.
  Analítica: Vercel Web Analytics con el
  paquete oficial `@vercel/analytics` (`injectAnalytics` de `@vercel/analytics/sveltekit`) en vez
  del montaje propio de la v1.7, conservando lo acordado: solo en builds de Vercel, ajuste de
  Privacidad, GPC/DNT, URL limpia y una visita por apertura (`beforeSend`; una por pantalla desde la v2.2.3). Cambia la regla «sin
  `@vercel/*`» de CLAUDE.md y §2. Cuidado: en desarrollo el paquete carga un script de depuración
  desde un dominio de Vercel; no inyectarlo con `dev`.
  Hecho así: la versión estable (2.0.1) declara SvelteKit 1 y 2, y su `injectAnalytics` lee
  `$app/stores`, que SvelteKit 3 quitó (lanza un error al suscribirse); solo una canary declara
  SvelteKit 3. Se usa su entrada genérica, `inject`, que no depende de SvelteKit, con un
  `overrides` de npm para el aviso de dependencias. Cuando una versión estable admita SvelteKit 3,
  valorar pasar a `injectAnalytics`, que hace lo mismo que el montaje de la v2.2.4 (seguimiento
  automático apagado y una `pageview` por cambio de página).
- **v2.0 (más) — Bots sin Elo y Fondos vivos** (pedidos el 2026-12-13, dentro de la v2.0).
  Escalera sin Elo y con el mismo nivel en cualquier dispositivo (§3, «Niveles de dificultad»).
  Fondos vivos (antes propuesta para la v1.7, la v1.8 y la v2.2): animación sutil pero perceptible,
  solo CSS, nada cerca del tablero, quieta con `prefers-reduced-motion` y con el interruptor
  «Fondo animado» en Ajustes (activado por defecto). Menú: nubes que derivan, estrellas que
  titilan. Mármol: nubes, mar de nubes y estrellas; Lapislázuli: gaviotas, destellos en el mar,
  cipreses que se mecen, estrellas; Infantil: nubes, gaviotas, luciérnagas, estrellas. Cerámica:
  la franja de palmetas pasa a ser una procesión de figuras originales de figuras negras
  (corredores, jinetes, delfines; rojas de noche) que avanza muy despacio, como si girara el vaso;
  una mancha de sol que recorre la pared con la hora (con el tema «Automática») y, de noche, una
  lámpara de aceite encendida en la cornisa. Cada parte que se mueve es una capa propia (un
  `<svg>` apilado) movida solo con `translate`, `opacity` o `transform`: la anima el compositor
  sin repintar el dibujo.
- **v2.2 — Base indexable** (decidido el 2026-12-13, §7 quater, hecha en la v2.2.0). Pantallas en el grupo
  `(app)` sin SSR y la raíz libre para las páginas con SSR; el `<head>` de cada página lo escribe
  `src/hooks.server.ts` al prerenderizar (título, descripción, `canonical`, `noindex` en las
  pantallas de estado, Open Graph con imagen, JSON-LD) y la principal lleva una introducción en
  HTML, visible en cada arranque con la fuente de la marca y el título donde lo pondrá el menú; `sitemap.xml`, `robots.txt` y `llms.txt` prerenderizados. Sin cambios visibles en la app
  salvo el título de la pestaña, que sigue a la pantalla. Tests unitarios y e2e del HTML
  prerenderizado de cada página.
- **v2.3 — Contenido** (§7 quater): páginas de los grupos A (dos dispositivos sin
  internet), B (sin conexión) y C (sin anuncios, sin cuenta, código abierto), y preguntas
  frecuentes, en `es` y `en`.
- **v2.4 — Principiantes, modo mesa y datos** (§7 quater): «Los 10 rivales del Olimpo»
  (grupos D y F), dos jugadores en un móvil (grupo E) y lo que pidan los datos de Search
  Console; se recortan las páginas sin impresiones.

**Ideas sin versión**
- **Pista para principiantes** (anotada el 2026-12-13, al quitar la pista de motor): entre las
  jugadas casi tan buenas como la mejor, la más sencilla (sin sacrificios; mejor capturar una pieza
  indefensa, defender la propia o dar mate en una), con una línea que diga por qué, del mismo motor
  de explicaciones que la revisión («Tu caballo está atacado: defiéndelo»). Necesita diseño propio
  y probarla con principiantes antes de volver a la barra.

## 7 ter. Tablero libre y partidas con ventaja (v1.1, decidido el 2026-12-09)

Prioridad del usuario: **que esté bien hecho y que la UI sea coherente con el resto** (menús,
selección de piezas, hojas, segmentados, iconos de línea, textos cortos).

### Tablero libre (practicar posiciones de un libro)
- Entrada en el menú principal: «Tablero libre». Pantalla propia, como la de elegir nivel: barra
  con atrás y título, el tablero y debajo los controles.
- Colocar piezas: una **paleta** con las seis piezas de cada color y una goma; se elige una y se
  toca la casilla (tocar de nuevo con la misma pieza la quita). Las piezas del tablero se pueden
  arrastrar a otra casilla o fuera del tablero para quitarlas. «Posición inicial», «Vaciar» y
  «Girar tablero».
- Paleta: rejilla de 7×2 (piezas blancas + «mover», piezas negras + goma), con la elegida en el
  tono primario suave y anillo, y una frase debajo que explica la herramienta.
- Opciones de la posición, como en Lichess: quién mueve (segmentado con reyes) y una fila
  «Enroques y captura al paso» con resumen que abre su propia hoja (chips; los enroques imposibles
  según dónde estén rey y torres salen desactivados, y la captura al paso solo aparece si la hay).
  Los enroques «deseados» se recuerdan aunque ahora no sean posibles; al FEN solo van los
  efectivos. Copiar y pegar **FEN** desde la barra superior: la hoja explica qué es FEN y tiene
  tres acciones iguales, Copiar, Pegar (lee el portapapeles y carga directamente) y Cargar (activa
  solo si el texto cambia).
- Maquetación: el tablero se encoge en pantallas bajas (`100dvh − 32rem`, mínimo 15rem) para que
  «Jugar desde aquí» quede siempre a la vista; lo demás se desplaza, con un degradado abajo solo
  cuando hay más contenido (línea de tiempo de scroll; sin soporte no hay degradado).
- **Validación** antes de jugar (reglas habituales): un rey por bando, ningún peón en la 1.ª u
  8.ª fila, como mucho 8 peones y 16 piezas por bando, el bando que no mueve no puede estar en
  jaque y la posición no puede estar ya terminada. chess.js no comprueba lo del jaque ni los
  enroques imposibles, y Stockfish no admite esas posiciones: lo hace `src/core/position.ts`. El
  aviso dice qué falla, en una frase.
- «Jugar desde aquí»: **mueves tú los dos bandos** (sin reloj, deshacer libre, la vista de
  tablero elegida en Ajustes, «Girar el tablero» en el menú, sin abandonar) o **contra el bot** (eliges color y nivel). Desde ahí rigen las reglas
  completas: mate, ahogado, material insuficiente, 50 movimientos y repetición. En la partida,
  «Editar posición» vuelve al tablero libre con la posición actual. La última posición del editor
  se recuerda.
- Las partidas se guardan en el historial y se revisan como las demás (con su FEN inicial).

### Partidas con ventaja (retiradas en la v1.2, 2026-12-09)
- En la v1.1 había un botón «Ventaja» junto a «Reloj» para empezar sin un peón, un caballo, una
  torre o la dama. Se quitó por decisión del usuario: aportaba poco y el tablero libre hace lo
  mismo y más (quitar cualquier pieza o varias, cualquier posición). Menos botones en la pantalla
  de rival, sin hoja propia ni lógica de ventaja entre dispositivos. Las partidas con ventaja ya
  guardadas siguen en el historial como partidas desde una posición.
- En la sala del amigo, una posición del tablero libre («Jugar con …» desde «Jugar desde aquí») se
  muestra en miniatura, con un botón para quitarla; quien recibe la propuesta ve la miniatura. Una
  propuesta con una posición no jugable se rechaza sola. Si el otro móvil tiene una versión antigua
  del protocolo (que ignoraría la posición), «Jugar con …» se desactiva y se explica que debe
  actualizar. En la revancha la posición se mantiene y los colores se cambian.
- Las partidas desde una posición libre (y las de ventaja de la v1.1) **no cuentan** para el récord de cada nivel
  ni para la sugerencia de subir o bajar de nivel.

## 7 bis. Historial, revisión y reloj (añadido el 2026-12-08, propuesta)

### Historial (v0.6)
- Cada partida terminada se guarda: fecha, modo, nivel y color, resultado y motivo, jugadas
  (UCI), control de tiempo y relojes. Se guarda en **IndexedDB** (API nativa, sin dependencias):
  `localStorage` se queda corto con cientos de partidas. Un registro ocupa menos de 1 KB.
- Pantalla «Partidas» desde el menú principal: lista por fecha, de la más reciente a la más
  antigua, con rival, resultado, número de jugadas y miniatura de la posición final.
- Borrado: **una** (menú de la fila o deslizar), **selección** (modo selección con casillas y
  «Borrar N») y **todas** (con confirmación). Tras borrar, aviso con «Deshacer» durante unos
  segundos en lugar de pedir confirmación para una sola.
- Abrir una partida: tablero con controles anterior/siguiente, inicio/fin y lista de jugadas
  pulsable.

### Revisión automática (v0.6)
- **Solo con la partida terminada** (decisión del usuario, 2026-12-08): nunca durante una
  partida en curso. Se ofrece desde el diálogo de resultado y desde el historial.
- **Offline y ágil**: Stockfish lite (el mismo worker) analiza cada posición con un tiempo fijo
  pequeño (~100–150 ms). Una partida de 40 jugadas se revisa en unos 10 s en un móvil medio. Los
  resultados aparecen poco a poco mientras se analiza, se puede seguir navegando y se guardan
  con la partida para no repetir el análisis.
- Cada jugada se clasifica por lo que cambia la probabilidad de ganar (a partir de la
  evaluación): mejor, buena, imprecisión, error o error grave. También se muestran la gráfica de
  la ventaja, la mejor jugada (con flecha) y los momentos clave.
- **Explicaciones con plantillas, no con IA**: se deducen de la línea del motor y de las reglas.
  Por ejemplo, «había mate en 2», «dejas el caballo sin defender», «pierde la dama tras …», «no
  aprovechas la captura de la torre», «permite una horquilla». Son explicaciones honestas pero
  limitadas: no sustituyen a un entrenador.
- Si el motor no está disponible, solo se ofrece el repaso jugada a jugada.

### Reloj (v0.7)
- **Opcional y a mano**: se elige en la misma pantalla en la que se empieza la partida (la
  escalera del bot y el inicio de «Dos jugadores»), no en Ajustes. Por defecto, «Sin reloj», y
  se recuerda la última elección.
- Controles estándar, con incremento Fischer (minutos + segundos por jugada):
  - **Bala**: 1+0, 2+1.
  - **Blitz**: 3+0, 3+2, 5+0, 5+3.
  - **Rápida**: 10+0, 10+5, 15+10.
  - **Clásica**: 30+0, 30+20.
- Perder por tiempo sigue las reglas: si al rival no le queda material para dar mate, son tablas.
- Relojes en las franjas de jugador (en modo mesa, girados hacia cada uno). Por debajo de 10 s
  se muestran las décimas y el reloj se tiñe de rojo, con un aviso sonoro opcional. Se actualiza
  con temporizadores de un solo uso, sin bucles `requestAnimationFrame`.
- Una partida en curso nunca se pierde: se guardan los tiempos tras cada jugada. Si la app pasa a
  segundo plano, el reloj se pausa.
- **Bot con reloj**: el tiempo que piensa sale de su nivel y del reloj que le queda. Los niveles
  altos reparten bien el tiempo (una fracción del restante más el incremento). Los bajos piensan
  más despacio, lo administran peor y, con poco tiempo, juegan peor: más temperatura y más
  despistes en el muestreo. Así un bot flojo puede perder por tiempo o hundirse en los apuros,
  como una persona. Se ajusta con partidas automáticas entre niveles, igual que la calibración
  del Elo.
- **Ritmo según la posición** (decisión del usuario, 2026-12-15: con reloj el bot esperaba hasta
  20 s por jugada en 10+0, igual en una recaptura que en una posición difícil, y no era natural).
  El presupuesto de una jugada normal no pasa de 4,5 s (`CEILING_MS`), quede el tiempo que quede,
  y cada jugada lo multiplica por un factor entre 0,12 y 1,6 (`tempo`): la jugada única sale al
  instante; una recaptura, en un tercio; la apertura acelera desde 0,3 hasta el ritmo normal en
  la jugada 8; en jaque, algo más rápido; con pocas jugadas legales, menos, y con muchas, más.
  Los niveles con muestreo (2–5) ven además la lista del motor: si una candidata destaca (ninguna
  otra a menos de 40 centipeones) van más rápido, y con tres o más parecidas, más despacio. Los
  niveles 6–10 piden una sola jugada al motor y no tienen esa lista (pedirla cambiaría su fuerza
  calibrada): se guían solo por lo demás. Los que administran bien (7–10) siguen sin gastar nunca
  más de la mitad de su reloj en una jugada.
- Decidido (2026-12-08): en partidas con reloj no hay «Deshacer» contra el bot (ni «Pista», que
  desde la v2.1 no existe en ninguna partida). El menú de la partida pausa el reloj, entre dos
  personas en un móvil y, desde la v2.2, también contra el bot (decisión del usuario, 2026-12-14:
  el menú decía «Partida en pausa» con el reloj en marcha, y «Volver al menú» ya lo paraba). Entre
  dos móviles sigue en marcha, porque el otro juega: su menú dice «La partida sigue en marcha».

### Vista en perspectiva (v0.8)
- Pedida por el usuario el 2026-12-08. **Contra el bot y en la partida entre dos dispositivos**
  (v0.9), donde cada jugador tiene su propio móvil. En el modo mesa el móvil está plano entre dos
  personas y la vista cenital es la única justa para ambos: ahí sigue plana.
- **Por defecto, en perspectiva** (decisión del usuario, 2026-12-08). La vista plana sigue
  disponible con «Vista: en perspectiva / plana», al alcance desde la partida (no solo en
  Ajustes). Manda la legibilidad: si en algún estilo o tamaño las piezas lejanas no se
  distinguen, se reduce la inclinación antes de cambiar el valor por defecto.
- **Cómo**: el tablero se inclina con `transform: perspective() rotateX()` (unos 30–40°). Las
  piezas no se inclinan con él: se colocan sobre su casilla y se giran al revés para quedar de
  pie mirando al jugador, como figuras recortadas, con su sombra en el suelo. Las filas lejanas
  se ven más pequeñas de forma natural. Se reutilizan las piezas SVG actuales; no hacen falta
  modelos 3D ni Three.js.
- **Entrada**: tocar y arrastrar necesitan pasar del punto de la pantalla a la casilla con la
  proyección inversa (hoy es un cálculo lineal). Las animaciones (deslizar, saltar, estallar,
  caer el rey) se revisan en esta vista.
- **Accesibilidad**: las casillas siguen siendo botones con el mismo nombre; con
  `prefers-reduced-motion` no se anima el paso de una vista a otra.
- Se comprueba con `scripts/legibility.mjs` (capturas a 360 px, en gris y desenfocadas) antes
  de darla por buena.

### Partida entre dos dispositivos (v0.9)
- Pedida por el usuario el 2026-12-08: dos personas, cada una en su dispositivo, sin servidor
  de señalización ni de sincronización.
- **Bluetooth descartado**: Web Bluetooth solo permite que el navegador se conecte a un aparato
  que se anuncia (no puede anunciarse ni aceptar conexiones) y no existe en Safari para iOS.
  Tampoco hay API web para descubrir dispositivos cercanos; haría falta una app nativa.
- **Enfoque elegido: WebRTC en red local con emparejamiento por QR.**
  - Un solo escaneo no basta: WebRTC necesita un intercambio en los dos sentidos (la respuesta de
    B lleva la huella de su certificado y sus credenciales de conexión) y, sin servidor, la vuelta
    tiene que viajar por otro canal físico.
  - **Los dos escanean, y se dice claramente** (decisión del usuario, 2026-12-08): mejor explícito
    que un truco que confunda. Ambas pantallas muestran en qué paso están («Paso 1 de 2», «Paso 2
    de 2») y qué tiene que hacer cada persona:
  1. A elige «Invitar» y elige color y reloj. Su pantalla muestra su código QR: «Paso 1 de 2:
     pide a la otra persona que escanee este código».
  2. B elige «Unirse» y escanea el código de A con la cámara trasera. Ve quién le invita, con qué
     color y reloj, y acepta. Su pantalla muestra entonces su código: «Paso 2 de 2: ahora la otra
     persona escanea este código».
  3. A pulsa «Escanear respuesta» (su pantalla ya lo indica tras el paso 1), escanea el código de
     B y se abre el canal de datos directo. Ambos ven «Conectado» y empieza la partida.
  - La respuesta se reduce a lo esencial (huella DTLS, credenciales ICE y dirección local:
    unos 100 bytes) para que su QR sea pequeño y se lea al instante. No puede ir en una
    «primera comunicación» de B a A: un navegador no puede escuchar conexiones y WebRTC no
    completa el cifrado sin la huella de B, que tampoco se puede fijar de antemano (los
    certificados no se exportan ni importan).
  - **Criterio de diseño: claro e intuitivo, con patrones conocidos** (pedido por el usuario,
    2026-12-08). No hay un estándar único para emparejar sin servidor: las apps habituales (WhatsApp
    Web, vincular un dispositivo en Signal) usan un solo escaneo porque la respuesta vuelve por su
    servidor. El precedente más cercano sin servidor es Briar, donde los dos escanean el código del
    otro para añadirse en persona. Se toman los elementos que la gente ya conoce: papeles
    «Invitar» y «Unirse», QR con botón de escanear, indicador de pasos, textos en lenguaje llano
    («pide a la otra persona que escanee este código») y una ilustración de dos móviles la primera
    vez. Sin pruebas con usuarios antes de publicar (decisión del usuario, 2026-12-08): se ajusta
    después de publicar si resulta poco intuitivo.
  - Alternativa sin cámara: copiar y pegar o compartir el código como texto.
  - Sin STUN ni TURN: solo candidatos locales. Hace falta estar en la misma wifi o que uno
    comparta su punto de acceso; no hace falta internet.
- **Orientación**: como contra el bot. Cada jugador ve sus piezas abajo y las del rival sin
  girar (no es el modo mesa); el tablero se orienta según el color de cada uno. Vista en
  perspectiva por defecto (v0.8).
- **Seguridad: comunicaciones cifradas y firmadas.**
  - **Cifrado**: los canales de datos de WebRTC van siempre cifrados con DTLS; no se puede
    desactivar.
  - **Sin intermediarios**: las huellas de los certificados DTLS viajan en los QR, cara a cara y
    no por la red, así que nadie en la wifi puede colarse en medio (ataque de intermediario).
  - **Firma de cada mensaje**: cada dispositivo crea un par de claves ECDSA P-256 con WebCrypto
    (la privada no se puede exportar y se guarda en IndexedDB) y pone su clave pública en su QR.
    Cada mensaje (jugada, tiempo, oferta de tablas, abandono…) lleva el identificador de la
    partida, un número de secuencia y la firma; el receptor la verifica y descarta lo que no
    cuadre o llegue repetido. Así una partida reanudada solo se acepta del mismo rival.
  - **Integridad de la partida**: cada mensaje incluye un hash de la lista de jugadas; si los
    dos dispositivos discrepan, se detecta al momento y se resincroniza.
  - WebCrypto y la cámara exigen contexto seguro (HTTPS o `localhost`); el despliegue ya lo es.
- **Partida**: se envían las jugadas en UCI con su número; cada dispositivo valida con
  `GameState` y guarda tras cada jugada. Si la conexión se corta, se vuelve a emparejar y se
  reanuda desde la última jugada común (se comparan las listas de jugadas). Con reloj (v0.7),
  cada uno ve el suyo y se envía el tiempo restante con cada jugada. Abandonar es unilateral: termina la
  partida al momento y se avisa al rival. Ofrecer tablas y pedir deshacer sí necesitan que el
  rival acepte.
- **Limitaciones conocidas**: no hay descubrimiento automático (el QR lo sustituye); hace falta
  permiso de cámara; no conecta en redes que aíslan a los clientes (algunas wifis públicas o de
  hotel), donde el punto de acceso del móvil sí funciona.
- **Lectura de QR**: `BarcodeDetector` donde exista (Chromium en Android) y una librería de
  lectura de QR en JS donde no (Safari en iOS), por ejemplo jsQR (Apache-2.0, compatible con
  GPL-3); se revisará su licencia al añadirla. Generar el QR también necesita una librería
  pequeña o código propio.
- **Amigos y conexión que se mantiene** (decisión del usuario, 2026-12-09):
  - Emparejar es **conectar con una persona**, no crear una partida: emparejar → «Conectado con
    Ana» → jugar. Color y reloj se eligen ya conectados (uno propone, el otro acepta), así que el
    primer código no lleva datos de partida y es más pequeño.
  - **La conexión se mantiene** mientras las dos apps sigan abiertas: entre partidas y al volver
    al menú, que muestra «Conectado con…» para jugar otra con un toque. iOS la corta si se bloquea
    la pantalla o la app pasa a segundo plano.
  - **Amigos recordados**: cada persona emparejada se guarda (su clave pública y su nombre). Cada
    uno escribe **su propio nombre** la primera vez que empareja y viaja en la conexión; el otro lo
    puede renombrar. Al reconectar se la reconoce y se retoma vuestra partida pendiente (una por
    amigo). El historial muestra su nombre.
  - **Los amigos se pueden borrar**, uno a uno o varios, como las partidas, para no acumular un
    histórico infinito; borrar un amigo borra también su partida pendiente.
  - **El nombre propio** se pide antes de enseñar el primer QR y se guarda en los ajustes para
    reutilizarlo (editable en ese mismo paso y en Ajustes).
  - **Alcanzable o no**: las mismas personas se ven en sitios y redes distintos, así que un amigo
    recordado no implica conexión. La lista lo deja claro: «Conectado» solo con el canal abierto;
    si no, «No disponible · emparejad de nuevo» con un botón para volver a escanear (los dos
    códigos). Al reconocerlo se retoma su partida pendiente.
  - **No se puede** reconectar sin volver a escanear tras cerrar la app: sin servidor, cada conexión
    necesita credenciales y puertos nuevos que el navegador genera y no deja fijar.
- **Sonido en los botones** (decisión del usuario, 2026-12-09): botones, interruptores y opciones
  dan un «tic» de madera muy corto y suave (más grave en Atrás y Cerrar); el tablero conserva sus
  sonidos propios. Sigue el ajuste de sonido y el interruptor de silencio del iPhone.
- **Excepción a la regla de red** (aceptada por el usuario el 2026-12-08): en este modo hay
  tráfico entre los dos dispositivos de la red local. Ningún dato sale a internet ni a
  terceros; el resto de la app sigue sin conexiones de red.

## 7 quater. SEO y descubrimiento (decidido el 2026-12-13)

Objetivo (pedido del usuario, 2026-12-13): que buscadores y agentes de IA descubran Xakolimpo,
con un trabajo de nivel profesional. Premisa: posicionar por «ajedrez» o «chess» es inviable
(Chess.com, Lichess y las tiendas de apps); se compite donde Xakolimpo es distinto y los
resultados responden mal.

### Diagnóstico (v2.1.0)

- `ssr = false`: cada pantalla prerenderizada es un `<body>` vacío. Google renderiza JS (tarde y
  con presupuesto); Bing, a medias; los rastreadores de IA (GPTBot, ClaudeBot, PerplexityBot…) no
  lo ejecutan y ven una página en blanco.
- Las siete URL comparten `<title>Xakolimpo` y descripción; «Xakolimpo» no describe nada.
- `lang="es"` fijo, sin URL por idioma ni `hreflang`: el inglés no puede posicionar.
- Sin `canonical`, `sitemap.xml`, Open Graph, imagen para compartir ni JSON-LD.
- Pantallas de estado (`/play/`, `/pair/`, `/games/review/`…) indexables sin contenido propio.
- A favor: Search Console verificado (v1.7), app ligera, dominio propio, repositorio público,
  serie de vídeos.

### Grupos de búsqueda (hipótesis, por prioridad)

Comprobado el 2026-12-13 en los resultados de búsqueda: para «jugar ajedrez sin internet sin
descargar» solo salen fichas del App Store (nada sin internet *y* sin instalar); para «ajedrez
dos móviles sin internet / misma wifi», solo *Chess Duel* (iOS, sin motor); para «offline chess
PWA no account no ads», repositorios a medio hacer; para «ajedrez mitología griega», ningún
ajedrez temático.

| # | Intención | Ejemplos ES / EN | Competencia | Por qué podemos ganar |
|---|---|---|---|---|
| A | Dos dispositivos cerca, sin internet | «ajedrez dos móviles sin internet», «ajedrez por wifi local» / «local multiplayer chess two phones», «chess over wifi no internet» | Muy baja | Función casi única: WebRTC en la red local, QR, sin servidor, Android e iPhone a la vez |
| B | Sin conexión y sin instalar | «ajedrez sin conexión en el navegador», «ajedrez offline sin descargar» / «offline chess in browser» | Baja en la web | PWA 100 % offline, además instalable |
| C | Sin anuncios, sin cuenta, código abierto | «ajedrez sin anuncios», «ajedrez sin registro» / «chess app without ads», «open source chess app» | Media | Justo lo que recomienda un agente de IA cuando se lo piden así |
| D | Principiantes y niños | «ajedrez contra la máquina para principiantes», «bot de ajedrez fácil», «ajedrez para niños sin anuncios» | Media o alta | Escalera de 10 niveles con más peldaños abajo, estilo Infantil, revisión explicada. Cola larga |
| E | Dos jugadores en un móvil | «ajedrez para dos en el mismo móvil» / «pass and play chess» | Media | Modo mesa (piezas giradas para quien está enfrente) |
| F | Marca y temática griega | «Xakolimpo», «ajedrez mitología griega», «juego de mitología griega para niños» / «Greek mythology chess» | Casi nula | Distintivo: acompaña a todos los grupos (títulos, imágenes, vídeos, descripción para agentes) |
| G | Herramientas | «tablero para colocar posiciones de un libro» | Media | Secundario: solo si los datos lo justifican |

- Idiomas: español primero (España y Latinoamérica) e inglés con el mismo contenido.
- Sin datos de volumen: la tabla es una hipótesis. Se valida a las 4–8 semanas con las consultas
  de Search Console y con Google Trends o Keyword Planner, y se recorta o amplía.
- **Temática griega** (decisión del usuario, 2026-12-13): suma en marca y clics, en agentes de IA
  (rasgo distintivo que pueden repetir), en público educativo (familias y profesores) y en
  difusión (los Shorts). No se persiguen búsquedas informativas («Zeus», «dioses griegos»: mandan
  Wikipedia y los medios, y nada de enciclopedia de mitología). Sin prometer más de lo que hay:
  solo Zeus es un dios; se habla de «rivales del Olimpo» o «de la mitología griega».

### Decisiones (aceptadas por el usuario, 2026-12-13)

1. **`/` sigue siendo la app**, con su HTML prerenderizado (`h1` descriptivo, texto breve y los
   botones del menú como enlaces reales). Nada de portada aparte ni app en `/app/`: rompería las
   instalaciones (`start_url`) y añadiría un paso antes de jugar.
2. **URL por idioma para el contenido: `/es/…` y `/en/…`**, con `/` como `x-default`.
3. **Se permiten todos los rastreadores de IA**, también los de entrenamiento (GPTBot, ClaudeBot,
   Google-Extended…), además de los de búsqueda (OAI-SearchBot, ChatGPT-User, Claude-SearchBot,
   PerplexityBot): el proyecto es GPL y el objetivo es que se conozca.
4. **Excepción a la regla del i18n para textos largos** (anotada en `CLAUDE.md`): las páginas de
   contenido van en ficheros por idioma tipados, con las dos versiones obligatorias. Si se usa
   mdsvex, antes se comprueba su licencia y va a `THIRD_PARTY_NOTICES.md`.

### Base técnica (v2.2, hecha así)

- **Grupos de rutas**: las pantallas pasan a `src/routes/(app)`, con su layout (crea el
  `AppController`, que toca `document`) y `ssr = false`. La raíz solo prerenderiza y fija
  `trailingSlash`; ahí irán las páginas de contenido con SSR (v2.3). Las URL no cambian. Las
  pantallas se nombran por su id de ruta con el grupo (`/(app)/setup`, `SCREEN_ROUTE`), que es lo
  que acepta `resolve` en SvelteKit 3 (ya no exporta `base`). Una dirección desconocida cae en el
  `+error.svelte` de la raíz, fuera del layout de la app, que la manda al menú (`goto`).
- **El `<head>` lo escribe `src/hooks.server.ts`** al prerenderizar (`transformPageChunk` sobre
  los marcadores `%xakolimpo.head%` y `%xakolimpo.intro%` de `app.html`), desde un registro único
  en `src/lib/seo` (puro, con tests). Descartado `Seo.svelte`: sin SSR, un `<svelte:head>` nunca
  llega al HTML que leen los rastreadores. En el navegador, el layout de la app mantiene
  `document.title` según la pantalla y el idioma.
- **Metadatos**: título propio por pantalla con la palabra descriptiva delante de la marca
  (menú: «Ajedrez sin internet con rivales del Olimpo · Xakolimpo»; el resto, su encabezado:
  «Elige rival · Xakolimpo»), descripción, `canonical` (solo en las indexables), Open Graph y
  `twitter:card`. Textos en el módulo i18n (`seo.*`, `es` y `en`); lo prerenderizado va en español
  (`x-default`). `hreflang` llega con las páginas en inglés (v2.3), que aún no existen.
- **Introducción en HTML** en la página principal: `h1` («Xakolimpo» y el titular) y las cuatro
  ventajas en una lista. La leen los rastreadores sin JS; las personas la ven el instante que tarda
  en arrancar la app, que la quita del DOM al empezar (nada oculto: no es texto escondido). Con JS
  desactivado, el aviso «necesita JavaScript» va al pie, por encima.
- **Indexación**: `robots.txt`, `sitemap.xml` y `llms.txt` como endpoints prerenderizados
  (`src/routes/*/+server.ts`, `trailingSlash = 'never'`); `robots.txt` deja entrar a todos y nombra
  los de IA (también los de entrenamiento) y el sitemap. `noindex` por `<meta>` en `/setup/`,
  `/play/`, `/games/`, `/games/review/`, `/pair/`, `/friends/`, `/editor/` y `404.html`, fuera del
  sitemap. Las invitaciones viajan en el hash: nunca se indexan.
- **Dirección absoluta**: `paths.origin` de SvelteKit con `https://xakolimpo.fasl.dev`
  (`src/lib/seo/origin.ts`); otra dirección, con `SITE_URL` al compilar. El prerender sigue también
  los enlaces absolutos: si falta la imagen para compartir, la build falla.
- **JSON-LD** (solo en la principal): `WebSite`, la app como `WebApplication` + `VideoGame` (gratis,
  `operatingSystem: "Any"`, 1–2 jugadores, idiomas, versión, licencia GPL, `featureList`,
  `keywords` con la temática griega) y `SoftwareSourceCode` con el repositorio (`targetProduct`),
  en lugar de `sameAs`, que diría que el repositorio *es* la app. Sin valoraciones ni cifras que no
  existen. Autor: `Person` solo con `url` (fasl.dev); el nombre, si el usuario lo quiere publicar.
  `FAQPage`, con las preguntas frecuentes (v2.3). El JSON-LD no se ejecuta: la CSP no lo bloquea.
- **Imagen para compartir**: `static/og-image.jpg` (1200×630, ~120 KB en JPEG), hecha por
  `npm run og` (`scripts/og-image.mjs`): levanta la app con Vite, captura el menú y una partida
  reales en español y los compone con el icono, la marca y el titular. Una por página llegará con
  las páginas de contenido. El service worker no la precachea.
- **Agentes de IA**: lo que pesa es HTML semántico servido sin JS, datos estructurados, hechos
  verificables y menciones en otros sitios. `llms.txt` (en inglés, con resumen en español; los
  rivales salen del diccionario de la app) como complemento barato, sin esperar mucho: Google dice
  que no influye y un estudio de Ahrefs (2026) vio que el 97 % no recibe peticiones.
- **Bing Webmaster Tools** (importado desde Search Console): alimenta Copilot y buena parte de la
  búsqueda de ChatGPT. Sin código; tras desplegar, enviar el sitemap en las dos consolas.

### Contenido (v2.3 y v2.4)

Pocas páginas y buenas, sin páginas puerta: cada una responde a una intención con contenido útil
y un botón «Jugar ahora» que abre la app. Las capturas salen del script de capturas existente.

| ES | EN | Grupo | Versión |
|---|---|---|---|
| `/es/ajedrez-dos-moviles-sin-internet/`: emparejar con QR paso a paso, requisitos, problemas frecuentes | `/en/local-multiplayer-chess/` | A | v2.3 |
| `/es/ajedrez-sin-conexion/`: instalar la PWA en Android e iOS, qué funciona sin red | `/en/offline-chess/` | B | v2.3 |
| `/es/sobre-xakolimpo/`: sin anuncios, sin cuenta, privacidad, código abierto, mitología | `/en/about/` | C, F | v2.3 |
| `/es/preguntas-frecuentes/` | `/en/faq/` | todos | v2.3 |
| `/es/ajedrez-contra-la-maquina-principiantes/`: «Los 10 rivales del Olimpo»: figura, cómo juega y dos o tres líneas sobre quién era cada uno, y por dónde empezar | `/en/chess-bots-for-beginners/` | D, F | v2.4 |
| `/es/ajedrez-para-dos-en-un-movil/`: el modo mesa | `/en/two-player-chess-one-phone/` | E | v2.4 |

### Fuera de la web (continuo, sin versión)

Un subdominio nuevo no tiene autoridad; enlaces y menciones son lo que más pesa, también en lo que
recomiendan los agentes.
1. Repositorio de GitHub: descripción, *topics* (`chess`, `pwa`, `offline`, `webrtc`, `sveltekit`,
   `stockfish`), enlace a la web y README con las palabras clave.
2. Shorts: enlace en la descripción y títulos alineados con los grupos.
3. Directorios: AlternativeTo (alternativa offline a Chess.com y Lichess), listados de PWA, Made
   with Svelte.
4. Comunidades: Show HN, r/chess, r/sveltejs, r/webdev, foros de ajedrez en español, clubes y
   monitores de ajedrez escolar.
5. Artículos técnicos en fasl.dev y dev.to: «Stockfish en una PWA sin SharedArrayBuffer»,
   «Ajedrez entre dos móviles por WebRTC sin servidor, emparejado por QR».

### Medición

- Search Console: páginas indexadas; impresiones, clics y posición por grupo (filtro por URL).
- Vercel Analytics: referencias (`chatgpt.com`, `perplexity.ai`, `copilot` como señal de tráfico
  desde IA) y `utm_*` de vídeos y directorios.
- Plazos realistas: marca y grupo A en 1–2 meses; B, C y E en 3–6; D, lo más lento.
- Revisión trimestral: recortar páginas sin impresiones, ampliar las que estén en posiciones 8–20.

## 8. Decisiones tomadas (2026-12-07)

1. Nombre: **Xakolimpo**, con «m» («Olinpo» parecería una falta de ortografía en castellano).
2. Modos: contra el bot y contra otra persona. Contra otra persona es **en el mismo dispositivo**
   (hot-seat o modo mesa); el juego en red necesitaría servidor y queda fuera por el requisito de
   «100 % cliente».
3. Arte: **dirección A** («Olimpo contra Inframundo»), en la versión colorida de §4 bis.
4. Despliegue: **Vercel** desde el código fuente, sin configuración de Vercel. Desde la v1.7, con
   Vercel Web Analytics anónimo y desactivable (§7, v1.7): sin paquete hasta la v2.0 y con el
   paquete oficial `@vercel/analytics` desde la v2.1, solo en builds hechas en Vercel. Desde la v2.0, SvelteKit con `adapter-static` en `dist/`.
5. Idiomas: **español e inglés**, automático según el navegador y con cambio manual. Desde la v0.1.
6. Skills de la comunidad: instaladas en `.claude/skills/` (ignorado por git). Procedencia en
   `.claude/skills/SOURCES.md`.
7. Búho de Atenea: **sí**, como mascota (pregunta de nivel y resultado). El tutorial guiado se
   descartó el 2026-12-08 (ver registro de la v0.4).
8. Números (Elo, nivel) en Atkinson Hyperlegible, no en Pixelify Sans: los dígitos pixel son
   ambiguos (2/Z, 5/S). Pixelify solo para títulos y nombres.
9. La escalera de niveles se ordena de fácil a difícil (1 arriba) y se desplaza hasta el nivel
   seleccionado: así el recomendado para principiantes siempre está a la vista.
10. CSP solo en la build (meta inyectada por plugin de Vite): `default-src 'self'`,
    `'wasm-unsafe-eval'` para Stockfish. En dev no se aplica porque rompe el HMR.
11. Pantallas de arranque de iOS solo en vertical, y fuera del precache (iOS las lee al instalar).
12. **Sin CI** (2026-12-07): aplicación personal; todas las comprobaciones se hacen en local antes
    de cada commit. Repo en GitHub, público desde la v1.2.2 (2026-12-09).
13. (v0.2) Legibilidad medida con `scripts/legibility.mjs`: todas las piezas en el centro del
    tablero, captura a 360 px de ancho, en gris y desenfocada. Se repite en cada cambio de arte.
14. (v0.2) La niebla empieza detrás del tablero (se calcula con la distancia de la cámara): antes
    aclaraba las piezas del fondo, que son las negras.
15. (v0.2) Casillas claras de arenisca (`#DCC084`), más oscuras que el mármol: en gris las piezas
    blancas ya no se funden con ellas. Las oscuras siguen siendo verde serpentina.
16. (v0.2) El rey conserva la cruz (legibilidad); el tema va en la corona: laurel en las blancas y
    corona de pinchos de bronce en las negras.
17. (v0.2) El entorno (islas, ruinas, braseros) solo anima llamas y motas mientras la cámara gira
    en el menú; en partida la escena sigue siendo estática y se dibuja bajo demanda.
18. (v0.2) Tema de día y de noche (`Ajustes › Cielo`: automático según el sistema, día o noche).
    Cambian el cielo, la luz, las estrellas, el fondo de los menús y el `theme-color`; los
    paneles siguen siendo de mármol para que se lean igual.
19. (v0.2) El logotipo en vóxeles se dibuja en la escena, unido a la cámara, encima del `<h1>`
    real (que se mantiene para lectores de pantalla y como respaldo sin WebGL).

## 8 bis. Cómo retomar el trabajo (otro ordenador o sesión nueva)

1. `git clone https://github.com/fasaled/xakolimpo.git` (repo público).
2. Node.js ≥ 22. Luego `npm install` y `npx playwright install chromium`. El motor
   (`public/engine/`) se copia solo desde `node_modules` al hacer `npm run dev` o `npm run build`.
3. Reinstalar las skills de agente según §4 ter (opcional, pero se usan como guía).
4. Comprobar que todo está en verde: `npm run check`.
5. Siguiente iteración: la primera de §7 que no figure en el registro (§9). Empezar por la
   lista «Pendiente / conocido» de la última entrada del registro.

## 9. Registro de iteraciones

### v2.2.4 — Todas las pantallas en la analítica (2026-12-18)

Con la v2.2.3 desplegada, el panel de Vercel apenas mostraba la partida. El script de Vercel solo
cuenta una vista con `pushState` y con el botón Atrás, no con `replaceState`, y el router reemplaza
la dirección al empezar una partida desde Elegir nivel, al pasar de la partida a la revisión y al
subir desde una pantalla abierta por enlace. La v2.2.3 se probó con un script simulado que contaba
cualquier cambio del historial y no lo vio.

- `src/lib/app/analytics.ts`: `inject` con `disableAutoTrack`; una `pageview` al cargar el paquete
  (la pantalla que se ve) y otra con `screenViewed()`, que llama el `afterNavigate` del layout una
  vez abierta cada pantalla. Es lo que hace la integración oficial para SvelteKit
  (`injectAnalytics`), que aún no admite SvelteKit 3 en una versión estable. `AnalyticsGate` sigue
  limpiando la URL y descartando la ruta repetida.
- Una sola fuente de vistas: tampoco cuenta una dirección que la app redirige antes de mostrarla.
- Comprobado con una build `VERCEL=1` y el script real de producción (`/_vercel/insights/script.js`,
  v0.1.3): menú (con `utm_source`) → elegir nivel → empezar partida → atrás → partidas da cinco
  vistas; con la v2.2.3, «Empezar partida» no enviaba nada. Ninguna petición fuera del origen.

**Pendiente / conocido**
- Tras desplegar, comprobar en el panel de Vercel que aparecen `/play/` y `/games/review/`.
- El e2e «a free-board position, between two devices» falló una vez en la pasada completa y pasó
  6 de 6 repetido solo (WebRTC con la máquina cargada).

### v2.2.3 — La navegación en la analítica (2026-12-17)

Desde la v2.0 cada pantalla tiene su dirección, pero `AnalyticsGate` descartaba todas las páginas
vistas menos la primera: el panel de Vercel solo veía la apertura de la app. Para ver qué pantallas
se usan (decisión del usuario), ahora cuenta una por pantalla que se abre.

- `AnalyticsGate` deja pasar cada página vista con la URL limpia (origen, ruta y `utm_*`) y descarta
  la que repite la ruta de la última enviada: otra partida en la revisión (`?game=`, que nunca
  sale) o la app quitando las `utm_*` de la dirección son la misma pantalla. Volver a una pantalla
  ya vista sí cuenta.
- Comprobado con una build `VERCEL=1` y el script de Vercel simulado (una vista al cargar y otra
  por cada cambio del historial): menú → elegir nivel → atrás → partidas da cuatro vistas, la
  primera con su `utm_source`, y ninguna petición fuera del origen.
- Lo que sale sigue siendo solo la dirección de la pantalla: nada de jugadas, nivel ni resultado,
  sin cookies, con el ajuste de Privacidad, GPC y DNT. En Hobby, cada pantalla gasta una página
  vista del cupo mensual.
- Texto del interruptor: «Cuentan qué pantallas se abren» («They count which screens are
  opened»). CLAUDE.md, README, CONTRIBUTING y `THIRD_PARTY_NOTICES.md` dicen lo mismo.
- Tests: unidad de `AnalyticsGate` (una por pantalla, la revisión de otra partida no repite, volver
  cuenta, apagado no sale nada).

### v2.2.2 — Ritmo natural (2026-12-15)

Con reloj, el bot esperaba hasta gastar su cuota del reloj aunque ya tuviera la jugada: unos 20 s
por jugada en 10+0 en los niveles altos, lo mismo en una recaptura que en una posición difícil
(observación del usuario: «no es muy natural»). Era espera a propósito, no cómputo.

- Techo de 4,5 s (`CEILING_MS`) para el presupuesto de una jugada normal, quede el tiempo que
  quede. En bala no cambia nada: ahí ya limitaba el reloj.
- Ritmo según la posición (`tempo`, `moveTime` en `src/lib/engine/timing.ts`): factor entre 0,12
  y 1,6 sobre el presupuesto. Jugada única, recaptura, apertura (hasta la jugada 8), jaque y
  pocas jugadas legales van más rápido; muchas jugadas legales, más despacio. En 10+0: ~0,5 s la
  jugada única, ~1,3 s la primera de la apertura, ~1,6 s una recaptura, ~4,6 s el medio juego
  tranquilo y hasta ~7 s una posición cargada.
- Los niveles 2–5 usan además la lista de candidatas del motor (una que destaca, más rápido; tres
  o más a menos de 40 centipeones, más despacio). Los 6–10 no tienen lista y no se les pide, para
  no tocar su fuerza calibrada.
- Los niveles 7–10 siguen sin gastar más de la mitad del reloj en una jugada (`capMs`).
- Tests: techo, factor, recuento de candidatas, tope en apuros y, en el bot, recaptura frente a
  jugada tranquila.
- **Pendiente**: rehacer la simulación de pérdidas por tiempo de la v0.7 (los niveles flojos
  gastan ahora menos en aperturas y recapturas, así que caerán algo más tarde) y probar el ritmo
  en partidas reales.

### v2.2.1 — Dibujo con acabado (2026-12-14)

**Hecho**
- **Fondos de partida rehechos en detalle y acabado** (§4 quater, «Acabado»): los cuatro, de día y
  de noche, con el tablero inclinado y plano. Sombra del tablero en el suelo, segundo tono en todo
  el dibujo, cielos y suelos con profundidad, más estrellas y animaciones nuevas (nubes que
  cruzan, oleaje, velero, águila, mariposas, rayos del sol, estrella fugaz).
- `src/lib/ui/scenery.ts`: la geometría de los fondos, fuera del componente.
- Tests: unidad de `scenery.ts` (misma escena siempre, nada dibujado fuera de la vista,
  procesión sin costura); e2e del fondo en partida (se mueve en las dos vistas, cambia de
  sombra al cambiar de vista y se para al apagarlo).
- Retoques pedidos tras verlos: en el fondo infantil el templo ya no flota a media ladera (la
  montaña tiene una cumbre llana y el templo está encima); el halo de la luna nace del lado
  iluminado y se apaga pronto, y el lado oscuro lo tapa.
- **Piezas y personajes con segundo tono** (pedido el 2026-12-14): mismas siluetas, para no perder
  legibilidad. Cada volumen (`body`, `detail`) lleva su sombra a la derecha y abajo: el relleno es
  el tono de sombra y encima va una copia clara desplazada y recortada a la forma, con el contorno
  al final (`Shapes.svelte`; los recortes, compartidos, en `ArtDefs.svelte`, montado en
  `AppShell`). Papeles nuevos en `pieces.ts`: `limb` (partes finas, sin sombra), `fine` (trazo
  tenue: molduras, pliegues) y `glint` (brillo). Zócalo con moldura y brillo. Los retratos de los
  bots (iconos) salen del mismo dibujo.
- **Personajes sin brillos y con pocos trazos finos** (corrección del usuario, 2026-12-14: las
  rayas blancas no se veían bien y el dibujo quedaba sobrecargado): conservan el segundo tono y
  solo los trazos que describen la forma (anillo de la túnica, plumas, escudo, barba). Test que
  lo fija.
- Lo que suelta un bot al recibir mate se marca en la propia forma (`'drop'`), no por índice
  (`BotDrop.parts` desaparece); test actualizado.
- **Muro de cerámica más apagado de noche** (corrección del usuario, 2026-12-14): la terracota del
  muro tenía la misma fuerza que la del personaje, que se perdía entre las franjas. El muro baja
  de tono (`--bd-figure`, `--bd-ink`, `--bd-band-ink`, `--bd-accent`) y el personaje queda como lo
  más claro. Se probó oscurecer solo detrás de la figura y se descartó: parecía un aura.
- **Fondo infantil sin seto corrido** (corrección del usuario, 2026-12-14): la hilera de arbustos
  iguales parecía, como las nubes, una cenefa. Ahora el borde del césped es una loma baja y suave
  con matas de dos o tres arbustos aquí y allá, cada una con sus flores (`hedge` en `scenery.ts`;
  `blossoms` desaparece).
- **Búho** rehecho con el mismo acabado: sombra, disco facial, ceja, plumas, rama y aceituna; los
  tres gestos siguen igual.
- **Ilustración del menú** (`Hero.svelte`) rehecha con la geometría de `scenery.ts`: cordillera
  con bruma y segundo tono, sol con aura, luna como la de los fondos, tres capas de estrellas,
  nubes que cruzan sin costura, cumbre con vetas, camino sagrado y cipreses. Al pie de la cumbre ya no hay nubes (corrección del usuario, 2026-12-14: como hilera con contorno parecían una cenefa, y el velo de bruma que las sustituyó tampoco convenció): la cumbre llega limpia al borde. Lo mismo en el fondo de mármol: `cloudBank` desaparece.
- **Templo** (`Temple.svelte`, del menú y de los fondos): cella opaca tras la columnata, sombras en
  columnas, entablamento, escalones y frontón, y fuego dentro de noche. `--sky-top` en los temas
  oscuros, para el lado oscuro de la luna.
- Revisado con capturas: los cuatro fondos de día y de noche, en perspectiva y en plano, en móvil
  y en escritorio; piezas y personajes en los cuatro estilos y a tamaños pequeños; menú en los
  cuatro estilos, de día y de noche. `npm run check` completo en verde.

**Pendiente / conocido**
- Las capturas del README y la imagen para compartir (`npm run og`) son del dibujo anterior.

### v2.2.0 — Base indexable (2026-12-14)

Versión en varios commits: la estrategia de SEO y descubrimiento (§7 quater), la base técnica para
buscadores y agentes de IA y los arreglos de la tercera revisión funcional del día. Cerrada con
`chore(release): v2.2.0` y su etiqueta.

**Hecho**
- **Estrategia** (§7 quater, decisiones del usuario): grupos de búsquedas A–G sin pelear por
  «ajedrez», con los dioses griegos (F) como acompañamiento; `/` sigue siendo la app; contenido en
  `/es/…` y `/en/…`; todos los rastreadores de IA admitidos; excepción de i18n para los textos
  largos (CLAUDE.md).
- **Base indexable** (§7, v2.2): pantallas en el grupo `(app)` sin SSR; `src/hooks.server.ts`
  escribe al prerenderizar el `<head>` de cada página desde `src/lib/seo` (título, descripción,
  `canonical`, `noindex` en las pantallas de estado, Open Graph, Twitter, JSON-LD con WebSite,
  WebApplication + VideoGame y SoftwareSourceCode) y la introducción en HTML de la principal.
  `robots.txt`, `sitemap.xml` y `llms.txt` prerenderizados con direcciones absolutas
  (`SITE_URL`). Imagen para compartir de 1200×630 hecha con `npm run og` a partir de capturas
  reales, fuera del precache. El título de la pestaña sigue a la pantalla. Tests unitarios y e2e
  del HTML servido.
- **Arreglos de la revisión** (informe local `2026-12-13-c`):
  - Contra el bot, el menú de la partida pausa el reloj, como dice su cabecera; entre dos
    móviles sigue corriendo y lo dice («La partida sigue en marcha») (§7 bis).
  - Atrás justo a mitad del deslizamiento ya no deja la pantalla vieja bajo la dirección nueva:
    la navegación espera a que acabe la transición en curso.
  - La introducción usa las fuentes de la marca y la caja del menú, con el título donde lo
    pondrá el menú, y con letra grande en 360 px se desplaza en vez de cortarse.

**Pendiente / conocido**
- Tras desplegar: dar de alta el sitemap en Search Console y en Bing Webmaster Tools.
- La introducción sigue los colores del sistema, no el tema «Automática» por la hora: de noche con
  el sistema en claro se ve un instante en crema. Alternativa abierta: mostrarla solo si la app
  tarda.
- JSON-LD: el autor va solo con la URL; falta decidir el nombre.
- Las capturas del README son anteriores a la v2.1 (aún se ve «Pista»).

### v2.1.0 — Sin pista y analítica estándar (2026-12-13)

Versión en varios commits: quitar la pista y la analítica con el paquete oficial (§7, v2.1), más
el arreglo para que los móviles con la v1.x reciban la v2. Cerrada con `chore(release): v2.1.0` y
su etiqueta.

**Hecho**
- **Sin pista** (decisión del usuario, §3): fuera el botón «Pista», su búsqueda en el motor
  (`Bot.hint`), el anillo del tablero, sus textos y sus tests. La barra contra el bot y en la
  práctica vuelve a tres botones. Se va también el arreglo de la v2.0 para seguirla tocando la
  pieza.
- **Analítica con el paquete oficial** (decisión del usuario, §2, §7 v2.1): `@vercel/analytics`
  2.0.1 (MIT) sustituye al montaje propio de `src/lib/app/analytics.ts`. Se usa `inject`, su entrada
  genérica, porque la de SvelteKit no funciona con SvelteKit 3 (§7). El paquete se importa a
  demanda y solo si la build se hizo con `VERCEL=1` y no es de desarrollo: una build local no lo
  incluye. Con `mode: 'production'` nunca pide el script de depuración a un dominio de Vercel. Lo
  acordado en la v1.7 sigue igual: `AnalyticsGate` en `beforeSend` (una visita por apertura, URL
  sin hash ni consulta salvo `utm_*`), el ajuste de Privacidad, GPC y DNT. Comprobado con una
  build `VERCEL=1` y el script de Vercel simulado: sale una sola visita con la URL limpia, la
  segunda se descarta, con GPC no se carga nada y no hay peticiones fuera del origen. CLAUDE.md,
  §2, `THIRD_PARTY_NOTICES.md` y `licenses.txt` lo recogen.
- **Arreglo: los móviles con la v1.x instalada no recibían la v2.0.** La v1.x registró su service
  worker como `/sw.js` (vite-plugin-pwa) y la v2.0 lo publica como `/service-worker.js`: al buscar
  la actualización, el navegador recibía un 404 y seguía para siempre con la v1.x guardada, sin
  aviso. Ahora `static/sw.js` la retira: la v1.x lo toma por una versión nueva y muestra su aviso
  de siempre; al pulsar «Actualizar» (nunca solo), borra la caché de la v1.x y se da de baja, y la
  recarga trae la v2 de la red. `src/lib/pwa/register.ts` trata esa sustitución como primera
  instalación: el service worker nuevo se activa sin otro aviso y la app queda lista sin conexión.
  El precache de la v2 no incluye `sw.js`. Comprobado con la build real de la v1.7 instalada en
  un navegador y la nueva servida en la misma dirección: sin `sw.js` se queda en la v1.7; con él,
  aviso, v2 cargada, `service-worker.js` activo, ninguna caché de la v1.x, ningún segundo aviso y
  la app funciona sin conexión. `sw.js` se queda mientras pueda quedar algún móvil con la v1.x.

**Pendiente / conocido**
- Tras desplegar, comprobar en el panel de Vercel que llegan las visitas con el paquete.

### v2.0.0 — Una ruta por pantalla (2026-12-13)

Versión mayor en varios commits (decisión del usuario): la migración a SvelteKit primero, luego
otros cambios, cerrada con `chore(release): v2.0.0` y su etiqueta.

**Hecho**
- SvelteKit 3.5 con `adapter-static` (§2, §3, §7 v2.0): configuración en `vite.config.ts` (ya no
  hay `svelte.config.js`), código en `src/lib`, `public/` pasa a `static/`, `index.html` a
  `src/app.html`. Cada pantalla se prerenderiza como `pantalla/index.html` y `404.html` arranca la
  app para el resto. Imports desde las rutas con `#lib/…` (subpath imports, como recomienda Kit 3).
- Una ruta por pantalla: `/`, `/setup/`, `/play/`, `/games/`, `/games/review/?game=…`, `/pair/`,
  `/friends/`, `/editor/`; las pantallas son las páginas y toman el controlador del contexto.
  `App.svelte` queda como `AppShell` (diálogos, avisos, bandas fijas) y `main.ts` pasa al layout.
- Navegación (§3): `AppController.go` y `arrive`, `Router` y las reglas puras del historial en
  `navigation.ts`. Botón atrás del sistema; recargar deja en la misma pantalla (una partida sigue
  en el tablero); `/play/` sin partida y direcciones desconocidas van al menú. El deslizamiento
  entre pantallas usa `onNavigate`. Las invitaciones enlazan a la raíz de la app, como antes.
- Service worker propio (`src/service-worker`): precache por versión con `$app/manifest` (salvo las
  pantallas de arranque de iOS), cualquier navegación responde con su página o la de la app,
  `_app/version.json` sale de la caché (SvelteKit lo pide al volver a la pestaña: sin conexión
  responde, y nunca provoca una recarga a espaldas del jugador). La actualización sigue esperando
  a que el jugador la pida. Fuera vite-plugin-pwa y workbox-window.
- CSP generada por SvelteKit (`mode: 'hash'`), mismas directivas que antes más el hash del arranque.
- Analíticas: `AnalyticsGate` (`core/analytics.ts`) deja salir una sola visita por apertura,
  ahora que cada pantalla cambia la URL.
- Licencias: `@sveltejs/kit` en los avisos y en `licenses.txt` (su runtime va en la build);
  fuera Workbox.
- Tests: unidad de las rutas y las reglas del historial y de `AnalyticsGate`; e2e nuevos de
  navegación (atrás y adelante, atrás desde una partida, direcciones directas y desconocidas,
  revisión con su dirección). Los e2e que recargaban esperan ahora volver a la misma pantalla.
  Comprobado aparte: `npm run dev`, y una build con `BASE_PATH=/xako` servida en esa subruta
  (rutas, motor, service worker con su ámbito, recarga y enlace directo sin conexión).

- **Bots sin Elo y con el mismo nivel en cualquier dispositivo** (§3): niveles 6–10 por nodos y
  `Skill Level` en vez de tiempo y `UCI_Elo`; medida de la velocidad del aparato y niveles
  demasiado lentos atenuados en la escalera y en el diálogo del tablero libre; el motor caído se
  vuelve a arrancar (era la causa de los bots flojos en un Pixel 6a). Fuera el Elo de la escalera,
  del menú, de la partida («Nivel 3» bajo el nombre), del fin de partida y de los textos; nuevas
  frases para los niveles 5, 8 y 9. Calibración nueva entre vecinos, sin ancla.
- **Fondos vivos** (§7, v2.0 más): ajuste «Fondo animado»; capas animadas en el menú y en los
  cuatro fondos; procesión, mancha de sol y lámpara en Cerámica.
- Tests: unidad de `speed.ts`, de los nodos y el `Skill Level` que llegan al motor, de la medida
  de velocidad y del motor que se vuelve a arrancar; e2e del nivel que no se ofrece en un aparato
  lento y del interruptor de animación (y quieto con movimiento reducido).
- **Revisión funcional y de UI/UX** con la skill `user-review` (informe local, no versionado):
  7 hallazgos, arreglados en commits `fix:` sueltos.
  - Empezar otra partida ya no borra la que estaba a medias (tampoco al aceptar una con otro
    dispositivo): pasa al historial como «Sin terminar» (§3). El análisis puntúa su última
    posición en vez de darla por tablas. Una partida sin jugadas ya no aparece en «Continuar» tras
    recargar (una sola regla, `resumable`, en el arranque, el menú y el tablero libre); recargar
    justo al empezar sigue en el tablero.
  - Una partida terminada ya no parece en pausa: su menú dice «Partida terminada», la acción
    principal es «Ver el resultado» (revisar, jugar otra) y salir no promete guardarla. Deshacer
    tras el final sigue permitido (sale del historial), pero ahora pregunta antes, porque una
    rendición acaba de confirmarse como derrota.
  - Letra grande: la barra de la partida ensanchaba la pantalla desde el 150 % en 360 px (la columna
    h y «Menú» quedaban fuera). Columnas `minmax(0, 1fr)` y etiquetas que crecen hasta donde cabe
    el botón (`min(0.9rem, 4vw)`); lo mismo para los colores de la escalera y la cabecera de
    Partidas. Medidas todas las pantallas a 150 % y 200 % en 360 px; e2e de la partida al 200 %.
  - Los avisos van abajo solo en el menú; en el resto de pantallas, bajo la cabecera (tapaban
    «Empezar partida» en la escalera, el tablero libre y Partidas). En la partida no cambian.
  - Un nombre por acción: «Volver al menú» también en el menú de la partida, «Por rendición» en
    el resultado (antes «Partida abandonada» tras pulsar «Rendirse»), «Start game» también en
    Dos jugadores; fuera la clave sin uso `game.resign` (§3, Textos).
- **Segunda pasada de la revisión** (informe local): 4 hallazgos, arreglados en commits `fix:`.
  - Pista: la pieza que señala ya está seleccionada, y el toque de quien la sigue (pieza y luego
    destino) la soltaba, así que la jugada no salía. Ahora ese primer toque la confirma; un segundo
    toque sí la suelta. e2e de origen → destino.
  - Textos: «móvil» en lugar de «dispositivo» en las tres claves que quedaban («En este móvil»,
    «En un móvil o en dos», «Demasiado exigente para este móvil»); «Bea no está disponible»
    en lugar de «conectado»; en inglés, «The device's own camera» (§3, Textos).
  - Probar una posición varias veces desde «Editar posición» ya no deja una «Práctica · Sin
    terminar» por intento (excepción en §3, «Una sola partida guardada»). e2e.

**Pendiente / conocido**
- El controlador sigue siendo una sola clase grande (partida, reloj, dos dispositivos, ajustes):
  la migración no lo exigía. Partirlo (apariencia, PWA, sesión de juego) queda como mejora aparte.
- Los diálogos no tienen dirección propia (no hace falta: el gesto atrás ya los cierra).

### v1.7.0 — Estadísticas anónimas (2026-12-13)

**Hecho**
- Vercel Web Analytics sin dependencia (§7, v1.7): `src/app/analytics.ts` carga
  `/_vercel/insights/script.js` solo en builds hechas en Vercel, al final del arranque, si el ajuste
  lo permite y el navegador no pide lo contrario (GPC, DNT, automatización).
- `src/core/analytics.ts`: la URL que sale (origen, ruta y `utm_*`; nunca el hash de una
  invitación) y cuándo se puede contar.
- Ajustes › Privacidad: «Estadísticas anónimas de uso», activado por defecto; `SwitchRow` admite
  una línea de explicación.
- README (EN y ES), CONTRIBUTING y CLAUDE.md dicen qué se envía y qué no. «Fondos vivos» pasa a la
  v1.8.
- Tests: unidad de la URL limpia, las señales del navegador y el ajuste por defecto; e2e del
  interruptor (activado, se apaga y se recuerda; una build local no pide nada a `/_vercel`).
  Comprobado aparte con una build `VERCEL=1` y el script simulado: la cola recibe `beforeSend`,
  la URL sale limpia, sin avisos de CSP, apagado no se carga y apagarlo en la sesión descarta los
  envíos.

**Pendiente / conocido**
- Activar Web Analytics en el panel del proyecto en Vercel y volver a desplegar.
- Verificar Google Search Console por DNS en `fasl.dev` y enviar el sitemap (llegará con el SEO).
- El script real de Vercel no se ha probado aquí (no hay acceso a Vercel): comprobar tras el
  despliegue que llegan visitas al panel.

### v1.6.1 — «Automática» (2026-12-13)

**Hecho**
- El tema que sigue al sol se llama «Automática» («Auto» en inglés), como en iOS (Pantalla y brillo
  › Automático, del atardecer al amanecer); «Según la hora» sonaba a traducción y ocupaba dos
  líneas en el selector. El que sigue al móvil sigue siendo «Sistema».

**Pendiente / conocido**
- Nada.

### v1.6.0 — El cielo a su hora (2026-12-13)

**Hecho**
- Tema «Según la hora», por defecto (§7, v1.6): interfaz clara de la salida a la puesta del sol y
  oscura el resto; «Automático» pasa a llamarse «Sistema». Quien ya guardó un tema lo conserva.
- `src/core/sky.ts`: ciudad por zona horaria, salida y puesta del sol (NOAA), posición del sol o
  la luna en su arco y el resplandor del amanecer y la puesta.
- Menú y fondos de partida: el sol y la luna recorren el cielo con la hora y el cielo se tiñe al
  amanecer y al atardecer. Con los otros temas, quietos donde estaban.
- Tests: unidad de `sky.ts` (almanaque de Madrid y Buenos Aires, sol de medianoche, arcos) y del
  tema por defecto; e2e con reloj y zona fijados (día, atardecer, noche y otros temas). La
  auditoría de accesibilidad fija el tema «Sistema» para no depender de la hora de la prueba.
- Revisado con capturas del menú a siete horas y de los cuatro fondos a cuatro horas.

**Pendiente / conocido**
- «Según la hora» ocupa dos líneas en el selector de Ajustes (también «By the hour»).
- Cerámica no tiene cielo: solo cambia de día a noche (la luz en su pared va en la v1.7).

### v1.5.2 — Retoques del menú (2026-12-13)

**Hecho**
- Menú: fuera la nube que asomaba bajo la escalinata del templo, pegada a la ladera (estaba
  desde la v0.3).
- Menú en tema oscuro: las nubes toman un tono apagado del cielo de cada estilo y la nieve queda
  clara (antes, con el `--surface` oscuro, eran manchas negras); el sol, un disco pardo sobre el
  cielo de noche, pasa a ser una luna creciente clara.
- Instalar sale del menú principal: va en Ajustes › Aplicación (solo si se puede instalar). Tras la
  primera partida terminada, al volver al menú, una sugerencia única con «Instalar» y «Ahora no»
  (`Progress.installOffered`). Motivo para instalar, sobre todo en iOS: Safari borra los datos de
  una web (partidas, ajustes, caché offline) tras 7 días sin abrirla; las apps de la pantalla de
  inicio no.
- Tests: unidad de `installOffered`; e2e de instalar desde Ajustes y de la sugerencia única (iOS);
  la auditoría de accesibilidad incluye la sugerencia.
- Revisado con capturas del menú en claro y en oscuro, con los cuatro estilos.

**Pendiente / conocido**
- Nada.

### v1.5.1 — Piezas legibles en los botones de Cerámica (2026-12-12)

**Hecho**
- Menú, estilo Cerámica: la pieza blanca es terracota, como el botón destacado, y se perdía sobre
  él («Jugar contra el bot» sin partida guardada, «Continuar partida» y «Reanudar»). En ese botón,
  las piezas sueltas del glifo se dibujan con los colores de las negras, a la manera de la cerámica
  de figuras negras (`MenuGlyph.svelte`). Los demás estilos y el peón del tablero libre no cambian.
- Revisado con capturas de antes y después, en claro y en oscuro, con y sin partida guardada.

**Pendiente / conocido**
- Nada.

### v1.5.0 — La derrota del bot, a lo grande (2026-12-11)

**Hecho**
- Secuencia de derrota en la figura de la mesa: susto, temblor, caída de lo que lleva cada bot y
  hundimiento (`BotFigure.svelte`, estilos «bot reactions» de `styles.css`, `BOT_DROPS`).
- Sonido de cada caída (`Sfx.drop`), sincronizado con la animación.
- Tests: unidad de `BOT_DROPS` (`bots.test.ts`) y e2e de la caída (`bot-figure.spec.ts`).
- Revisado con capturas de los diez bots, en perspectiva y en plano, y con movimiento reducido.

**Pendiente / conocido**
- Los sonidos de las caídas, como las voces, están ajustados en el ordenador; falta oírlos en un
  móvil real.

### v1.4.0 — El bot, al otro lado de la mesa (2026-12-11)

**Hecho**
- La figura del bot detrás del tablero, sobre la escena del Olimpo, en perspectiva y en plano
  cuando cabe (`BotFigure.svelte`, colocada por `GameScreen`).
- Reacciones a las capturas, al jaque y al mate, con gesto y voz sintetizada por nivel
  (`reaction.ts`, `Sfx.voice`); el retrato de la franja reacciona cuando la figura no está.
- Tests: unidad de `botReaction` y e2e de la figura y del retrato (`bot-figure.spec.ts`).

**Pendiente / conocido**
- Con el tablero plano en móviles de pantalla corta (iPhone 14, SE) la figura no cabe y reacciona
  el retrato. Las voces se han ajustado de oído en el ordenador; falta oírlas en un móvil real.

### v1.3.2 — Muestras de estilo en Safari, bis (2026-12-09)

**Hecho**
- Sin el recorte de la v1.3.1, en iPhone las muestras de estilo se salían del marco: Safari
  ensanchaba cada casilla al tamaño propio del dibujo y no resolvía el alto del 100 % en una caja
  con `aspect-ratio`. Ahora las columnas son `minmax(0, 1fr)` y la pieza toma su tamaño del ancho
  (80 %, `aspect-ratio: 100 / 120`), centrada en la casilla.
- Verificado con el WebKit de Playwright (perfil iPhone 14), también tras bajar al final de
  Ajustes y volver; los e2e siguen solo en Chromium.

**Pendiente / conocido**
- Nada: confirmado en iPhone real (2026-12-09).

### v1.3.1 — Muestras de estilo en Safari (2026-12-09)

**Hecho**
- Ajustes › Estilo de piezas: en iPhone las piezas de las muestras desaparecían tras salir y volver
  con el scroll. Las casillas redondean sus propias esquinas (sin recorte `overflow: hidden`) y las
  piezas de muestra no llevan la sombra `filter: drop-shadow`, la combinación que Safari dejaba
  sin repintar. No se reproduce en Chromium: verificación en iPhone real.
- CLAUDE.md: un commit por versión (`chore(release): vX.Y.Z — título`), sin commits intermedios.

**Pendiente / conocido**
- Resuelto en la v1.3.2: sin el recorte, las muestras se salían de su marco en Safari.

### v1.3.0 — Reiniciar el récord (2026-12-09)

**Hecho**
- Ajustes › Progreso: «Reiniciar el récord contra los bots» borra las ganadas, perdidas y tablas
  de cada nivel (y con ellas la sugerencia de subir o bajar), tras confirmarlo; no se puede
  deshacer. El último rival, color y reloj elegidos se mantienen. Sin récord, la fila sale
  desactivada. e2e en los dos móviles.
- Releases en un solo commit por versión (`chore(release): vX — título`), como el historial reescrito.

**Pendiente / conocido**
- Nada.

### v1.2.2 — Repositorio público (2026-12-09)

**Hecho**
- Revisión antes de abrirlo: sin secretos, rutas locales ni correos en el código ni en el
  historial. Los commits llevan el nombre y el correo del autor (decisión del usuario: se mantiene).
- **Historial reescrito** antes de abrirlo (decisión del usuario): un commit por versión, de la
  v0.1.0 a la v1.2.2, con su fecha original y, en el cuerpo, la lista de los commits que agrupa.
  Las etiquetas apuntan a esos commits.
- Tests del reloj contra el bot: pierde quien se queda sin tiempo, en los dos sentidos.
- `SOURCE_PUBLIC = true`: Ajustes › Acerca de enlaza al código y dice «Software libre (GPL-3.0)»,
  `licenses.txt` nombra la licencia de la app y la build vuelve a llevar mapas de código. El e2e de
  Acerca de comprueba el enlace y la licencia.
- Repositorio de GitHub con visibilidad pública.

**Pendiente / conocido**
- Nada.

### v1.2.1 — Retoques (2026-12-09)

**Hecho**
- **Reloj como fila de ajuste** en la pantalla de rival y en la sala del amigo: «Reloj» a la
  izquierda, el valor a la derecha y `›`, como en Ajustes. A todo el ancho quedaba hueco como botón
  (decisión del usuario; se descartó poner «Al azar» junto al reloj: es parte del mismo grupo de
  colores).

### v1.2.0 — Más simple (2026-12-09)

**Hecho**
- **Fuera «Ventaja»** (decisión del usuario): el tablero libre la cubre y es más potente (ver
  §7 ter). La pantalla de rival queda con «Reloj» a todo el ancho; la hoja de dos jugadores y la
  sala del amigo, sin el botón.
- **Héroe, Titán y Semidiós rehechos**: Heracles bajo la cabeza del león, con los colmillos sobre
  la frente y la maza al hombro; Atlas levantando la esfera celeste, codos fuera y ojos apretados;
  Perseo con casco alado, espada en alto y escudo pulido.
- Confirmado por el usuario en su iPhone: tras girar y volver, los toques caen en su sitio (v1.1.0).

**Pendiente / conocido**
- Nada nuevo.

### v1.1.1 — Arreglos tras la 1.1.0 (2026-12-09)

**Hecho**
- **Fondo con el tablero plano**: el horizonte va justo encima del tablero, así que el paisaje ya no
  queda cortado por él; se encoge para caber y siempre cubre el ancho.
- **Retratos de los bots rehechos** (a petición del usuario: parecían estatuas genéricas): cada uno es
  una figura con el pie y el cuello de las piezas y un personaje propio en la cabeza, con ojos y
  expresión, casi siempre asimétrico (casco corintio de perfil, Heracles con la piel de león, Atlas
  sosteniendo el globo, la Pitia con los ojos cerrados, Apolo con la lira, Zeus con el rayo). En las
  fichas se encuadran como un retrato: cabeza y hombros, cortados por el borde.
- **Retrato del bot en la partida**: se dibuja como en la escalera de niveles, juegue con el color
  que juegue; con negras en tema oscuro apenas se veía.
- **Entre dos dispositivos**, «no acepta las tablas / deshacer» se muestra unos segundos y desaparece
  (antes se quedaba hasta otro aviso).

**Pendiente / conocido**
- Lo de la v1.1.0 (confirmar en el iPhone instalado los toques tras girar; confirmado después).

### v1.1.0 — Tablero libre y partidas con ventaja (2026-12-09)

**Hecho**
- **Tablero libre** (§7 ter): colocar piezas a mano o pegar una FEN, con avisos de posición
  imposible, enroques y captura al paso. Desde ahí: practicar (deshacer libre, sin rendirse,
  vuelta a «Editar posición»), jugar contra un bot, en este dispositivo o entre dos. La posición se
  guarda y sobrevive a una recarga (`src/core/position.ts`, con sus tests).
- **Partidas con ventaja**: un bando cede una pieza desde el inicio, contra el bot, en local o
  entre dos dispositivos.
- **Protocolo v2** entre dispositivos: viaja la posición de partida; si el otro tiene una versión
  anterior, se le avisa. Historial y revisión aceptan partidas que no empiezan en la posición
  inicial.
- **Fondos rehechos**: el tablero se apoya en un suelo con su misma perspectiva y el paisaje queda
  tras el horizonte; nada de nubes ni mar delante del tablero. Infantil nuevo (sin arcoíris). Con
  poco cielo (tablero plano en el móvil) el paisaje lejano se encoge en vez de cortarse.
- **Retrato para cada nivel de bot**, dibujado como las piezas (mismos roles y colores por estilo):
  en la escalera de niveles, en el selector del tablero libre y en la franja del rival.
- README con las novedades y capturas nuevas.
- Hoja FEN más clara: explica el formato; Copiar, Pegar y Cargar con el mismo peso.
- **Arreglo**: en el iPhone con la app instalada, tras girar a horizontal y volver, los toques
  quedaban desplazados respecto a lo dibujado hasta cerrar la app. Era la reescritura de la etiqueta
  `viewport` que hacía la v1.0 tras cada giro; se quita.

**Pendiente / conocido**
- Con el tablero plano en móviles bajos el paisaje se ve pequeño: no hay más cielo.
- Confirmar en el iPhone instalado que los toques ya caen en su sitio tras girar, y que el margen
  superior se mantiene bien.
- Lo pendiente de la v1.0 sobre el repositorio público sigue igual.

### v1.0.0 — Publicación (2026-12-09)

**Hecho**
- **Rendimiento** (Lighthouse 12, móvil con 4G lenta simulada, build local): rendimiento 97,
  accesibilidad 100, buenas prácticas 100, SEO 100. FCP 2,0 s, LCP 2,2 s, TBT 30 ms, CLS 0,03;
  178 KiB en la carga. JS principal 107 kB gzip; jsQR (46 kB gzip) solo se carga al escanear;
  el motor WASM (1,8 MB) se precachea para jugar sin conexión.
- **Fondo «Olimpo»** detrás del tablero, por defecto: uno por estilo de piezas, de día y de
  noche, con el templo del menú compartido (`Temple.svelte`). Se puede volver al fondo liso.
- **Solo en vertical** en el móvil: aviso «Gira el móvil» en horizontal, que pausa el reloj
  (salvo en partidas entre dos dispositivos). Arreglo del margen seguro de iOS tras girar (fallo
  de WebKit 191363; pendiente de confirmar en iPhone) y margen de la franja del rival.
- Arrastre con ratón bajo el puntero (la elevación solo es para el dedo); tablero en perspectiva
  oculto durante el deslizamiento entre pantallas.
- Pantalla de arranque que enlaza con la app, pasos de instalación en iPhone según la versión de
  Safari, salida para otros navegadores, banda contra el desenfoque de la barra de estado en
  iOS 26+, sonidos más suaves y `robots.txt`.
- **Licencias**: revisión completa y `npm audit` a 0 (ver §7). Ajustes › Acerca de: versión,
  licencias en una pantalla propia (`licenses.txt`, generado en cada build) y autor. El menú
  queda sin pie.
- **Repositorio privado por ahora** (decisión del usuario): un solo interruptor,
  `SOURCE_PUBLIC` en `src/ui/links.ts`, oculta el enlace al código, la mención a la GPL en la
  app y en `licenses.txt`, y los mapas de código de la build (Vercel ya los bloquea, pero `dist/`
  debe servir en cualquier hosting). La licencia del código sigue siendo GPL-3.0-or-later.
- README con capturas nuevas y enlace a la demo (https://xakolimpo.fasl.dev).

**Pendiente / conocido**
- Al hacer público el repositorio: `SOURCE_PUBLIC = true` y ajustar los dos e2e que comprueban
  que no aparecen el enlace ni la GPL.
- Confirmar en un iPhone real el arreglo del margen seguro tras girar.

### v0.9.0 — Partida entre dos dispositivos (2026-12-09)

**Hecho**
- WebRTC directo en la red local, sin STUN/TURN ni servidores (`src/net/peer.ts`): canal de datos
  negociado, sin trickle ICE. Del SDP solo viaja lo imprescindible (ufrag, pwd, huella DTLS y
  candidatos de host, incluidos los mDNS `.local`), en binario y base64url (`src/net/signal.ts`):
  el SDP completo se reconstruye en el otro lado.
- **Emparejar conecta personas**, no partidas (decisión del usuario): dos QR, los dos escanean.
  Cada pantalla dice el paso («Paso 1 de 2») y quién muestra y quién escanea (dos móviles
  dibujados). Cada uno escribe su nombre antes de mostrar su código; se guarda y se puede cambiar
  en Ajustes. La invitación es un enlace a la app con el código tras `#`: la cámara del móvil
  también sirve. Si no hay cámara (o no hay permiso), se pega el código.
- Cada móvil tiene una **identidad** (par de claves ECDSA P-256 en IndexedDB, privada no
  exportable), la misma para todos sus amigos. Los mensajes van firmados, con número de secuencia
  contra repeticiones y un resumen de las jugadas para notar si se desincronizan
  (`src/net/protocol.ts`).
- Ya conectados, uno propone partida (color y reloj) y el otro acepta. La **conexión se
  mantiene** entre partidas y al ir al menú («Jugar con Ana · Conectado ahora»); revancha con
  colores cambiados. Tablas y deshacer necesitan que el otro acepte; la rendición no. Cada móvil
  solo marca la caída de bandera de su jugador; los relojes se paran si el otro no está.
- **Amigos** (`src/core/friends.ts`): clave, nombre propio, nombre local opcional y una partida a
  medias cada uno. La lista dice si está conectado o «No disponible · emparejad de nuevo»; se
  renombran y se borran como las partidas. Al volver a emparejar se reconoce a la persona por su
  clave y la partida sigue: los dos comparan su partida y aplican la misma regla (si solo uno la
  tiene se descarta; si difieren, la más larga gana si la otra es su principio; si no, las dos
  vuelven a la última jugada común). El historial guarda el nombre del rival.
- Sonido en la app instalada en iPhone (el audio se desbloquea al terminar el toque y se reanuda
  si iOS lo deja «interrumpido») y un «tic» suave en botones e interruptores.
- Dependencias: uqr (MIT) para generar QR y jsQR (Apache-2.0) para leerlos donde no hay
  `BarcodeDetector`; ambas en el bundle, sin cargas externas.
- e2e `two-devices.spec.ts` con dos contextos de navegador conectados de verdad: emparejar,
  proponer, tablas, revancha, conexión que sigue en el menú, rendición, salir y volver, corte de
  conexión y reanudación tras volver a emparejar.

**Pendiente / conocido**
- Redes con aislamiento de clientes o VPN pueden impedir la conexión; la app lo explica.
- iOS corta la conexión al bloquear la pantalla o pasar a segundo plano: hay que volver a emparejar.
- La identidad es del navegador: en iPhone, Safari y la app instalada son identidades distintas.

### v0.8.0 — Vista en perspectiva (2026-12-08)

**Hecho**
- Ajuste `view` (`perspective` por defecto, `flat`), en Ajustes y en el menú de la partida
  («Vista: en perspectiva · Cambiar a plana»). Solo contra el bot; el modo mesa sigue siempre plano.
- El marco se inclina con `perspective() rotateX()` alrededor del borde cercano (30°, observador a
  2,6 lados de tablero; `src/ui/projection.ts`). La caja reserva solo el alto que ocupa el tablero
  inclinado (`footprint()`), así que en apaisado y tableta crece hasta llenar el alto.
- Las piezas se ponen de pie (giro inverso, base hacia el jugador), un 15 % más grandes, con sombra
  en el suelo y un **sombreado de volumen** (luz por la izquierda, sombra por la derecha, un
  degradado compartido sobre cada parte rellena): los dibujos no cambian y sirven los cuatro
  estilos. Se pidió al usuario y lo aprobó tras verlo.
- Legibilidad (`node scripts/legibility.mjs --perspective`, fila lejana a 360 px en gris y
  desenfocada): a 34° y tamaño 1:1 las negras lejanas (peón, alfil, rey) se confundían; a 30° y
  ×1,15 se distinguen. Por eso esos valores.
- Entrada: el punto tocado se lleva al plano del tablero con la proyección inversa (probada en
  unitarios). Como las cabezas de las piezas de pie tapan la casilla de detrás, un toque en una
  casilla vacía que no es destino va a la pieza que se ve ahí (la más cercana si se solapan).
- Animaciones revisadas en esta vista: deslizar, arrastrar (la sombra marca la casilla destino),
  pista, rendición y caída del rey. Con `prefers-reduced-motion` el cambio de vista no se anima.
- La inclinación sale solo del CSS (distancia del observador en unidades de contenedor, `cqw`):
  el tablero está inclinado desde el primer fotograma, sin medir nada. La animación de la
  inclinación solo se usa al cambiar de vista, no al abrir una partida.
- WebKit, con el tablero inclinado, atribuye los toques al marco y no al tablero: la entrada de
  puntero se recoge en el contenedor exterior, que nunca se transforma.
- **Revisión simplificada** (pedida por el usuario): bajo el tablero, el resumen por bando
  (precisión y, en texto, solo los fallos que hubo), los momentos clave con su explicación a la
  vista y «Todas las jugadas (N)» plegado.
- **Interfaz** (pedida por el usuario el 2026-12-08; el tono que busca: divertido pero elegante,
  sin estridencias, con algo de Material pero propio y reconocible como ajedrez). Se descartó un
  prototipo «mármol y oro» (medallones, filetes dorados, greca en las hojas) por recargado.
  Hecho: fondo de piedra cálida y superficies marfil a juego con el marco, radio 12 px, sombra
  suave; el nombre en *Cinzel*; el texto pasa de *Atkinson Hyperlegible Next* a *Nunito*
  (elegida sobre Figtree, Outfit y Fraunces en una comparativa en pantalla; cifras de ancho fijo,
  así que los relojes no bailan); Ajustes con interruptores para las opciones sí/no.
  Iconos del menú principal con nuestras piezas (caballo, dos reyes, esquina de tablero, peón);
  los de utilidad siguen de línea. Fin de partida con los dos reyes: el vencido cae y queda
  tumbado. **Icono de la app** rehecho (el sol grande tras la cabeza del caballo se leía como un
  halo religioso): solo el caballo, más grande y con trazo más grueso, sobre la peana con una
  greca de pocas repeticiones, legible a 60 px y dentro de la zona segura de Android. El icono de
  inicio no puede cambiar con el tema (ni el manifiesto ni iOS lo permiten); el favicon sí: en
  oscuro lleva un borde claro.
  **Tema oscuro** cálido, pareja de la piedra clara (fondo `#161412`, superficies `#1f1c18`/`#262119`,
  tinta marfil) en lugar del azul grisáceo frío. Los rellenos (botón principal, selección,
  interruptores) usan un token propio `--solid`: en claro es el primario; en oscuro un tono
  profundo con texto blanco, porque un relleno claro deslumbra sobre fondo oscuro. Las piezas
  negras fuera del tablero llevan en oscuro un borde iluminado para no perder la silueta. El resto
  de pantallas (elegir rival, partidas, revisión, ajustes) ya compartía componentes y estilo; no
  necesitaron cambios de estructura. `theme-color` y el color de arranque del manifiesto alineados
  con la paleta y el icono.
  **Respuesta al pulsar** con gesto de ajedrez: el botón se hunde como una pieza que se posa
  (1,5 px y sin sombra) y vuelve con un leve rebote; la pieza de su icono se levanta con sombra
  mientras se pulsa, como en la mano, y cae al soltar (con dos reyes, el segundo un instante
  después). Sin rebote con movimiento reducido. En iOS `:active` necesita un oyente `touchstart`.
- e2e `perspective.spec.ts`: toque por la cabeza, arrastre, cambio de vista recordado y modo mesa
  plano.

### v0.7.0 — Reloj (2026-12-08)

**Hecho**
- Reloj opcional con incremento Fischer (`src/core/clock.ts`, puro, con el tiempo inyectado): 1+0,
  2+1 (bala); 3+0, 3+2, 5+0, 5+3 (blitz); 10+0, 10+5, 15+10 (rápida); 30+0, 30+20 (clásica).
  Se elige en la escalera del bot (botón «Reloj») y al empezar «Dos jugadores» (que ahora abre un
  diálogo con el reloj y «Empezar partida»). Por defecto «Sin reloj»; se recuerda la última
  elección (`progress.lastClock`).
- Como en lichess, la primera jugada de cada bando es gratis: los relojes arrancan cuando ambos han
  movido (confirmado por el usuario el 2026-12-08 frente a la regla FIDE). Se detienen fuera de la partida, con la app en segundo plano y, a dos, con cualquier
  diálogo abierto salvo la coronación; contra el bot siguen corriendo con el menú abierto.
- Caída de bandera (`GameState.flag`): derrota por tiempo, o tablas si el rival no tiene material
  para dar mate (`canMate`: rey solo nunca; una pieza menor sola solo si el que se queda sin tiempo
  tiene otras piezas con las que pueda quedar encerrado). Motivos `timeout` y `timeout-draw`.
- Relojes en las franjas (girados con la del jugador de enfrente); el que corre, en oscuro; por
  debajo de 10 s, décimas, rojo y un aviso sonoro y háptico una sola vez. Temporizadores de un
  solo uso que despiertan cuando cambia lo que se ve (cada segundo o cada décima).
- Los tiempos se guardan tras cada jugada y al pausar; la partida con reloj sobrevive a una
  recarga. El historial guarda el control y los tiempos finales.
- Contra el bot con reloj no hay «Pista» ni «Deshacer» (se ocultan).
- Bot con reloj (`src/engine/timing.ts`): cada nivel tiene un hábito de tiempo por jugada (3,2 s
  el 1 … 1 s el 10) y una capacidad de adaptarse al reloj (25 % el 1 … 100 % del 7 en adelante,
  que gastan un treintavo de lo que queda más el 80 % del incremento y nunca más de la mitad).
  En apuros (menos de 10 s o del 10 % inicial) todos aceleran, y los niveles con muestreo juegan
  peor: más temperatura y más despistes, más cuanto más flojo. Los niveles 6–10 acortan su
  `movetime` al presupuesto. Simulación del gasto (sin jugar): en 1+0 los niveles 1–5 pierden por
  tiempo hacia la jugada 26–65 de su bando y el 6 hacia la 90; en 3+0 los 1–5 solo en partidas de
  más de 60 jugadas; del 7 arriba, nunca. **Pendiente**: medir con partidas reales con reloj
  (como `npm run calibrate`) cuánto bajan de fuerza en apuros; de momento los parámetros son
  razonados, no medidos.

### v0.6.0 — Historial y revisión (2026-12-08)

**Hecho**
- Historial en IndexedDB (`src/app/archive-store.ts`, API nativa; en memoria si no hay
  IndexedDB). Cada partida terminada se guarda con fecha, modo, nivel, color, jugadas y resultado;
  al leerla se vuelve a jugar entera (`sanitizeArchived`), así que un registro dañado se descarta y
  el resultado y la posición final nunca se toman del almacén. Si se deshace una partida ya
  terminada (contra el bot) y se sigue jugando, sale del historial.
- Pantalla «Partidas» desde el menú: miniatura de la posición final, rival, resultado, fecha y
  jugadas. Borrado de una (papelera en la fila), de una selección («Seleccionar», casillas,
  «Borrar (N)») o de todas (con confirmación); tras borrar, aviso con «Deshacer» durante 6 s.
- Revisión (`src/core/review.ts`, puro y probado): probabilidad de ganar con la curva de lichess,
  clasificación por puntos perdidos (imprecisión ≥ 5, error ≥ 10, error grave ≥ 15; «mejor» si
  coincide con el motor o es la única jugada), precisión por bando (fórmula de lichess), momentos
  clave (los tres errores más caros) y explicaciones con plantillas: mate no visto, permite mate,
  pieza sin defender o ganada por una menor, horquilla, captura no aprovechada y, si no, «era
  mejor X».
- Análisis (`src/engine/analyzer.ts`): el mismo worker de Stockfish, 150 ms por posición a plena
  fuerza; las posiciones finales se puntúan por las reglas. Los resultados aparecen mientras se
  analiza y se guardan con la partida (con versión, para rehacerlos si cambia el método). Si el
  motor falla, queda el repaso jugada a jugada con «Reintentar».
- Pantalla «Revisión» (desde el resultado o el historial): tablero de solo lectura
  (`StaticBoard`) con la última jugada, su veredicto y una flecha con la alternativa del motor;
  gráfica de ventaja (pulsable); ficha de la jugada con la explicación; botones y teclado
  (← → Inicio Fin); lista de jugadas marcadas por color; resumen con precisión, conteos y momentos
  clave. Una sola columna con desplazamiento y la navegación fija abajo.
- Accesibilidad: las pantallas nuevas entran en la auditoría axe; la auditoría corre con
  movimiento reducido para no leer colores a mitad de un fundido (era intermitente).

### v0.5.0 — UX y pulido (2026-12-08)

**Hecho**
- Modo mesa: «Reiniciar» solo en el menú del dueño del móvil (pendiente de la v0.3).
- Instalación: en iPhone/iPad, botón «Instalar la app» en el menú con los pasos de «Añadir a
  pantalla de inicio»; en Chromium, el aviso nativo (`beforeinstallprompt`). Nada si ya está
  instalada.
- Accesibilidad: auditoría axe (WCAG 2.1 A/AA) en los e2e para menú, pregunta de nivel,
  escalera, partida, menú, ajustes y resultado, en claro y oscuro, y el tablero en los cuatro
  estilos. Arreglos: las coordenadas del tablero salen de los botones de casilla (el nombre
  accesible no coincidía con el texto visible) y el coral del estilo infantil se oscurece
  (`#b83d2a`) para el texto pequeño. Cada jugada se anuncia en palabras a los lectores de
  pantalla («Negras: caballo de g8 a f6, jaque»).
- Enlaces «Código fuente» (GitHub) y «Hecho por fasl.dev» en el menú principal y en Ajustes
  (navegación iniciada por el usuario, en una pestaña aparte; la app no hace peticiones). El
  proyecto es de portfolio, no comercial (aclarado por el usuario el 2026-12-08).
- `npm run calibrate`: partidas entre niveles con Stockfish real, en paralelo (Vitest, un
  enfrentamiento por fichero en `tests/calibration/`). Niveles 1–5 recalibrados (resultados en
  «Niveles de dificultad»): la escalera muestra ahora ≈ 400, 700, 900, 1100 y 1300.
- Arreglo en `StockfishClient`: si una búsqueda agotaba su tiempo, su `bestmove` tardío lo recogía
  la búsqueda siguiente; ahora se envía `stop` y se descarta esa respuesta.
- Icono de la app rehecho con el lenguaje de la ilustración del menú (caballo alado, sol, Olimpo,
  greca); favicon simplificado; sin margen en los iconos de iOS y adaptable de Android.

### v0.4.0 — Animación, game feel, búho y pista (2026-12-08)

**Hecho**
- Coronación arreglada: el diálogo se abría durante el `pointerup` y el cierre ligero nativo de
  Chrome lo cerraba al instante (el peón volvía atrás). Los `Modal` se abren en la tarea siguiente.
- Al deslizar, la pieza se eleva y se asienta; el caballo salta más alto, con sombra.
- Pulso en la casilla del rey al dar jaque (dos latidos, luego quieto).
- Coronación: el peón viaja como peón y se convierte al llegar, con un anillo dorado y sonido propio.
- Final decisivo (mate o abandono): el rey vencido cae y el del ganador brilla; el diálogo de
  resultado espera 1,3 s para que se vea. Con `prefers-reduced-motion`, sin animación.
- Transiciones entre pantallas con la View Transitions API (deslizamiento hacia delante o atrás).
  El controlador separa `screen` (lógica, inmediata) de `shownScreen` (lo que se ve).
- «Pista» (solo contra el bot): Stockfish a plena fuerza, 600 ms; selecciona la pieza, rodea la
  casilla de destino y la franja del jugador dice «Pista: Cf3». Se anula al mover o deshacer.
- Búho de Atenea (SVG original, tres expresiones): en la pregunta de nivel y en el resultado
  contra el bot. Ajuste «Búho de Atenea» (sí/no).
- Tutorial guiado **descartado** (decisión del usuario, 2026-12-08): quien sabe jugar entiende el
  tablero y los botones con nombre sin ayuda, y unos pasos sobre la interfaz no enseñan ajedrez.
  Si algún día hace falta, sería un modo que enseñe a jugar, no la interfaz.
- Tests: 72 unitarios; e2e nuevos de coronación, mate y pista (11 flujos × 2 dispositivos).

**Pendiente**
- «Reiniciar» sigue en el menú de ambos jugadores en modo mesa.

### v0.3.0 — Rediseño 2D (2026-12-08)

**Hecho**
- Fuera Three.js, los vóxeles y Pixelify Sans. Tablero plano visto desde arriba: 64 `<button>`
  con nombre accesible («e4, peón de las blancas») y piezas SVG originales encima.
- Piezas planas (silueta Staunton + detalle griego) y cuatro estilos: Mármol, Cerámica,
  Lapislázuli e Infantil. Interfaz de egunsaio, tema claro y oscuro. Ilustración del Olimpo en
  el menú con el mismo trazo que las piezas; greca real. Icono de la app rehecho.
- `BoardModel` (con tests): identidad estable de cada pieza para animar el deslizamiento.
- Arrastrar con el dedo (la pieza sube por encima del dedo; hacia abajo para el jugador de
  enfrente) además de tocar-tocar. Se puede mover durante la animación de la jugada anterior.
- Capturas: la pieza estalla en 10 fragmentos y un anillo dorado al llegar la atacante.
- Modo mesa: tablero fijo, piezas y franja de negras giradas, un menú por lado que se abre hacia
  quien lo pulsa y pausa. Ajustes y Salir solo en el menú del dueño (abajo).
- Ajustes nuevos: estilo de piezas y apariencia; los de v0.2 (`day`/`night`) se migran.
- Tests: 69 unitarios y 7 flujos e2e × 2 dispositivos (nuevos: arrastrar y capturar; modo mesa).

**Pendiente / conocido**
- Búho y tutorial, secuencia de final, «Pista» (v0.4).
- «Reiniciar» sigue en el menú de ambos jugadores en modo mesa.

### v0.2.0 — Arte (2026-12-08)

**Hecho**
- Piezas definitivas (dirección A): hoplita con casco de visera en T y penacho, columna dórica,
  Pegaso con alas y crin de oro / corcel de Hades con crin del Estigia y bridas de bronce, oráculo
  con mitra, diadema, rey con laurel (blancas) o corona de pinchos (negras). Base con anillo de
  oro y banda sombreada que las separa de la casilla. Un 7 % más grandes.
- Tablero: casillas de arenisca y serpentina, coordenadas en relieve en el marco (orientadas a
  cada jugador), greca en los laterales y borde interior teñido con el color del turno.
- Jugadas legales en fuego del Estigia con borde oscuro, más grandes (se ven en ambas casillas).
- Entorno: islas flotantes con ruinas de templo, braseros con fuego de oro (lado blanco) y del
  Estigia (lado negro), motas de luz en el menú, estrellas de noche.
- Cámara: el tablero ocupa todo el ancho (antes encuadraba el plinto entero); niebla corregida.
- Logotipo «XAKOLIMPO» en vóxeles sobre el menú, anclado al título real.
- Tema de día y de noche (escena y UI), con ajuste nuevo.
- Sello pixelado para cada nivel (brote, cayado, escudo, antorcha, espada, estrella, monte,
  ojo, templo, rayo), también en la franja del bot durante la partida.
- `scripts/legibility.mjs` (prueba de legibilidad) y capturas de noche en `scripts/screenshots.mjs`.
- Tests: 65 unitarios y los 5 flujos e2e × 2 dispositivos, en verde.

**Pendiente / conocido**
- Arrastrar piezas, captura que estalla en vóxeles, secuencia de final, búho y tutorial (v0.3).
- De noche, las piezas negras sobre casillas oscuras tienen menos contraste que de día (las
  salvan los ribetes del Estigia); revisar en dispositivo real.
- El bundle principal sube a ~201 kB gzip (antes ~190): dividir Three.js en v1.0.
- Iconos de la PWA sin cambios desde la v0.1 (siguen siendo válidos con el arte nuevo).
- Prueba en dispositivos reales pendiente.

### v0.1.0 — Jugable de punta a punta (2026-12-07)

**Hecho**
- Andamiaje Vite 8 + Svelte 5 + TS 6 + Three.js; ESLint/Prettier; comprobaciones en local
  (licencias, lint, typecheck, unit, build, e2e).
- Núcleo `GameState` sobre chess.js con todas las reglas y fin de partida; perft en 5 posiciones.
- Bot: Stockfish 19 lite (un hilo, WASM) en worker; escalera de 10 niveles (aleatorio sesgado,
  muestreo guiado, `UCI_Elo`, fuerza completa) con ritmo natural; respaldo si el motor falla.
- Escena 3D: tablero y piezas vóxel generadas por código, render bajo demanda, tocar-tocar,
  resaltados (selección, destinos, última jugada, jaque), animaciones de movimiento y captura,
  giro de cámara en hot-seat.
- UI: menú, pregunta de nivel inicial, escalera con Elo y récord, elección de color, HUD con
  turno/capturas/estado, diálogos (ajustes, jugadas, menú de partida, confirmaciones,
  promoción, fin de partida con sugerencia de nivel), avisos de actualización/offline.
- Persistencia tras cada jugada, sonidos sintetizados, háptica, es/en automático.
- PWA: manifest, iconos y splash de iOS propios, offline (motor precacheado), actualización
  solo por acción del usuario. CSP en la build.
- Docs: README (EN + ES) con capturas, LICENSE, CONTRIBUTING, THIRD_PARTY_NOTICES, ASSETS.
- Tests: 64 unitarios (Vitest) y 5 flujos e2e × 2 dispositivos (Pixel 7, iPhone 14):
  partida contra bot + recarga + deshacer, hot-seat, mate del pastor tonto, idioma, offline.

**Errores encontrados y corregidos**
- El bucle de render bajo demanda se paraba si un tween se encadenaba en un `.then()`; la
  jugada no terminaba y bloqueaba los toques en hot-seat. `Tweens` ahora despierta el bucle.
- Dígitos ambiguos en la escalera; nivel recomendado fuera de pantalla (ver decisiones 8 y 9).

**Pendiente / conocido**
- Arte provisional (v0.2): las piezas negras tienen poco contraste sobre casillas verdes; los
  puntos de destino son pequeños.
- Elo de los niveles sin calibrar (v0.4). Sin búho ni tutorial (v0.3). Sin arrastrar (v0.3).
- El bundle principal pesa ~190 kB gzip (Three.js entero): dividir y medir en v1.0.
- `npm audit`: 4 avisos moderados en glob/minimatch vía workbox-build (solo build).
- Prueba en dispositivos reales (iOS Safari instalado, Android de gama media) pendiente.
- Enlace de la demo en el README cuando se despliegue en Vercel.
