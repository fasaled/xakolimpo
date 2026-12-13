# Revisión funcional y de UI/UX — {FECHA}

| | |
|---|---|
| Versión | {versión de package.json} · {commit} {«con cambios sin commit» si aplica} |
| Build | `npm run build` + `vite preview` |
| Dispositivos | {Pixel 7, iPhone 14 (Chromium), 360×740, tablet…} |
| Idiomas y temas | {es/en · claro/oscuro · estilos} |
| Duración | {hora de inicio → fin} |

## Veredicto

{Dos o tres frases: cómo está la app y qué es lo más urgente.}

| Gravedad | Hallazgos |
|---|---|
| Crítica | 0 |
| Alta | 0 |
| Media | 0 |
| Baja | 0 |
| Pulido | 0 |

Autocrítica (agente nuevo): propuestos {N} · se quedan {N} · genéricos {N} · duplicados {N} · erróneos {N}.

## Top 5

1. {ID — título}: {por qué importa más que el resto, en una línea}.

## Plan de la revisión

{Recorridos con su persona, matrices elegidas y lo esperado en cada celda (fase 2). Se escribe
antes de probar y no se reescribe después.}

## Inventario

{Pantallas con su URL, diálogos, ajustes, estado que sobrevive a una recarga, puertas de entrada.}

## Hallazgos

<!-- Uno por bloque, en cuanto aparece. IDs H-001, H-002… Ordenar por gravedad al terminar. -->

### H-001 — {título corto}

| | |
|---|---|
| Gravedad | crítica / alta / media / baja / pulido |
| Categoría | estado de partida / navegación / coherencia / ajustes / textos / visual / accesibilidad / rendimiento / consola / reglas del producto |
| Dónde | {pantalla, URL, tamaño, tema, idioma} |
| Persona | {quién lo sufre} |

**Pasos**
1. {acción} — ![](screenshots/h-001-1.png)
2. {acción} — ![](screenshots/h-001-2.png)

**Observado:** {qué pasa}

**Esperado:** {qué debería pasar, y por qué: la propia interfaz, otra pantalla que lo hace bien o
`PLAN.md`}

**Causa probable:** `{archivo:línea}` — {una frase}

**Arreglo propuesto:** {el cambio más pequeño que lo resuelve, concreto}

---

## Matrices

{Las matrices rellenas: ✓ como se esperaba, ✗ distinto (con el ID del hallazgo), — no aplica.}

## Observaciones sin reproducir

{Lo que pareció raro una vez y no se repitió, con lo que se sabe.}

## Lo que funciona bien

{Puntos fuertes concretos que conviene no romper al arreglar lo demás.}

## Una impresión de conjunto

{Un párrafo libre: cómo se siente la app en la mano.}

## Cobertura

{Qué se recorrió, qué no y por qué (p. ej. el QR necesita cámara; WebKit real no instalado).}

## Registro del recorrido

{Recorrido · persona · pasos con hora. Es la prueba de que se usó la app, y permite repetirlo.}

## Propuesta de arreglos

| Lote | Hallazgos | Qué cambia | Riesgo | ¿Decisión tuya? |
|---|---|---|---|---|
| 1 | H-001, H-004 | {resumen} | bajo / medio / alto | {sí: pregunta concreta / no} |
