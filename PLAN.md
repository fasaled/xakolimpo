# Xakolimpo — Plan del proyecto

> Estado: **VALIDADO** (2026-12-07). v0.4.0 cerrada (2026-12-08): game feel, búho y pista. Siguiente iteración: v0.5 (UX y pulido).
> Este documento recoge el plan, las decisiones y su justificación. Se actualiza al
> cerrar cada iteración (ver «Registro de iteraciones» al final).

## 1. Resumen

Ajedrez 3D de estética voxel ambientado en la mitología griega. PWA móvil-first,
100 % cliente, offline, open source (código GPL-3.0, assets CC BY-SA 4.0).

## 2. Stack elegido

| Área | Elección | Por qué | Descartado |
|---|---|---|---|
| Lenguaje / build | **TypeScript (strict) + Vite** | Estándar moderno, HMR rápido, build estática con `base: './'` desplegable en cualquier hosting (incluidas subrutas) | Webpack (lento, más config) |
| 3D | **Three.js** (MIT), sin framework encima | Ligero, maduro, control total de draw calls y memoria: lo que importa en gama media. Las piezas voxel son geometría propia, no necesitamos un motor de juego | Babylon.js (más pesado, más de lo que necesitamos), react-three-fiber (sobrecoste de React en el bucle de render), PlayCanvas (orientado a su editor) |
| UI (menús, HUD, diálogos) | **Svelte 5** (MIT) como capa HTML sobre el canvas | Compila a JS mínimo, reactivo, sin runtime pesado; menús accesibles con HTML real (lectores de pantalla, foco, texto nítido) | React/Preact (más runtime), UI dentro de WebGL (mala accesibilidad, texto borroso), vanilla (demasiado código de estado a mano) |
| Reglas | **chess.js** (BSD-2) detrás de una interfaz propia `GameState` | Muy usado y probado; cubre enroque, al paso, promoción, jaque/mate, ahogado, triple repetición, 50 movimientos y material insuficiente; FEN/PGN/SAN. La envolvemos para poder cambiarla | chessops (GPL-3, excelente, pero API más baja de nivel; queda como plan B), reglas propias (riesgo innecesario) |
| Motor | **Stockfish (build WASM de un solo hilo, «lite» NNUE)**, GPL-3, en **Web Worker** | El motor open source más fuerte; protocolo UCI; nunca bloquea la UI al correr en worker. GPL-3 compatible con nuestra licencia | Multihilo (exige `SharedArrayBuffer` ⇒ cabeceras COOP/COEP ⇒ rompe «cualquier hosting sin config»), motores en JS puro (mucho más débiles), motores en la nube (prohibido) |
| Bot principiante | **Muestreo guiado** sobre Stockfish (`MultiPV` + softmax con temperatura + despistes) y un bot mínimo en JS para el nivel 1 y como respaldo | Stockfish, incluso con `UCI_Elo` mínimo (1320), es demasiado fuerte para un principiante real; el muestreo da errores humanos y calibrables | Solo Stockfish (no cumple «principiante real»), minimax propio (errores poco humanos), Maia/Lc0 (muy humano, pero pesado para móvil; queda como idea futura) |
| Audio | **Web Audio API con síntesis procedural** (cuerda pulsada tipo lira con Karplus-Strong, golpes de piedra, campanas) | Sin ficheros de audio ⇒ cero problemas de licencia, peso casi nulo, variaciones infinitas | Samples (licencias, peso) |
| Texturas | **Pixel-art generado por código** (canvas 16×16, `NearestFilter`) + atlas | Original por construcción, ligero, regenerable | Texturas dibujadas a mano (posible más adelante, CC BY-SA) |
| Tipografía | Fuente pixel **con licencia OFL**, autoalojada (candidata: *Pixelify Sans*) o fuente bitmap propia | OFL compatible con distribución junto a GPL; sin CDN | Google Fonts por CDN (prohibido en runtime) |
| PWA | **vite-plugin-pwa** (Workbox), `registerType: 'prompt'` + **@vite-pwa/assets-generator** para iconos/splash | Precache completo para offline, control explícito de actualizaciones, genera iconos y *startup images* de iOS | Service worker a mano (propenso a errores de caché) |
| Persistencia | `localStorage` (FEN inicial + lista de jugadas + config), con versión de esquema | Datos pequeños y síncronos: se guarda tras cada jugada y se restaura al abrir | IndexedDB (innecesario por ahora) |
| Tests | **Vitest** (unidad/integración) + **Playwright** (e2e en viewport móvil, incluido offline) | Rápidos, nativos de Vite; Playwright emula Pixel/iPhone y permite capturas para README | Jest (peor integración con Vite), Cypress (más pesado) |
| Calidad | ESLint (flat config) + Prettier + `tsc`/`svelte-check` | Estándar | — |
| Comprobaciones | **En local**, sin CI: licencias → lint → typecheck → test → build → e2e antes de cada commit | Aplicación personal; sin coste ni mantenimiento de CI | GitHub Actions (descartado por decisión del usuario) |
| Despliegue | **Vercel** construyendo desde el código fuente (`npm run build` → `dist/`), conectado al repo de GitHub | Decisión del usuario. **Sin dependencias ni configuración específicas de Vercel** (ni `@vercel/*`, ni analíticas): `dist/` sirve igual en cualquier hosting estático | GitHub Pages (propuesta inicial) |
| i18n | Módulo propio mínimo (diccionarios tipados es/en); idioma automático según `navigator.languages`, con cambio manual en Ajustes que se guarda | Dos idiomas no justifican una librería; con tipos, una clave que falte da error de compilación | i18next (demasiado para 2 idiomas) |

Las versiones exactas se fijan en `package.json` (lockfile commiteado) al crear el proyecto.

## 3. Arquitectura

```
src/
  core/            # Lógica pura, sin DOM ni Three — 100 % testeable
    game.ts        #   GameState: envuelve chess.js; jugadas, deshacer, resultado, PGN
    types.ts       #   Square, Move, Color, GameResult…
    persistence.ts #   guardar/restaurar partida y ajustes (esquema versionado)
  engine/          # Bots
    engine.worker.ts  # worker: Stockfish (UCI), muestreo guiado o bot mínimo según nivel
    levels.ts      #   tabla de niveles → parámetros (skill, profundidad, tiempo, ruido)
    bot.ts         #   API async: bestMove(fen, level) con cancelación y ritmo natural
  render/          # Three.js
    scene.ts       #   escena, luces, bucle de render bajo demanda
    voxel/         #   modelos voxel declarados como datos + mallado (greedy meshing, AO por vértice)
    board.ts, pieces.ts, highlights.ts, camera.ts, fx/ (partículas, polvo, rayos…)
  input/           # picking por raycast, tocar-tocar y arrastrar, zonas táctiles ampliadas
  audio/           # síntesis procedural, mezclador, desbloqueo en primer gesto
  ui/              # componentes Svelte: menú, HUD, promoción, historial, ajustes, diálogos
  app/             # controlador: orquesta core ↔ engine ↔ render ↔ ui (máquina de estados)
  pwa/             # registro del SW y flujo de actualización
tests/             # unit (vitest) y e2e (playwright)
scripts/           # generación de iconos/splash, capturas, etc.
```

Principios:
- **Un único dueño del estado** (`app/`): el núcleo de reglas es la fuente de verdad; render y UI solo reflejan estado y emiten intenciones (`select`, `move`, `undo`…).
- **Render bajo demanda**: solo se dibuja cuando hay animación o interacción ⇒ batería y temperatura en móvil.
- **Piezas voxel como datos**: cada pieza es una lista de capas (o función generadora) → se malla una vez → `InstancedMesh`/geometría compartida por tipo y bando. Pocas draw calls.
- **Calidad gráfica escalable**: niveles Bajo/Medio/Alto (sombras, pixel ratio, partículas, entorno), con autodetección inicial por rendimiento medido.
- **El motor nunca en el hilo principal**; el ritmo del bot se controla con un retardo mínimo variable (≈0,6–1,5 s según la posición) para que no sea instantáneo, y un tope de tiempo para que no haga esperar.

### Niveles de dificultad: una escalera con Elo visible

Objetivo: que un principiante sepa por dónde empezar y vea que progresa. La escalera tiene más
peldaños abajo, que es donde están casi todos los jugadores nuevos, y cada nivel muestra su
**Elo aproximado** al lado del nombre.

| Nivel | Nombre | Elo aprox. | Cómo juega (texto que ve el usuario) | Cómo se consigue |
|---|---|---|---|---|
| 1 | Mortal | ≈ 400 | Acaba de aprender a mover. Se deja piezas sin defender. | Jugada al azar entre las legales, con preferencia por capturas obvias |
| 2 | Pastor | ≈ 600 | Ve las capturas fáciles, pero no se defiende. | Muestreo guiado: elige entre las jugadas evaluadas por el motor con mucho «ruido» |
| 3 | Hoplita | ≈ 800 | Defiende a veces y no ve las trampas. | Muestreo guiado con menos ruido y errores graves frecuentes |
| 4 | Atleta | ≈ 1000 | Conoce lo básico y castiga los errores gordos. | Muestreo guiado con errores ocasionales |
| 5 | Héroe | ≈ 1200 | Jugador de club que empieza; táctica sencilla. | Muestreo guiado casi sin errores graves |
| 6 | Semidiós | ≈ 1400 | Piensa un par de jugadas por delante. | Stockfish `UCI_LimitStrength`, `UCI_Elo` 1400 |
| 7 | Titán | ≈ 1700 | Sólido; hay que ganarle con plan. | Stockfish `UCI_Elo` 1700 |
| 8 | Oráculo | ≈ 2000 | Nivel de experto. | Stockfish `UCI_Elo` 2000 |
| 9 | Olímpico | ≈ 2400 | Nivel de maestro. | Stockfish `UCI_Elo` 2400 |
| 10 | Zeus | 2800+ | Toda la fuerza del motor. | Stockfish sin límite, ~1–2 s por jugada |

**Muestreo guiado** (niveles 2–5): Stockfish analiza la posición con `MultiPV` (varias jugadas
candidatas con su evaluación) y elegimos una con probabilidad `softmax(eval / temperatura)`,
más una probabilidad de «despiste» por nivel. Así los errores son **humanos**: se le escapan
tácticas, no hace jugadas absurdas. Sustituye al minimax propio del plan anterior. Se mantiene
un bot mínimo en JS, sin Stockfish (nivel 1 y respaldo mientras se descarga el WASM).

**Honestidad del Elo**:
- Se muestra redondeado a centenas y con «≈». Un icono ⓘ explica: «Estimación frente a otros
  motores; no es un Elo FIDE ni de ninguna web».
- Por encima de 1320, el ancla es el `UCI_Elo` de Stockfish, que está calibrado oficialmente.
  En móvil, con poco tiempo por jugada, la fuerza real será algo menor; se compensa en la
  calibración.
- Por debajo de 1320 no hay ancla oficial. **Calibración automática**: un script (`npm run
  calibrate`, aparte de los tests por duración) juega cientos de partidas rápidas entre niveles
  adyacentes y contra `UCI_Elo 1320`, calcula las diferencias de Elo (modelo logístico) y ajusta
  temperatura y despistes hasta que la escalera quede espaciada unos 200 puntos. Los
  resultados se guardan en `src/engine/levels.ts` y se documentan aquí.

**UX de la escalera** (menú «Jugar contra el bot»):
- Lista vertical de peldaños, con el sello de cada nivel y su `≈ Elo` en una insignia a la derecha.
- Primera vez: el búho pregunta «¿Cuánto sabes de ajedrez?» con tres respuestas (*Estoy
  aprendiendo* → Pastor, *Juego a veces* → Atleta, *Juego mucho* → Titán) y deja preseleccionado
  ese peldaño. La escalera completa sigue visible.
- Progreso guardado en local por nivel: victorias, derrotas y tablas, y una estrella al ganar.
  Tras 2 victorias seguidas se sugiere subir un peldaño («¿Pruebas con Atleta, ≈ 1000?»), y tras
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
(Mortal ≈ 400 → Zeus 2800+), cada uno con su sello, su Elo aproximado y una frase que describe
cómo juega (ver §3, «Niveles de dificultad»); color en tres bloques
grandes (Blancas / Negras / Al azar).

**Flujo de pantallas** como pila (menú → configuración → partida → modal); «atrás» siempre
desapila. Estados obligatorios: carga del motor, partida, promoción, confirmación de
abandonar/reiniciar, fin de partida (victoria/derrota/tablas con el motivo), ajustes, aviso de
actualización, ayuda de instalación en iOS.

**Textos**: verbos claros y en minúscula inicial («Deshacer jugada», «Abandonar partida»); el
resultado repite el verbo («Partida abandonada»); los errores dicen qué hacer, sin disculpas.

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
  dentro del menú; «Rendirse» rinde a quien abrió el menú. «Ajustes» y «Salir al menú» solo están
  en el menú del jugador de abajo (el dueño del móvil, que lo ve al derecho; decisión del usuario).
- **Arrastrar con el dedo** además de tocar-tocar: la pieza sube por encima del dedo y se resalta
  la casilla de destino.
- **Capturas**: la pieza comida estalla en fragmentos cuando llega la atacante (solo se desvanece
  con `prefers-reduced-motion`).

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
| El Elo mostrado no coincide con la fuerza real | Calibración automática por partidas entre niveles, «≈» visible y explicación ⓘ; recalibrar al cambiar de versión de Stockfish |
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
- **v0.5 — UX y pulido**: calibración automática del Elo, autodetección de calidad,
  accesibilidad, ayuda de instalación en iOS. (La revisión de partidas pasa a la v0.6.)
- **v0.6 — Historial y revisión** (§7 bis): historial completo de partidas con borrado de una,
  de una selección o de todas; repaso jugada a jugada y revisión automática con explicaciones,
  offline y en segundo plano.
- **v0.7 — Reloj** (§7 bis): partidas con reloj opcional (bala, blitz, rápida, clásica), contra
  el bot y entre dos personas, elegido al empezar la partida; el bot gestiona el tiempo según su
  nivel. Va después de la v0.5 porque necesita los niveles ya calibrados.
- **v1.0 — Publicación**: auditoría de rendimiento (Lighthouse, dispositivos reales), capturas
  y demo en el README, revisión de licencias, despliegue final.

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
- Decidido (2026-12-08): en partidas con reloj no hay «Pista» ni «Deshacer» contra el bot. Entre
  dos personas se puede pausar desde el menú.

## 8. Decisiones tomadas (2026-12-07)

1. Nombre: **Xakolimpo**, con «m» («Olinpo» parecería una falta de ortografía en castellano).
2. Modos: contra el bot y contra otra persona. Contra otra persona es **en el mismo dispositivo**
   (hot-seat o modo mesa); el juego en red necesitaría servidor y queda fuera por el requisito de
   «100 % cliente».
3. Arte: **dirección A** («Olimpo contra Inframundo»), en la versión colorida de §4 bis.
4. Despliegue: **Vercel** desde el código fuente, sin dependencias de Vercel.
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
    de cada commit. Repo en GitHub, privado hasta terminar el desarrollo.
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

1. `git clone https://github.com/fasaled/xakolimpo.git` (repo **privado** hasta terminar el desarrollo).
2. Node.js ≥ 22. Luego `npm install` y `npx playwright install chromium`. El motor
   (`public/engine/`) se copia solo desde `node_modules` al hacer `npm run dev` o `npm run build`.
3. Reinstalar las skills de agente según §4 ter (opcional, pero se usan como guía).
4. Comprobar que todo está en verde: `npm run check`.
5. Siguiente iteración: la primera de §7 que no figure en el registro (§9). Empezar por la
   lista «Pendiente / conocido» de la última entrada del registro.

## 9. Registro de iteraciones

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
