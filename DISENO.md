# Diseño nuevo de la pantalla (etapas D1 a D4)

Plan aprobado por Thiago el 30/12/2026. Hacé las cuatro etapas seguidas, sin esperar el OK entre una y otra:
él no está mirando. Si hay una duda de diseño, elegí lo que más se parezca a la referencia y anotala en el cierre.
Al terminar D4, parar: no empezar R4c, M3 ni M4.

## Antes de empezar
- `git status` y `git pull --ff-only`. Si hay cambios locales ajenos a este plan o el pull falla, no los pises: pará y avisá.
- Leer PLAN.md, CLAUDE.md, `src/ui/` completo y la referencia en `diseno/`.

## Referencia
- `diseno/*.png`: cómo se tiene que ver. `diseno/compu.html` y `diseno/celular.html`: medidas, colores e íconos exactos.
- Esos HTML son una maqueta: usan `{{ }}` y no abren solos. Copiar el aspecto, no el código ni los datos.
- Los montos, votos y bancas de la maqueta son de ejemplo. En el juego salen siempre de `src/core`.
- Las opciones sueltas "Reclamos" y "Barrios" sobre el mapa no van. No agregar botones de lugares.

## Qué no cambia
- Reglas, montos, textos legales, `src/core` y `src/data`. Es una etapa de pantallas.
- El guardado: una partida vieja se abre igual.
- La interfaz `Mapa`, el mapa simple de respaldo, la leyenda de calles y la atribución a OpenStreetMap y Overture Maps.
- Ninguna acción ni aviso actual se pierde. Antes de D1, hacer la lista de todo lo que hoy muestra
  `partida.ts`, `concejo.ts`, `campania.ts`, `diario.ts` y `final.ts`, y revisarla al cerrar D4.

## Aspecto
| Uso | Color |
|---|---|
| Barras y botón principal | `#12383f` |
| Texto | `#14262a`; secundario `#46595c` |
| Panel | `#fff`; tarjetas `#edf4f3`; bordes `#9db3b3` |
| Cerrar mes, foco y elegido | `#f4b92e` |
| Calles y asfalto | `#96490f` |
| Agua, cloacas y temporales | `#1b667c` |
| Verde, vías, laguna y plazas | `#40741f` |
| Suma aprobación | `#2f6b1c`; empeora `#a8400c` |

- Los demás temas (basura, transporte, luz y otros) llevan un color propio, distinto y con contraste de 4,5 a 1 con blanco.
  El color va por el `tipo` del reclamo, en un solo lugar del código. Nunca es la única señal: siempre hay ícono o texto.
- Sin violeta ni colores de partidos. Las bancas se pintan por voto, no por partido.
- Grave y protesta se tienen que distinguir de un reclamo nuevo en el mapa y en el panel, también sin color.
- Letra: Barlow, y Barlow Condensed para los números grandes, con los paquetes `@fontsource` (licencia OFL), servidas
  desde el sitio. Si no se pueden instalar, `system-ui`.
- Íconos de línea en SVG propios para el menú y los temas, en lugar de emojis.
- Texto de 14 px o más (12 px en el menú del celular). Botones de 44 px o más. Foco visible.

## D1. Pantalla nueva
**Compu (1000 px de ancho o más).** La página no se desplaza: ocupa justo la ventana (`100dvh`).
- Fondo: mapa entre las barras. El panel se abre, se cierra y cambia de ancho por delante: el mapa no se mueve.
  Lo que tapa el panel se tiene en cuenta solo al encuadrar: al abrir el juego, al empezar el mes o al ir a un lugar.
- Arriba, 72 px: nombre, fecha y mes; caja y saldo del mes; aprobación con la marca del límite de derrota; bancas de la alianza.
- Izquierda, 92 px: Reclamos (con cantidad), Obras, Concejo, Presupuesto, Municipio y Diario.
  Municipio dice que llega con el organigrama. Diario muestra el último, si hay; no cambiar el guardado para archivar los viejos.
- Panel junto al menú: 432 px en Reclamos, Obras y Diario; 860 px en Concejo y Presupuesto, sin tapar más del 65% del ancho.
  Si el contenido no entra, se desplaza el panel, nunca la página. Tocar la sección abierta cierra el panel y deja todo el mapa.
- Abajo, 76 px: línea de 48 meses con el mes actual, temporales, votación del presupuesto, fin de las obras en marcha y elección.
  A la derecha, "Cerrar [mes]" con los reclamos sin decidir.
- El aviso "Juego de ficción. No representa a ningún gobierno ni partido." va al empezar la campaña y en "Acerca del juego"
  (menú de tres puntos; en celular, dentro de Gestión). No hay pie fijo.
- "Abandonar partida" va en un menú chico arriba a la derecha, con la confirmación actual.
- El selector de barrio o zona se conserva, para teclado y lector de pantalla, en Obras y donde haga falta elegir lugar.

**Celular (menos de 1000 px, parado y acostado).** Reemplaza el diseño de hoja desde abajo.
- Arriba, caja (abre Presupuesto y tasas), aprobación, electorado y fecha. Menú al pie, o al costado si está acostado: Mapa, Reclamos, Obras, Concejo y Gestión.
- El mapa es una pantalla más. Las otras ocupan todo el alto, con "‹ volver" y el botón "atrás" del teléfono.
- Nada de subir y bajar para decidir: lista, tocar, pantalla propia, y el botón principal fijo abajo. Primero se elige y después se confirma.
- Reclamos: lista por urgencia; cada uno en su pantalla, con "Decir que no…" y "Más datos".
- Obras: En un barrio (se elige sobre el mapa; "Ver lista" para hacerlo sin tocarlo), En la ciudad y En marcha. El asfalto se elige cuadra por cuadra sobre el mapa.
- Concejo: Plata, Servicios y trámites, y Obras grandes; cada ordenanza en su pantalla, y los concejales en otra.
- Gestión: Presupuesto y tasas, Municipio, Diario, Calendario, Acerca del juego y Abandonar partida.

## D2. Reclamos y Obras
- Arriba del panel, una ficha por reclamo; abajo, uno solo a la vez. Tocar un marcador abre el suyo y al revés.
  Si hay más de tres, las fichas pasan a otra fila; no se cortan.
- Se mantiene todo: a quién le toca, origen y año, gravedad, si volvió y por qué, y lo que falta del arreglo.
- Cada opción muestra por separado costo, aprobación y plazo. Las que no se pueden pagar se ven y dicen por qué.
- "Decir que no": Rechazar, Patear y Derivar a la vista, con su consecuencia, más qué pasa si no se hace nada.
- Al decidir, pasa al siguiente sin decidir. Si no quedan, lo dice y resalta "Cerrar [mes]".
- Obras: filas con cuotas, aprobación y dónde va. Al elegir una de barrio, se toca el barrio en el mapa y se confirma.
  Primero las que están en marcha, con su avance. Los canales y bombas al día siguen con su botón.

## D3. Concejo y Presupuesto
- Concejo: ordenanzas a la izquierda; a la derecha, votos a favor, cuántos faltan, la regla con su artículo, las 12 bancas y los bloques.
  "Ver concejales" abre el detalle de cada uno: interés, lealtad, voto, riesgo de irse y promesas.
  Quórum, compeler la asistencia y promesas tienen que seguir andando.
- Presupuesto: barras de lo que entra y lo que sale, tabla de áreas con − y +, tasas, mover plata y módulo tributario.
  El saldo con los cambios queda siempre a la vista. Áreas y Tasas pueden ir en dos pestañas del mismo panel.
- Aclarar, como hoy, que son montos presupuestados de 2027 y qué es ficticio.

## D4. Campaña, diario, final y celular
- Campaña 2027: usa el panel ancho sobre el mapa. Pasos a la vista (alianza, lista, elección) y la estimación siempre visible.
- Lo que heredás, diario y pantalla final: mismo aspecto, sin perder datos.
- Revisión completa del celular y del mapa simple.
- Borrar estilos y código sin uso.

## Pruebas, en cada etapa
- `npm test` y `npm run build` sin errores. No cambiar ni borrar una prueba de reglas para que pase.
- Sumar pruebas de la lógica nueva sin DOM: color por tema, línea de 48 meses y siguiente reclamo sin decidir.
- Con navegador, si hay uno disponible: 360 × 640, 390 × 844, 844 × 390, 1366 × 650 y 1920 × 865. Sin desplazamiento de página
  en compu, nada cortado ni encimado y atribución visible. Si no hay navegador, decirlo en el cierre; no darlo por probado.
- Partida de punta a punta: campaña, decidir, votar, cambiar un área, cerrar meses, recargar y seguir.
- Forzar la falla del 3D y confirmar que entra el mapa simple.
- Uso con teclado: menú, opciones, cerrar panel con Escape y foco que no se pierde al redibujar.

## Cierre
- Un commit por etapa y su casilla marcada en PLAN.md. Push a `main` solo si pasan las pruebas y la compilación.
  Si una etapa falla y no se resuelve, no publicarla ni seguir: explicar qué pasó.
- En el primer commit incluir DISENO.md, `diseno/`, PLAN.md y CLAUDE.md. Dejar afuera M2B.md.
- Al final: confirmar que GitHub Pages publicó, decir cómo probarlo en compu y celular, qué se decidió por cuenta propia y qué no se pudo probar.
