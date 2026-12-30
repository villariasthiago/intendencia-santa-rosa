# Simulador de intendencia de Santa Rosa (La Pampa)

## Qué es
Juego web de gestión municipal. El jugador es intendente de Santa Rosa durante un mandato de 4 años
(48 turnos, uno por mes) y tiene que terminar con las cuentas en orden y buena aprobación.
Es un proyecto propio: no copiar código, textos, diseño ni nombre de otros simuladores.
Nombre provisorio: "Intendencia Santa Rosa".

## Reglas de trabajo
- Hablame en español argentino, directo.
- Antes de programar una fase, mostrame el plan y esperá mi OK.
- Trabajá de a una fase. Al terminar: corré las pruebas, decime cómo probarla y hacé commit.
- No inventes datos reales (población, barrios, presupuesto, coparticipación).
  Buscalos en fuentes oficiales y anotá fuente y fecha en DATOS.md.
  Si no hay dato, usá un valor de juego y marcalo como ficticio.
- Personas, concejales, bloques, partidos y medios: todos ficticios.
- Nunca subas claves ni contraseñas al repositorio.

## Tecnología
- Vite + TypeScript, sin framework pesado.
- Mapa: Leaflet dibujando GeoJSON guardado en el repo (bajado una vez de
  OpenStreetMap con Overpass). Mostrar atribución "© colaboradores de OpenStreetMap".
- Guardado: localStorage. Supabase recién en la fase 6.
- Publicación: GitHub Pages.
- Pruebas: Vitest para toda la lógica del juego.

## Estructura
- src/core/    lógica pura (turnos, caja, aprobación, concejo), sin DOM
- src/ui/      pantallas y mapa
- src/data/    reclamos, obras, concejales y parámetros en JSON
- public/geo/  GeoJSON de Santa Rosa
- DATOS.md     fuentes

## Reglas del juego (valores ficticios, todos en src/data/config.json)
Estado: caja, aprobación (0-100), apoyo en el Concejo, mes (1-48).
Cada mes:
1. Entran coparticipación, tasas y transferencias.
2. Salen sueldos, servicios básicos y cuotas de obras. Inflación mensual configurable.
3. Aparecen 1 a 3 reclamos ubicados en el mapa, cada uno con 2 o 3 opciones
   (costo, efecto en aprobación, plazo).
4. Reclamo ignorado: empeora y puede terminar en protesta.
5. El jugador puede iniciar obras o proponer ordenanzas.
6. Cierre: resumen en un diario ficticio.

Concejo: concejales ficticios en 3 bloques, cada uno con intereses y lealtad.
Subir tasas, tomar préstamos y hacer obras grandes requiere mayoría.
Se puede negociar (ceder una obra barrial a cambio del voto). Sin coimas como mecánica.

Fin: se pierde si la caja queda negativa 2 meses seguidos o la aprobación baja de 20.
Al mes 48 hay puntaje: aprobación, caja, obras terminadas y reclamos resueltos.

Reclamos iniciales: baches, calles de tierra, luminarias, agua, cloacas,
anegamientos tras lluvias, basura y microbasurales, transporte, arbolado, plazas.

## Diseño
Primero celular (360 px de ancho), después compu. Mapa arriba, panel abajo.
Botones grandes, texto legible, contraste alto. Identidad neutra, sin colores ni
logos partidarios. Pie visible: "Juego de ficción. No representa a ningún gobierno."

## Fases
1. Base del proyecto y publicación en GitHub Pages.
2. Mapa real de Santa Rosa.
3. Motor del juego con pruebas.
4. Reclamos y obras sobre el mapa.
5. Concejo, diario y pantalla final.
6. Guardado en la nube y ranking (opcional).

## Cuándo una fase está terminada
Compila sin errores, pasan las pruebas, se probó en ancho de celular y está publicada.
