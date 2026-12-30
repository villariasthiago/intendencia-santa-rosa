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

Consultadas el 2026-12-30.

- **Ley 1597**, Orgánica de Municipalidades y Comisiones de Fomento:
  https://asesorialetradadegobierno.lapampa.gob.ar/images/stories/Archivos/AsesoriaLetrada/Leyes/LEY_N_1597.pdf
  - Texto actualizado, usado para contrastar:
    https://www.argentina.gob.ar/normativa/provincial/ley-1597-123456789-0abc-defg-746-0000lvorpyel/actualizacion
- **Constitución de La Pampa**, arts. 115 a 124 (copia de la Universidad de Palermo, no oficial):
  https://www.palermo.edu/derecho/inejep/documentacion-archivos/legislacion-y-derecho-comparado/ARGENTINA/1-Constitucion-de-la-Provincia-de-La-Pampa.pdf

| Regla | Artículo (Ley 1597) | En el juego |
|---|---|---|
| Mandato de 4 años con reelección | 9 | 48 turnos |
| Santa Rosa tiene 12 concejales | 11 y 166 | 12 bancas |
| Mayoría absoluta: 7 votos; dos tercios: 8 | 163 | Igual |
| Ordenanzas: mayoría simple de los presentes | 33 | Presupuesto sin suba de tasas |
| Ordenanzas especiales que autorizan gastos: mitad más uno del cuerpo | 33 | Obras grandes, 7 votos |
| Crear o aumentar tasas: mayoría absoluta de los presentes, voto nominal | 110 | Presupuesto con suba, 7 votos |
| Empréstitos: dos tercios del total | 85 (Constitución, art. 123 inc. 3) | Préstamo, 8 votos |
| La deuda no puede comprometer más del 25% de las rentas ordinarias | 86 inc. 3 | Se controla al pedir el préstamo |
| Preside el Concejo y desempata con doble voto | 28 y 58 inc. 3 | Solo en mayoría simple |
| Presupuesto y tarifaria anuales, a propuesta del Ejecutivo | 37 y 67 inc. 10; Constitución, art. 123 inc. 2 | Se presentan de octubre a diciembre |
| Si al 31 de diciembre no están aprobados, se prorrogan | 37 | Tasas congeladas en pesos |
| El presupuesto es el límite del gasto | 68 | Prorrogado, no hay obras grandes (regla de juego) |
| El ejercicio va del 1 de enero al 31 de diciembre | 38 | El mes 1 es enero |
| El intendente administra y ejecuta | 65 y 67 | Reclamos y obras barriales sin votación |

### Interpretaciones y simplificaciones

- El presupuesto general no se trata como "ordenanza especial que autoriza gastos": sin suba
  de tasas sale por mayoría simple.
- El doble voto no se usa para completar una mayoría absoluta ni los dos tercios.
- El Concejo sesiona siempre con los 12.
- El mandato real no empieza en enero; en el juego sí, y se arranca con el presupuesto heredado.
- En el cuarto año no se presenta presupuesto: corresponde al mandato siguiente.
- No están en el juego: veto (art. 34, todas las ordenanzas las propone el jugador), informe y
  comisión previos al empréstito (arts. 86 y 87), tope de las tasas retributivas (art. 109),
  mayoría para rebajar tasas (art. 111) y consulta popular (art. 138).
- No se cruzó con apuntes de derecho público.

## Elecciones y partidos

Consultadas el 2026-12-30.

- **Votos y padrón** (`src/data/elecciones.json`): elección de concejales de Santa Rosa del
  14 de mayo de 2023, escrutinio definitivo del Tribunal Electoral de La Pampa (Acuerdo 413/2023),
  tomado del Atlas Electoral de La Pampa: https://villariasthiago.github.io/Atlas-electoral-lapampa/
  Las elecciones de 2015 y 2019 de la misma fuente se usan en las pruebas.
- **Reparto:** Ley 1593, arts. 3 y 12: D'Hondt entre las listas con al menos el 3% del padrón.
  https://www.argentina.gob.ar/sites/default/files/03-ley_1.593_la_pampa.pdf
  (compendio de 2019; la Ley 3259 de 2020 la modificó por paridad de género y no se revisó su texto).
  Con los datos de 2015, 2019 y 2023 el cálculo da 6-4-1-1, 7-4-1 y 6-5-1 bancas.
- **Integración de las alianzas en 2023:** 5 del PJ y 1 de Patria Grande por el Frente Justicialista
  Pampeano; 3 de la UCR y 2 del PRO por Juntos por el Cambio. PlanB Noticias, 4/12/2023:
  https://www.planbnoticias.com.ar/index.php/2023/12/04/aqui-estan-estos-son-los-doce-concejales-de-santa-rosa-que-asumen-el-10-de-diciembre/

### Escenario ficticio de LLA

La Libertad Avanza no compitió por el Concejo de Santa Rosa en 2023. El juego le asigna **6.000
votos inventados** (marcados con `ficticia` en el JSON). Con ellos el Frente Justicialista pasa de
6 a 5 bancas y LLA obtiene 1. El Concejo queda: PJ 5, UCR 3, PRO 2, LLA 1, Comunidad Organizada 1.

### Reglas de juego sobre los partidos (no son datos)

- Los concejales, sus intereses y sus ajustes de lealtad son inventados.
- Las cercanías entre partidos (`concejales.json`) son una regla del juego.
- Preside el primer concejal del PJ, la lista más votada: es como se define un empate de 6 a 6
  al elegir autoridades (Ley 1597, art. 28).

## Valores ficticios

Nada de esto es un dato real. Los montos son "millones de pesos" de juego.

| Archivo en `src/data/` | Contenido |
|---|---|
| `config.json` | Caja, ingresos, gastos, inflación, castigos, préstamo, tasas y puntaje |
| `reclamos.json` | Reclamos, opciones, costos, efectos y plazos |
| `obras.json` | Obras, costos, cuotas y efectos |
| `concejales.json` | Concejales, cercanías, lealtades e intereses (todos inventados) |
| `diario.json` | Nombre del diario y titulares (medio inventado) |

Los marcadores de reclamos y obras caen en un punto **ficticio** dentro del barrio: no señalan
ninguna dirección ni problema real.

Los números se ajustaron con partidas simuladas (`tests/equilibrio.test.ts`), no con datos
de la ciudad.
