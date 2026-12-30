# Fuentes de datos

## Mapa (`public/geo/`)

- **Fuente:** OpenStreetMap, vía Overpass API (https://overpass-api.de/api/interpreter).
- **Fecha de descarga:** 2026-12-28.
- **Licencia:** ODbL 1.0. Atribución visible en el mapa: "© colaboradores de OpenStreetMap"
  (https://www.openstreetmap.org/copyright).
- **Consultas exactas:** `CONSULTAS` en `scripts/descargar-mapa.ts`. Se repiten con `npm run mapa`.

| Archivo | Contenido | Elementos |
|---|---|---|
| `limite.geojson` | Ciudad de Santa Rosa (relación 3399834) | 1 |
| `barrios.geojson` | Barrios del Municipio de Santa Rosa (relación 3419054) | 65 |
| `calles-principales.geojson` | Vías trunk, primary, secondary y tertiary, agrupadas por nombre | 151 |
| `calles-residenciales.geojson` | Vías residential y unclassified, agrupadas por nombre | 594 |
| `agua.geojson` | Lagunas y cuencos, sin fuentes ornamentales | 17 |
| `plazas.geojson` | Plazas y parques (`leisure=park`) | 97 |

### Cambios sobre los datos originales

- Coordenadas redondeadas a 5 decimales y calles simplificadas. Los bordes de barrios no se simplifican.
- Los subbarrios (nivel 10) que caen dentro de un barrio (nivel 9) no se muestran aparte.
  Por ejemplo, Butaló I, II y III quedan como "Butaló".
- Se descarta un barrio sin nombre.

### Limitaciones

- Son datos cargados por la comunidad: pueden estar incompletos o desactualizados y no
  son una delimitación oficial de barrios.
- Muchas plazas no tienen nombre en OSM o están marcadas solo como un punto.

## Reglas municipales

- **Mandato del intendente:** 4 años, con reelección (48 turnos en el juego).
  Ley provincial 1597, art. 9:
  https://asesorialetradadegobierno.lapampa.gob.ar/images/stories/Archivos/AsesoriaLetrada/Leyes/LEY_N_1597.pdf
  (consultada el 2026-12-28; puede no incluir las últimas modificaciones).

## Valores ficticios

Nada de esto es un dato real. Los montos son "millones de pesos" de juego.

| Archivo en `src/data/` | Contenido |
|---|---|
| `config.json` | Caja, ingresos, gastos, inflación, castigos, préstamo, tasas y puntaje |
| `reclamos.json` | Reclamos, opciones, costos, efectos y plazos |
| `obras.json` | Obras, costos, cuotas y efectos |
| `concejales.json` | Concejales, bloques, lealtades e intereses (todos inventados) |
| `diario.json` | Nombre del diario y titulares (medio inventado) |

Los marcadores de reclamos y obras caen en un punto **ficticio** dentro del barrio: no señalan
ninguna dirección ni problema real.

Los números se ajustaron con partidas simuladas (`tests/equilibrio.test.ts`), no con datos
de la ciudad.
