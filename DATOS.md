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
| `zonas.geojson` | Lugares que no son barrios: Laguna Don Tomás, Parque Lineal y vías del ferrocarril | 3 |

### Zonas

- **Descarga:** 2026-12-30, con `npm run mapa:zonas` (consulta en `scripts/descargar-zonas.ts`).
  Quedaron 3 elementos: la laguna (3 polígonos), el Parque Lineal (1) y las vías (15 tramos).
- Las vías se recortan al límite de la ciudad: OpenStreetMap las devuelve enteras.
- En esa descarga el Parque Lineal todavía termina antes de la avenida Belgrano: no incluye la
  etapa inaugurada el 31/10/2026. No se completó a mano.

### Mapa 3D del juego (`public/maqueta/`)

Se baja con `npm run mapa:3d`. Cubre todo el casco urbano (bordes en `src/maqueta/zona.ts`).

- **Edificios:** contornos de Overture Maps (https://overturemaps.org), que reúne OpenStreetMap y otras
  fuentes. Licencia ODbL. La versión y la fecha quedan escritas en `indice.json`.
- **Calles, nombres y verdes:** OpenStreetMap, vía Overpass.
- **Superficie de las calles:** la que informa OpenStreetMap (`surface`), agrupada en tierra o
  pavimentada según https://wiki.openstreetmap.org/wiki/Key:surface (consultada el 2026-12-30).
  Las que no tienen el dato se dibujan con otro color: no se suponen de tierra ni asfaltadas.
- **Ancho de las calles:** estimado por tipo, cantidad de carriles y mano. No es una medición.
- **Ficticio:** los árboles, los colores y la altura de los edificios que no la informan.
- Los contornos pueden faltar, sobrar o estar desactualizados. Al descargar se controla que ningún
  barrio quede cortado o sin casas.

### Cambios sobre los datos originales

- Coordenadas redondeadas a 5 decimales y calles simplificadas. Los bordes de barrios no se simplifican.
- Los subbarrios (nivel 10) que caen dentro de un barrio (nivel 9) no se muestran aparte.
  Por ejemplo, Butaló I, II y III quedan como "Butaló".
- Se descarta un barrio sin nombre.

- **Fonavi 25** (relación 20325802) se dibuja aparte, encima de "Fonavi & Pampa", porque tiene
  reclamos propios. Agregado el 2026-12-30.
- Sin ubicación confiable, así que sus reclamos salen sin marcador: Micaela García, El Amanecer y
  Fonavi 34 (en el mapa solo figura "Fonavi 34 Bis" y no consta que sea el mismo).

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
| Quórum: mayoría absoluta de los miembros (7) | 163; reglamento, art. 14 | Con menos no se vota |
| La asistencia es obligatoria; un tercio puede compeler a quien falte sin justificar | 51; reglamento, arts. 8, 10 y 88 | Botón para compeler, sin costo |
| Empate: se reabre el debate y, si vuelve a empatar, decide quien preside | 58 inc. 3; reglamento, art. 110 | Desempate en mayoría simple |
| El ejercicio va del 1 de enero al 31 de diciembre | 38 | El mes 1 es enero |
| El intendente administra y ejecuta | 65 y 67 | Reclamos y obras barriales sin votación |

**Reglamento interno del Concejo Deliberante de Santa Rosa**, Disposición 2/2000, última reforma
Disposición 17/2004: https://concejosantarosa.gob.ar/reglamento-interno/ (consultado el 2026-12-30).

### Interpretaciones y simplificaciones

- Concesión en los parques: se pide dos tercios del total (Ley 1597, art. 100: uso y ocupación de
  inmuebles municipales por privados) con licitación previa y control (arts. 90 y 94). Aplicar el
  art. 100 a locales dentro de un parque es interpretación; el art. 90 habla de servicios públicos.
- El presupuesto general no se trata como "ordenanza especial que autoriza gastos": sin suba
  de tasas sale por mayoría simple.
- El doble voto no se usa para completar una mayoría absoluta ni los dos tercios.
- Sesiones ordinarias: 1 de marzo a 30 de noviembre (art. 14). El juego deja votar todos los
  meses, como si el Ejecutivo convocara a extraordinarias (art. 67 inc. 7).
- Que el PJ no baje al recinto cuando perdería por el desempate es **conducta del juego**, no una
  regla. Lo mismo vale para votar cada proyecto una sola vez por mes y para negociar votos.
- En la elección de autoridades, el reglamento (art. 4) resuelve el empate dentro de una misma
  lista por edad y la Ley 1597 (art. 28, reforma de 2005) por orden de lista: prevalece la ley.
- El mandato real no empieza en enero; en el juego sí, y se arranca con el presupuesto heredado.
- En el cuarto año no se presenta presupuesto: corresponde al mandato siguiente.
- No están en el juego: veto (art. 34, todas las ordenanzas las propone el jugador), informe y
  comisión previos al empréstito (arts. 86 y 87), tope de las tasas retributivas (art. 109),
  consulta popular (art. 138).
- No se cruzó con apuntes de derecho público.

## Elección 2027

Consultadas el 2026-12-30.

- **Intendente:** gana el más votado (Ley 1597, art. 9).
- **Bancas:** D'Hondt entre las listas con al menos el 3% del padrón (Ley 1593, arts. 3 y 12):
  https://www.argentina.gob.ar/sites/default/files/03-ley_1.593_la_pampa.pdf
  (compendio de 2019; la Ley 3259 de 2020 la modificó por paridad de género y no se revisó su texto).
- **Viceintendente:** el primer concejal de la lista ganadora (art. 12). Ocupa una banca y vota (art. 21).
- **Presidencia del Concejo:** la elige el Concejo; con empate, gana la lista más votada (art. 28).
- La cuenta de D'Hondt se verifica en `tests/elecciones.test.ts` con los resultados de concejales de
  2015, 2019 y 2023 (Tribunal Electoral, vía https://villariasthiago.github.io/Atlas-electoral-lapampa/).
  El juego no usa esos votos.

### Antecedentes (no aparecen en el juego)

- 2007: Juan Carlos Tierno gana la intendencia por el PJ. El 7 de marzo de 2008 la Legislatura
  aprueba la intervención del municipio:
  https://www.lanueva.com/nota/2008-3-8-9-0-0-la-legislatura-aprobo-la-intervencion-de-santa-rosa
- 31 de agosto de 2008: Tierno vuelve a competir por el PJ y pierde con Francisco Torroba (UCR,
  por el FrePam):
  https://www.lacapital.com.ar/politica/la-pampa-el-candidato-la-ucr-ganoacute-la-intendencia-santa-rosa-n301227.html
  Después lidera Comunidad Organizada, por fuera del PJ.
- 27 de noviembre de 2026: acta del frente de LLA, UCR, Comunidad Organizada, MID y MoFePa. El PRO
  participó y no firmó; a la fecha de consulta no se encontró que se haya sumado:
  http://www.laarena.com.ar/la-pampa/sin-el-pro-la-oposicion-firmo-acuerdo-para-un-frente-electoral-2026112718420
  https://www.infobae.com/politica/2026/11/27/la-libertad-avanza-se-alio-con-la-ucr-el-mid-y-partidos-provinciales-para-armar-un-frente-electoral-en-la-pampa/
- El frente se anunció para las elecciones provinciales y eventualmente las nacionales. **Aplicarlo
  a la intendencia es un supuesto del juego.**

### Todo lo demás de la elección es ficticio

- Padrón, participación, caudales por partido, rendimiento en alianza, margen de error y lealtades
  (`src/data/elecciones.json`).
- Los 60 candidatos (`src/data/candidatos.json`). La lista alterna mujer y varón. Doce nombres son
  versiones deformadas de los concejales en funciones (PlanB Noticias, 4/12/2023, y la integración
  de 2026 publicada por el Concejo); los demás son inventados. La conducta, los intereses y las
  lealtades de todos son ficticios.
- Las reglas sobre los partidos: cercanías, peso de la aprobación en el PRO y precio del voto de la
  oposición.
- A cada aliado le alcanza con un lugar entre los primeros 6; sin ninguno aporta el 40% de sus votos.
  El partido del vice aporta un 15% más. El PRO se suma solo si tiene ese lugar.
- En el gobierno los aliados pierden lealtad cada mes, se pueden pasar a la oposición (con menos de
  30) y se los retiene cumpliendo obras. Es conducta del juego, sin dinero de por medio, y no una
  regla del Concejo.

## Problemas de la ciudad (2026)

Consultadas el 2026-12-30. El detalle, con fecha y link de cada nota, está en `PROBLEMAS-2026.md`.

- **Fuentes oficiales:** Municipalidad (https://www.santarosa.gob.ar/) y Concejo Deliberante
  (https://www.concejosantarosa.gob.ar/), incluida la Ordenanza 7214/2026.
- **Medios:** La Arena, El Diario de La Pampa, Diario Textual, Plan B Noticias, La Pampa 24,
  Impacto Castex, InfoPico, La Pampa Día x Día y FARCO.
- **Límites:** búsqueda por tema, con la mayoría de las notas leídas en extracto. No se revisó el
  Boletín Oficial. Algunos temas tienen una sola fuente y está aclarado.
- Los costos, plazos y efectos que tengan en el juego son ficticios, igual que el reparto de los
  problemas en los meses y la probabilidad de que una gestión salga bien (60%).
- Temporales: de octubre a abril, 1 posibilidad en 4 por mes, hasta 3 barrios inundados. El
  mantenimiento (10 por mes, protege desde el tercero) y la obra de canales restan uno cada uno; el
  desagüe troncal los evita. La temporada y las probabilidades son reglas de juego, no datos de clima.
- Obras de canales y de la cava, descuento provincial del 25% y asfalto por etapas: valores ficticios.
- Zonas: costos de reclamos y obras, canon de la concesión (10 por mes, ya descontado el control) y
  seis meses de licitación, ficticios. Que el corredor verde espere el convenio de las vías es regla
  del juego.
- Rechazar (−2, −4 o −6 de aprobación), patear (4 meses y 20% más caro) y derivar (6 meses, sale 4 de
  cada 10 veces, −1): valores ficticios.
- Desde R5a los ingresos y gastos fijos salen del Presupuesto 2027 (ver `RECAUDACION.md`, tabla "Escala
  mensual 2027"). Lo que queda después de los gastos fijos son los trabajos públicos y bienes de capital
  (835 por mes), que en el juego pagan reclamos y obras. Que los aportes provinciales se repitan cada año
  es un supuesto del juego (en 2026 fueron cero). El superávit anterior entra solo en 2028.
- Costos de reclamos, obras, préstamo, mantenimiento, canon y caja inicial: ficticios, multiplicados por
  1,8 para la escala real. La suba de tasas del juego es del 4% (ficticio).

## Recaudación y presupuesto

Consultadas el 2026-12-30. El detalle, con artículo, página y nivel de confianza, está en `RECAUDACION.md`.
El juego todavía no usa estos datos: entran en R4 y R5.

- **Presupuestos:** Ordenanza 7283/2026 (2027), https://www.santarosa.gob.ar/municipio/normas-boletines/ver/734, y Ordenanza 7191/2025 (2026), https://www.santarosa.gob.ar/municipio/normas-boletines/ver/87
- **Tarifarias:** Ordenanza 7284/2026 (2027), https://www.santarosa.gob.ar/municipio/normas-boletines/ver/735, y Ordenanza 7192/2025 (2026), https://www.santarosa.gob.ar/municipio/normas-boletines/ver/86,
  modificada por la Ordenanza 7216/2026, https://concejosantarosa.gob.ar/normativas/ordenanza-7216-2026
- **Reglas fiscales y MTM:** Ordenanza 6985/2023, https://concejosantarosa.gob.ar/normativas/ordenanza-6985-2023,
  y Ordenanza Fiscal (texto ordenado 2019), https://www.santarosa.gob.ar/municipio/normas-boletines/ver/27
- **Valores del MTM y de la UF ganadera:** Boletín Oficial Municipal de enero a agosto de 2026, resoluciones 203, 329,
  571, 641, 649 y 665, https://www.santarosa.gob.ar/municipio/normas-boletines
- **Boleto:** Ordenanza 7214/2026, https://www.concejosantarosa.gob.ar/ordenanza-7214-2026/
- **Moratoria:** Ordenanza 7282/2026, https://www.santarosa.gob.ar/municipio/normas-boletines/ver/730
- **Fotomultas:** Ordenanza 6974/2023, https://concejosantarosa.gob.ar/normativas/ordenanza-6974-2023
- **RTO:** Ordenanza 6977/2023, https://concejosantarosa.gob.ar/normativas/ordenanza-6977-2023
- **Coparticipación:** Ley 1065, texto actualizado,
  https://www.argentina.gob.ar/normativa/provincial/ley-1065-123456789-0abc-defg-030-0000lvorpyel/actualizacion
- **Tope y mayorías para tasas:** Ley 1597, arts. 109 a 111. Rebajar tasas con carácter general necesita 7 votos.
- **Medios, solo como complemento:** La Arena, El Diario de La Pampa, Diario Textual, Plan B Noticias,
  Diario Noticias y LM Neuquén.
- **Límites:** son montos aprobados, no ejecutados. La Tarifaria 2027 se leyó en parte. No se suben los PDF ni
  datos de contribuyentes.

## Organigrama y personal

Consultadas el 2026-12-30. El detalle está en `ORGANIGRAMA.md`. El juego todavía no usa estos datos: entran en R4b y R4c.

- **Secretarías y facultades del intendente:** Ordenanza 7021/2024, arts. 1, 4, 14, 16 y 17,
  https://concejosantarosa.gob.ar/normativas/ordenanza-7021-2024
- **Direcciones, gasto y cargos:** Ordenanza 7283/2026 (Presupuesto 2027), anexo, Planillas 2 a 11 y planillas del EMSU,
  https://www.santarosa.gob.ar/municipio/normas-boletines/ver/734
- **Nombrar y remover:** Ley 1597, art. 67 inc. 14.
- **Estabilidad y cierre de áreas:** Ley 643, arts. 45 a 49,
  https://www.argentina.gob.ar/normativa/provincial/ley-643-123456789-0abc-defg-697-0000lvorpyel/actualizacion
- **Interpretación propia:** qué cargos son políticos. El presupuesto no lo aclara.
- **Falta verificar:** la ordenanza que aplica la Ley 643 al municipio.

## Presupuesto por área y tasas (R4b)

- **Montos por área:** estimación propia. Se toma lo que no es personal de cada área (ORGANIGRAMA.md) y se
  reduce en proporción para que sume bienes y servicios, transferencias y deuda (3.176,8 por mes); el
  resto son obras y bienes de capital, que ya son el margen del juego.
- **Tasas:** lo que deja de entrar sale de RECAUDACION.md (por año, dividido 12).
- **Ficticio:** todos los efectos (reclamos, aprobación, menor cobro, actividad que vuelve a los 12
  meses, coparticipación a los 36) y los topes de −20% y +10%.
- No está en el juego la ampliación del 15% por emergencia (Presupuesto 2027, art. 14).
- **Tres de Febrero** (consultado el 2026-12-30), solo como referencia de ideas. Fuentes del municipio o
  de medios, con cantidades que no coinciden y sin evaluación independiente encontrada:
  https://www.minutouno.com/politica/tres-febrero/las-habilitaciones-comerciales-seran-gratuitas-n5487729,
  https://eleconomista.com.ar/politica/valenzuela-baja-presion-tributaria-remueve-50-tasas-municipales-elimina-15000-tramites-n48346,
  https://www.infobae.com/opinion/2026/03/15/competencia-fiscal-entre-municipios-el-caso-de-tres-de-febrero/

## Valores ficticios

Nada de esto es un dato real. Los montos son "millones de pesos" de juego.

| Archivo en `src/data/` | Contenido |
|---|---|
| `config.json` | Caja, ingresos, gastos, inflación, castigos, préstamo, tasas y puntaje |
| `reclamos.json` | Reclamos, opciones, costos, efectos y plazos |
| `obras.json` | Obras, costos, cuotas y efectos |
| `candidatos.json` | Candidatos y concejales, intereses y ajustes de lealtad (todos inventados) |
| `elecciones.json` | Padrón, caudales, reglas de alianza y lealtades de la campaña |
| `diario.json` | Nombre del diario y titulares (medio inventado) |

Los marcadores de reclamos y obras caen en un punto **ficticio** dentro del barrio: el problema puede
ser real (ver `PROBLEMAS-2026.md`), el lugar exacto no.

Los números se ajustaron con partidas simuladas (`tests/equilibrio.test.ts`), no con datos
de la ciudad.

## Tasas libres y economía privada (R4b2)

Consultado el 2026-12-30. Montos y alícuotas: `RECAUDACION.md` (Presupuesto 2027 y Tarifaria 2027), dividido por 12.

| Tasa | Base por mes en el juego ($ M) | Alícuota real que se muestra |
|---|---|---|
| Publicidad y propaganda | 1,7 | – |
| Habilitaciones | 33,3 | – |
| Derechos de construcción | 106,6 | – |
| Derechos de oficina y licencias | 108 | – |
| Seguridad e higiene, régimen general | 368 | 0,6 a 0,75 % de los ingresos brutos |
| Servicios municipales | 1.400 | 1,2 a 2 % del valor municipal de referencia |
| Agua y cloacas | 1.078 | – (en módulos) |

- **Límite de las tasas por servicios:** costo más hasta 30 % (Ley 1597, art. 109). El costo real no se conoce.
- **Mayorías:** subir, mayoría absoluta de los presentes (art. 110); bajar con carácter general, 7 votos (art. 111).
- **Trámites:** no se encontró con fuente qué puede cambiar el intendente por decreto en las habilitaciones de
  Santa Rosa. Se trata como ordenanza de mayoría simple (art. 33). **Regla del juego.**

**Ficticio:** el tope del 150 % de cada tasa; qué parte de lo no cobrado se consume, se invierte o se guarda; la
actividad, la confianza y los índices de Economía; demoras y rampas; el costo y el efecto de simplificar trámites;
los puntos de aprobación que cuesta subir o suma bajar. Todo está en `src/data/config.json` y `src/data/tasas.json`.

## Organigrama y planta (R4c)

Consultado el 2026-12-30. Áreas, direcciones, gasto y cargos: `ORGANIGRAMA.md`.

- **Estatuto del personal:** la Ley provincial 643 se aplica al municipio por la **Ordenanza 53/1984**
  (https://concejosantarosa.gob.ar/normativas/ordenanza-53-1984), modificada por la Ordenanza 4315/2011
  (https://concejosantarosa.gob.ar/normativas/ordenanza-4315-2011), que no cambia los arts. 45 a 49.
- **Estabilidad y cierre de dependencias:** Ley 643, arts. 45 a 48.
- **Concesión de un servicio público:** con licitación y contralor (Ley 1597, arts. 90 y 94). La ley no fija una
  mayoría propia; el juego pide mitad más uno del cuerpo porque autoriza gasto (art. 33). **Interpretación.**
- **Cambiar las secretarías:** ordenanza (Ordenanza 7021/2024, art. 1), mayoría simple (Ley 1597, art. 33).

**Ficticio o estimado:** sueldos de los funcionarios; qué dirección tiene cada director, subdirector o asesor; quién
es de carrera o de un partido aliado; el personal de cada dirección (se reparte según su gasto); los temporarios, los
ahorros, retiros, indemnizaciones, costo de la concesión, personal que pasa a la empresa, conflicto y paros.

## Tu electorado (E2)
- **Base de ideas:** Acta de Mayo (Pacto de Mayo, firmado el 9/7/2024): equilibrio fiscal, menos gasto público y una
  reforma tributaria que baje la carga y simplifique. Fuente: Casa Rosada, versión en inglés,
  https://www.casarosada.gob.ar/international/latest-news/50573-the-may-pact-was-signed (consultada el 2027-01-02).
- Es un pacto nacional. Llevarlo a medidas municipales es una interpretación del juego, no un dato.
- **Ficticio:** el indicador, sus puntos, cuánto se mueve por mes y cuánto voto cuesta (`config.json`, `electorado`).
- **Equilibrio (simulación de 300 partidas por estrategia, no jugadas por una persona):** reelige liberal 82 %
  (antes de E2, 89 %), prudente 56 %, obras 53 %, gasto 0 %. Para eso "Desgaste de gobernar" pasó de 2 a 1.

## Asfalto por cuadra (E3)
- **Costo:** $26 millones por cuadra, del plan de obras 2027 (100 cuadras por $2.600 M, ver RECAUDACION.md). En el
  juego se ajusta por inflación.
- **Calles de tierra:** dato `surface` de OpenStreetMap (descargado el 2026-12-30). No es oficial. Las calles sin dato
  no se ofrecen.
- **Cuadras:** cálculo propio (`src/maqueta/cuadras.ts`): se corta en los cruces; los tramos de más de 150 m sin cruce se
  parten cada 100 m; los de menos de 40 m se unen al de al lado; solo entran las que caen en un barrio. Son 3.541 en 54
  barrios. No es un conteo oficial.
- **Ficticio** (`config.json`, `cuadras`): hasta 8 por mes, +1 de aprobación cada 8, reclamos de calles de tierra
  cerrados al 20 % del barrio y 35 cuadras contadas como una obra.
- **Sin voto del Concejo:** decisión del juego, como las obras barriales. No es una regla oficial.
- **Equilibrio (300 partidas simuladas):** liberal 82 % sin asfaltar y 78 % asfaltando. Gastar en asfalto todo lo que
  sobra rinde mucho menos que atender reclamos: la estrategia prudente pasa de 56 % a 10 % de reelecciones.

## Fallas y salidas tramposas (F1)
Todo lo de esta sección es **ficticio** y está en `src/data/`.

- **Drenaje:** el barrio no se inunda más; sin control de obra, 1 de cada 10 falla en el primer temporal y rehacerlo
  cuesta la mitad. Con control cuesta 10 % más y no falla. Limpiar los desagües protege 6 meses.
- **Calles de tierra:** una tarjeta por barrio en el mandato y como mucho una cada 4 meses. Se sacó la opción de
  asfaltar de la tarjeta ($432 M): se asfalta eligiendo cuadras. Seis tarjetas repetidas no salen nunca.
- **Reclamar a la Provincia sin ayudar:** −2 de aprobación por mes. Con las dos cosas, 6 meses sin perder aprobación.
- **Recorte y concesión:** el recorte de un área solo corre sobre las direcciones que el municipio sigue haciendo.

**Números ajustados para sostener el equilibrio:**
- La ayuda inmediata en los cinco reclamos ante la Provincia quedó en un 35 % de lo que costaba.
- La aprobación neutra de la elección (`reeleccion.aprobacionNeutra`) bajó de 65 a 50: con menos tarjetas y el castigo
  nuevo, la liberal reelegía 41 %.

**Jugadores simulados de las pruebas:** los prudentes ayudan y reclaman a la vez y renuevan la ayuda; el derrochón
además asfalta todas las cuadras que puede. No se bajó ningún umbral. La prueba de "no repite el mismo problema" ahora
descuenta las tarjetas de tierra repetidas.

**Equilibrio (simulación, no jugado por una persona), reelecciones:**

| Estrategia | Antes de F1 | Con F1 |
|---|---|---|
| Liberal (300 partidas) | 82 % | 77 % |
| Prudente (200) | 55 % | 65 % |
| Obras barriales (1.000) | 52 % | 57 % |
| Mixta (1.000) | 18 % | 23 % |
| Gasto y deuda (300) | 0 % | 0 % |

## F2. Que se entienda (2/1/2027)
- **Gasto por área, por año y por mes:** sale de `ORGANIGRAMA.md` (Presupuesto 2027, Ordenanza 7283/2026). Lo que no es sueldos
  es el mismo monto de `src/data/areas.json`. La Tesorería va dentro de Hacienda.
- **Qué hace cada área y cada dirección** (`src/data/funciones.json`): **resumen del juego**, escrito a partir del nombre y el gasto.
  El articulado de la Ordenanza 7021/2024 no se pudo leer
  (https://concejosantarosa.gob.ar/normativas/ordenanza-7021-2024 no trae el texto).
- **Por qué es de la Provincia:** campos `porque` y `fuente` de cada reclamo ajeno en `src/data/reclamos.json`, tomados de
  `PROBLEMAS-2026.md`. Donde el motivo no está documentado, la pantalla lo dice. Que la policía es provincial es conocimiento general, no
  sale de esas notas.
- **Reglas:** F2 no cambia ninguna; los porcentajes de reelección de las estrategias de R5b quedan como en F1.

## F3. Tasas en su valor real

- **Valores que se muestran:** Tarifaria 2027 (Ordenanza 7284/2026), según la tabla A de `RECAUDACION.md`, consultada el 30/12/2026.
- **Recaudación base de supermercados, espacio público y estacionamiento:** Presupuesto 2027 (Ordenanza 7283/2026) dividido
  por 12. Estacionamiento está en el rubro "Tasas"; supermercados y espacio público, en "Otros ingresos propios".
- **Módulo:** $210 desde el 1/4/2026 (Res. 203/2026). Para 2027, y para agua, habilitaciones y estacionamiento, no se encontró.
- **Topes:** servicios y agua, 1,5 veces (del juego; la ley limita las tasas por servicios, Ley 1597, art. 109).
  Seguridad e higiene y combustibles, 10 %. El resto, 3 veces.
- **Ficticio:** la recaudación de combustibles ($20 M por mes, restados de seguridad e higiene), la curva de cobro pasado el
  doble del valor actual y el reclamo de las estaciones (pedido de 1,2 %, plazos y efectos).
