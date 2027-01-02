# Simulador de intendencia de Santa Rosa (La Pampa)

## Qué es
Juego web de gestión municipal. El jugador es intendente de Santa Rosa durante un mandato de 4 años
(48 turnos, uno por mes) y tiene que terminar con las cuentas en orden, buena aprobación y ganar la reelección.

## Eje del juego
Gestionar con ideas liberales lleva a gobernar mejor y a ganar el municipio: equilibrio fiscal,
menos carga de tasas, desregulación, competencia en los servicios y transparencia.
Cada medida tiene costos y plazos, pero bien sostenida rinde más que gastar y endeudarse.
Es un proyecto propio: no copiar código, textos, diseño ni nombre de otros simuladores.
Nombre provisorio: "Intendencia Santa Rosa".

## Reglas de trabajo
- Hablame en español argentino, directo.
- Las fases pendientes y su orden están en PLAN.md.
- Antes de programar una fase, mostrame el plan y esperá mi OK.
- Excepción aprobada: D1 a D4 (DISENO.md) van seguidas, sin esperar el OK.
- Trabajá de a una fase. Al terminar: corré las pruebas, decime cómo probarla y hacé commit.
- No inventes datos reales (población, barrios, presupuesto, coparticipación).
  Buscalos en fuentes oficiales y anotá fuente y fecha en DATOS.md.
  Si no hay dato, usá un valor de juego y marcalo como ficticio.
- Partidos reales: PJ, UCR, PRO, LLA y Comunidad Organizada (solo nombres, sin logos ni colores).
- Concejales y candidatos: nombres inventados. Doce aluden a concejales actuales con el nombre
  deformado; su conducta en el juego es inventada y se aclara en pantalla. Medios ficticios.
  No inventar dichos ni hechos de personas reales.
- Las reglas del Concejo (quórum, mayorías, empates, asistencia) son solo las oficiales: Ley 1597
  y reglamento interno. No inventar ninguna.
- Las fuentes de estudio (apuntes, libros, línea de comunicación) están fuera del repo.
  Nunca copiarlas ni subirlas: al juego entran solo ideas, escritas con palabras propias.
- Lo legal sale de la Constitución de La Pampa y la ley de municipios. Citar artículo en DATOS.md.
  Si los apuntes y la ley no coinciden, avisame antes de programar.
- Nunca subas claves ni contraseñas al repositorio.

## Tecnología
- Vite + TypeScript, sin framework pesado.
- Mapa: 3D con MapLibre (edificios de Overture Maps y calles de OpenStreetMap, en `public/maqueta/`,
  bajados con `npm run mapa:3d`). Si no puede abrir (sin WebGL, error o sin datos), se usa el mapa
  simple con Leaflet dibujado con el GeoJSON de `public/geo/`. Sin imágenes de fondo de terceros.
  Mostrar atribución "© colaboradores de OpenStreetMap" y Overture Maps.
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

Concejo: 12 concejales ficticios de PJ, UCR, PRO, LLA y Comunidad Organizada, cada uno con intereses
y lealtad. El jugador es siempre de LLA: antes de gobernar arma
alianza y lista, y compite en 2027 contra el PJ. El Concejo sale de esa elección (R2b en PLAN.md).
Subir tasas, tomar préstamos y hacer obras grandes requiere mayoría.
Se puede negociar (ceder una obra barrial a cambio del voto). Sin coimas como mecánica.

Fin: se pierde si la caja queda negativa 2 meses seguidos o la aprobación baja de 20.
Al mes 48 hay puntaje: aprobación, caja, obras terminadas y reclamos resueltos.

Reclamos iniciales: baches, calles de tierra, luminarias, agua, cloacas,
anegamientos tras lluvias, basura y microbasurales, transporte, arbolado, plazas.

## Diseño
Arriba, los indicadores. En compu el mapa es el fondo, el menú va a la izquierda y la decisión en un panel
sobre el mapa. En celular el mapa es una pantalla más, el menú va al pie (Mapa, Reclamos, Obras, Concejo y
Gestión) y cada decisión tiene su pantalla, con el botón principal fijo abajo. Medidas y colores en DISENO.md.
Tiene que andar en 360 px de ancho y en compu.
Botones grandes, texto legible, contraste alto. Identidad neutra, sin colores ni
logos partidarios. El aviso "Juego de ficción. No representa a ningún gobierno ni partido." va una vez al empezar la campaña
y en "Acerca del juego", junto con qué es real, qué es ficticio y que los nombres de concejales son inventados.

## Fases
1 a 5 hechas (base, mapa, motor, reclamos y obras, Concejo y diario). Mandato de 48 meses hecho.
Lo que sigue está en PLAN.md. La fase 6 (nube y ranking) es opcional y queda para el final.

## Cuándo una fase está terminada
Compila sin errores, pasan las pruebas, se probó en ancho de celular y está publicada.
