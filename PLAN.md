# Plan de fases

Una fase por vez, en este orden. En cada una: mostrar el plan, esperar el OK, programar,
correr `npm test` y `npm run build`, hacer commit y explicar cómo probarla.
Al terminar, marcar la casilla.

- [x] Mandato de 48 meses
- [x] R1. Reglas legales
- [x] R2. Partidos reales y elecciones
- [x] R2b. Elección 2027: alianza, lista y Concejo
- [x] R3. Problemas reales de Santa Rosa
- [x] R3c. Parque Lineal, vías y laguna
- [x] R4a. Decir que no: rechazar, patear y derivar
- [x] R5a. Economía real
- [x] R4b. Presupuesto por área y tasas
- [x] D1. Pantalla nueva: barras, menú, panel y mapa de fondo
- [x] D2. Reclamos y Obras
- [x] D3. Concejo y Presupuesto
- [x] D4. Campaña, diario, final y celular
- [x] R4b2. Tasas libres y economía privada (después de D4)
- [x] R4c. Organigrama y planta
- [x] R4d. Reelección
- [x] R5b. Equilibrio final
- [x] E1. Nombre del barrio en el mapa
- [x] E2. Tu electorado y la reelección
- [x] E3. Asfaltar cuadra por cuadra (reemplaza a M4)
- [x] F1. Fallas y salidas tramposas
- [ ] F2. Que se entienda
- [ ] F3. Tasas en su valor real
- [ ] F4. Áreas: cualquier número y consecuencias claras
- [ ] F5. Obras: cada barrio distinto
- [ ] F6. Concejales que piden algo concreto
- [ ] M3. Detalle del mapa 3D (ver la sección M)

## R1. Reglas legales
- Leer la Constitución de La Pampa, la ley de municipios y los apuntes de derecho público.
- Presupuesto y tarifaria anuales, con aprobación del Concejo.
- Cantidad de concejales según la ley (un plan anterior anotó 12: confirmarlo; hoy hay 11).
- Mayorías y empates según la ley. Separar qué decide el intendente y qué el Concejo.
- Anotar en DATOS.md cada regla con su artículo y fecha de consulta.

## R2. Partidos reales y elecciones
- Reemplazar los tres bloques ficticios por PJ, UCR, PRO, LLA y Comunidad Organizada.
- Repartir las bancas con los resultados de Santa Rosa del Atlas Electoral
  (`~/Atlas-electoral-lapampa`) y el sistema de reparto que fije la ley.
- Si un partido compitió dentro de una alianza o falta un dato, avisar y proponer cómo tratarlo.
- Concejales ficticios, marcados como tales.

## R2b. Elección 2027: alianza, lista y Concejo
Reemplaza el arranque de R2: el juego empieza en 2027, armando la lista y simulando la elección.
No se usan resultados de elecciones anteriores ni el Concejo actual, y ya no se elige partido.
El jugador es siempre el candidato a intendente de LLA y el rival es siempre el PJ.

**Pantallas, antes del mes 1**
1. Alianza: LLA está siempre. Se suman o no UCR, PRO y Comunidad Organizada (CO).
   Opción inicial: LLA + UCR + CO, el frente firmado el 27/11/2026. El PRO no firmó: hay que
   convencerlo. El aliado que queda afuera compite con lista propia.
2. Lista: 12 lugares; en cada uno se elige el partido. El 1 es el candidato a viceintendente.
3. Estimación: porcentaje propio, del PJ y del resto, con margen de error, y cuántos entrarían.
   Se actualiza al cambiar la alianza o la lista. El jugador no escribe el porcentaje.
4. Elección: resultado sorteado dentro del margen, con semilla. Muestra bancas, viceintendente,
   concejales que entraron por partido y los que quedaron afuera.
5. Si gana, asume y empieza el mes 1 (enero de 2028). Si pierde, puede rearmar la lista.

**Reglas legales** (Ley 1597; Ley 1593 para el reparto)
- Intendente: gana el más votado, sin balotaje (art. 9).
- Bancas: D'Hondt con el piso del 3% del padrón, usando `repartirBancas`. Entran por orden de lista.
- Viceintendente: el primer concejal de la lista ganadora (art. 12). Ocupa una de las 12 bancas y vota (art. 21).
- El Concejo elige a su presidente; si empatan, gana el de la lista más votada (art. 28).
  Puede ser el viceintendente u otro concejal.

**Relación entre partidos** (regla de juego, de mayor a menor cercanía)
- Con LLA: CO, después PRO, después UCR.
- UCR y PRO: cercanos, ya compartieron alianza. CO con UCR y CO con PRO: poca afinidad;
  si van juntos, la alianza suma algo menos que la suma de sus votos.
- CO: siempre opositora al PJ. Corregir `concejales.json`, donde hoy figuran como cercanos.
- PRO: va a donde le conviene. Su lealtad sigue a la aprobación más que la de los demás.
- Lugar en la lista: un aliado sin lugares con chance de entrar aporta menos votos y arranca
  con menos lealtad. Dar el vice sube la lealtad de ese partido.
- PJ: oposición, sin importar con quién vaya. Se puede negociar voto a voto, pero cuesta más.

**Estimación de votos** (toda ficticia y marcada como tal)
- Cada partido tiene un caudal inventado para 2027, en `src/data/`. No sale de ninguna elección pasada.
- Porcentaje propio = LLA + lo que aporta cada aliado, según afinidad y lugares en la lista.
- La alianza amplia bien armada debe rondar el 45%.
- Participación ficticia, para poder aplicar el piso del 3% del padrón.
- Quitar del juego los votos de 2023 (`elecciones.json`). Los resultados viejos pueden quedar solo
  en las pruebas que verifican la cuenta de D'Hondt. Actualizar DATOS.md.

**Pruebas**
- Con dos listas sobre el piso: 45 a 38 da 7-5 y 45 a 41 da 6-6.
- Sin aliados se gana menos seguido que con la alianza amplia. Ninguna lista garantiza ganar.
- El vice siempre es el número 1 y las 12 bancas siempre están ocupadas.
- El Concejo pasa a ser parte del estado de cada partida (hoy es una constante): revisar guardado,
  votaciones y pantallas. Una partida guardada vieja no debe romper el juego.
- Volver a correr el equilibrio con Concejos 7-5 y 6-6.

**Antecedentes para DATOS.md** (verificar y citar, sin denuncias ni vida privada)
- 2007: Tierno gana la intendencia por el PJ. Marzo de 2008: la Legislatura interviene el municipio.
  Agosto de 2008: vuelve a competir por el PJ y pierde con Torroba (UCR).
  Después lidera Comunidad Organizada, por fuera del PJ.
- 27/11/2026: acta del frente LLA, UCR, CO, MID y MoFePa. Revisar si el PRO ya se sumó.
- En el juego, los candidatos y concejales siguen siendo ficticios.

### Ajustes a R2b (hechos)
- El PRO entra con la vicepresidencia, o con 2 de los primeros 6 lugares.
- Quórum, asistencia y empate según la Ley 1597 y el reglamento interno. Ninguna regla del Concejo inventada.
- Doce candidatos con nombre parecido al de los concejales actuales.
- Cada aliado aporta según tenga o no un lugar arriba; el partido del vice, algo más. Los aliados se
  desgastan y se pueden ir a la oposición; retenerlos cuesta obras.

## R3. Problemas reales de Santa Rosa
Fuente: PROBLEMAS-2026.md. El 30/12/2026 se amplió con una búsqueda barrio por barrio, a pedido.

**R3a (hecha):** un reclamo por cada problema y barrio publicado, sin reclamos genéricos; responsable
a la vista, gestión ante la Provincia que puede fallar y "Lo que heredás".

**R3b (hecha):** temporales de octubre a abril, mantenimiento de canales y bombas, obras de canales y
del relleno sanitario, fondos de la Provincia y asfalto por etapas.

**Plan a mostrar antes de programar**
- Tabla con los 15 prioritarios: qué reclamo u obra se amplía o se crea, barrio, a quién le
  corresponde, opciones, costo, plazo y efecto. Los demás temas quedan como reserva.
- Archivos que cambian, qué pasa con las partidas guardadas y si conviene dividir la fase en partes.

**Reglas**
- Ampliar primero lo que ya existe en `reclamos.json` y `obras.json` (anegamiento, desague, cloacas,
  cloacal, agua, tierra, pavimento, transporte) antes de crear tipos nuevos.
- Los hechos son de 2026 y el juego empieza en enero de 2028: presentarlos como problemas
  heredados, sin afirmar que en 2028 siguen igual.
- Mostrar a quién le corresponde cada problema: municipio, Provincia o cooperativa.
  Si no es municipal, el jugador gestiona o mitiga, pero no lo resuelve solo.
- Mantener canales y bombas reduce el daño de los temporales.
- Lo que figura como reclamo u opinión no se presenta como hecho comprobado.
  Lo que figura "sin confirmar" no se usa como dato real.
- Loteo sobre el acuífero: queda afuera hasta verificar la mayoría en el Código Urbano Ambiental.
- Tasas, boleto y presupuesto: acá solo como conflicto. Los montos reales van en R5.
- Sin nombres de particulares, funcionarios ni direcciones de casas. Textos con palabras propias.
- Costos, plazos y efectos del juego: ficticios, marcados como tales.

**Mapa**
- Usar los nombres de `public/geo/barrios.geojson`. Villa Parque figura como "Villaparque" y
  Las Camelias como "Villa Las Camelias".
- Fonavi 25, Fonavi 34, Micaela García y El Amanecer no figuran con ese nombre: no asignarlos a otro
  barrio; proponer en el plan cómo tratarlos.
- El punto exacto dentro del barrio es siempre ficticio.

**Pruebas**
- Cada barrio citado existe en el mapa o tiene un tratamiento explícito.
- Cada problema tiene responsable y referencia a PROBLEMAS-2026.md.
- Un problema ajeno al municipio no se resuelve solo con plata municipal.
- El mantenimiento reduce el daño de los temporales.
- Una partida guardada vieja no rompe el juego y la prueba de equilibrio sigue pasando.

**Al terminar**
- En DATOS.md, corregir la frase que dice que los marcadores no señalan ningún problema real:
  el punto es ficticio, pero el problema puede ser real.
- Incluir PROBLEMAS-2026.md, PLAN.md y DATOS.md en el commit.

## R3c. Parque Lineal, vías y laguna
Va después de R3b. Fuente: temas 49 a 51 de PROBLEMAS-2026.md.

- El mapa ya tiene las zonas en `public/geo/zonas.geojson` y se pueden tocar. Falta que tengan
  reclamos y obras. Las zonas no son barrios: no sumarlas a `estado.barrios`.
- Los lugares de un reclamo pueden ser una zona, con su marcador dentro del contorno o sobre las vías.
- Parque Lineal: mantenimiento heredado y, como obra, el corredor verde hasta el ex Molino Werner.
- Vías: el uso del suelo no depende solo del municipio. El jugador gestiona; puede fallar.
- Laguna: obras del parque. El bombeo ya está en los temas 1 y 2: ampliarlos, sin duplicar.
- Opciones liberales a proponer en el plan: concesionar gastronomía y servicios, con canon y control.
- Valen las reglas de R3: heredados de 2026, responsable a la vista, valores ficticios y sin nombres.

**Pruebas**
- Cada zona citada existe en `zonas.geojson` y su marcador cae en ella.
- Una partida guardada vieja no rompe el juego y el equilibrio sigue pasando.

## M. Mapa 3D
Ciudad en 3D con contornos reales y dibujo propio (MapLibre). No copiar el aspecto de otros simuladores.

- **M1. Prueba (hecha):** `maqueta.html`, separada del juego. Cubría solo la zona céntrica.
- **M2a. Toda la ciudad en la página de prueba (hecha):** todos los barrios, nombres sobre las calles,
  tierra y pavimento según OpenStreetMap, y casas cargadas por sectores. 64.004 edificios, 4,1 MB,
  ningún barrio cortado. "200 Lotes IPAV" y "280 Viviendas Casa Propia" no tienen casas en Overture.
- **M2b. Pasarlo al juego (hecha):** el 3D es el mapa del juego, con la misma interfaz `Mapa`. El mapa
  simple queda para equipos sin WebGL y se sacó la vista con imágenes de OpenStreetMap.
- **M3. Detalle:** techos, calles de tierra y obras que se ven al terminarlas.
- **M4. Obras por cuadra:** pasó a ser E3.

No empezar M3 sin el OK.

## D. Diseño nuevo de la pantalla
Reglas, medidas y pruebas en DISENO.md. Aprobado por Thiago el 30/12/2026.
D1 a D4 se hacen seguidas, sin esperar el OK entre una y otra, con un commit por etapa. Al terminar D4, parar.
R4c se hace después y usa el panel ancho, en el lugar "Municipio" del menú.

## R4. Eje liberal y reelección
Se hace en partes, en este orden: R4a, R5a, R4b, R4b2, R4c, R4d y R5b. Una por vez.
R5a va antes que R4b porque los recortes necesitan la plata a escala real.

**Reglas para todas las partes**
- Revisar la línea de comunicación y los libros de liberalismo (Milei, Ravier, Valenzuela y los demás).
- Investigar la gestión de Tres de Febrero con fuentes y anotarlas en DATOS.md.
- Proponer primero una tabla: problema, opción liberal, opción estatista, costo y efecto en el tiempo.
- Mecánicas: bajar tasas, equilibrio fiscal, simplificar trámites y habilitaciones,
  licitar o concesionar servicios, achicar estructura, publicar las cuentas.
- Tasas: usar solo RECAUDACION.md para elegir cuáles bajar, eliminar o simplificar. No volver a buscarlas.
- Fuentes: RECAUDACION.md para la plata y ORGANIGRAMA.md para áreas, cargos y qué permite la ley.
- Los efectos en aprobación, conflicto y calidad de los servicios son ficticios y se marcan como tales.
- Una partida guardada vieja no debe romper el juego.

## R4a. Decir que no
Hoy un reclamo solo se paga o se deja empeorar. Cada uno suma estas salidas, además de sus opciones:

- **Rechazar:** se cierra sin gastar y baja la aprobación, más cuanto más grave es. No cuenta como resuelto.
- **Patear:** se elige una vez por reclamo. Deja de molestar unos meses y vuelve más grave y más caro.
- **Derivar:** solo si el responsable no es el municipio. No cuesta plata, puede fallar y cuesta algo de aprobación.
- Si ya existe una opción que hace lo mismo (por ejemplo, dar un cronograma), no duplicarla.
- Antes de confirmar, mostrar qué pasa con cada salida. Que se note la diferencia entre rechazar y no hacer nada.
- Lo rechazado aparece en el diario y en el resumen del mes.
- El jugador también puede dejar sin tratar una ordenanza u obra: ninguna es obligatoria.

**Pruebas**
- Todo reclamo se puede rechazar aunque no haya plata en la caja.
- No se puede patear dos veces el mismo reclamo ni derivar uno municipal.
- Rechazar todo pierde la partida; rechazar algunos pedidos menores puede convenir.

## R5a. Economía real
Única fuente de montos: RECAUDACION.md. No volver a buscar el presupuesto.

- Escala: Presupuesto 2027 aprobado, en millones de pesos de 2027. La tabla "Escala mensual 2027" da el punto de partida.
- El juego empieza en enero de 2028: aclarar en pantalla que son valores de 2027. No inventar un presupuesto 2028.
- Llevar ingresos, sueldos, coparticipación, tasas, obras y costos a esa escala.
- Separar en la caja los ingresos propios, los provinciales y el superávit anterior, que no se repite todos los años.
- Son montos presupuestados, no recaudados: decirlo en pantalla.
- Deuda inicial casi nula, como en el Presupuesto 2027.
- Lo que no tenga dato real sigue ficticio y se anota en DATOS.md.
- Los préstamos, castigos y costos de reclamos se ajustan a la nueva escala. Una partida guardada vieja no debe romper el juego.
- Prueba: los ingresos y gastos iniciales suman lo mismo que RECAUDACION.md dividido 12, con redondeo.
- Revisar que las partidas simuladas sigan siendo jugables antes de pasar a R4b.

## R4b. Presupuesto por área y tasas
- Pantalla de Presupuesto: ingresos por origen y gasto por área, con el total y el resultado del mes a la vista.
- Se puede subir o bajar cada área y cada tasa candidata. Antes de confirmar se ve cómo queda la caja.
- Mover plata entre áreas sin cambiar el total: decide el intendente (Presupuesto 2027, art. 6).
  Cambiar el total: presupuesto anual con el Concejo, salvo la ampliación que permite el art. 14.
- Recortar tiene consecuencia en lo que esa área hace: Obras, más reclamos de calles y agua; EMSU, más de
  residuos y colectivos; Desarrollo Social, más conflicto social; Rentas, menos cobro.
- Sumar plata sin gestión no arregla todo: el efecto tiene un tope.
- El gasto de personal no baja desde acá: se maneja en R4c.
- Tesorería concentra personal que quizá sea de toda la comuna: mostrarla aparte y no dejar recortarla.

**Pruebas**
- La suma de las áreas da el total y mover plata entre ellas no cambia la caja.
- Recortar un área aumenta sus reclamos con el tiempo.

**Tasas: qué mostrar en el plan antes de programar**
- Tabla con cada tasa candidata: qué se hace (bajar, eliminar o simplificar), a quién beneficia,
  cuánta plata se deja de recaudar por año y por mes, porcentaje del presupuesto y cómo se compensa.
- Candidatas para eliminar o simplificar: publicidad, habilitaciones, derechos de construcción y de oficina.
- Candidatas para bajar: seguridad e higiene, servicios municipales, agua y cloacas.
- No tocar como si fueran municipales: Ingresos Brutos, Inmobiliario y Vehículos. Son provinciales.

**Tasas: reglas**
- La plata que se deja de recaudar sale de RECAUDACION.md, no se inventa.
- Bajar o eximir con carácter general necesita 7 votos, la mayoría de los miembros (Ley 1597, art. 111).
  Hoy el presupuesto sin suba sale por mayoría simple: agregar la baja como caso aparte.
- El intendente puede no actualizar el MTM sin pasar por el Concejo (Ordenanza 6985/2023, art. 63 bis).
- Bajar tasas reduce de a poco la coparticipación, porque el índice pondera los recursos propios y
  promedia tres años (Ley 1065, art. 4). El tamaño de ese efecto es ficticio y se marca como tal.
- El efecto en comercios, empleo, cumplimiento y aprobación es ficticio y se marca como tal.
- Los reclamos de estaciones de servicio y de la distribuidora de gas son denuncias, no hechos comprobados.
- Lo que figura "no confirmado" o "no encontrado" en RECAUDACION.md no se usa como dato real.

**Tasas: pruebas**
- La baja no se aprueba con 6 votos y sí con 7.
- Bajar tasas sin compensar empeora la caja; con ahorro o más actividad puede cerrar.

## R4b2. Tasas libres y economía privada
Plan aprobado por Thiago el 30/12/2026: programarla sin volver a pedir el OK. Frenar solo si hay que cambiar
una regla de acá o aflojar una prueba. Va después de D4 (usa la pantalla nueva) y antes de R4c.
Reemplaza de R4b los pasos fijos de 10 %, el botón "Eliminar" y la suba única del 4 %.

**Elegir el número**
- Cada tasa candidata se lleva al valor que quiera el jugador, con barra y con número escrito. El mínimo es 0.
- Seguridad e higiene y servicios municipales: mostrar la alícuota real vigente y la elegida. Tienen escalas
  (0,6 a 0,75 % y 1,2 a 2 %, RECAUDACION.md): todas cambian en la misma proporción.
- Las que se cobran en módulos se eligen como porcentaje del valor actual (100 % = como hoy).
- También se pueden subir de a una, con un tope ficticio. Las tasas por servicios tienen además límite
  legal (Ley 1597, art. 109). No se conoce el costo real: decirlo en pantalla y no inventarlo.
- Mayorías: como están. Bajar pide 7 votos. Subir, la mayoría que ya usa el juego. Si el proyecto baja unas
  y sube otras, vale la más exigente.
- Rige desde enero. Al mover la barra se ve cuánto cambia por mes y cómo queda la caja, antes de votar.
- La recaudación base de cada tasa sale de RECAUDACION.md dividida 12. Impuestos provinciales: no se tocan.

**Explicar el beneficio**
- Reemplazar "Beneficia a: comercios" por quién paga, por qué hecho y qué deja de pagar. Ejemplo:
  "El comercio deja de pagar todos los meses por su cartel."
- Mostrar el tamaño real: publicidad recauda $1,7 M por mes, así que eliminarla casi no mueve la economía.

**La plata circula**
- Lo que se deja de cobrar es ahorro de quien pagaba: comercios, constructores o vecinos.
- Una parte se consume, otra se invierte y otra se guarda. La proporción cambia según quién ahorra.
- Con demora, el consumo y la inversión suben la actividad: más locales, obras y empleo privado.
- La actividad sube solo lo que depende de ella: seguridad e higiene, habilitaciones y construcción, según
  la alícuota vigente. Una tasa en 0 no recauda aunque haya más actividad.
- Reemplaza la recuperación fija del 30 % a los 12 meses: no sumar las dos. La baja de coparticipación queda.
- Confianza: baja con caja en rojo, deuda o cambios seguidos de tasas, y frena la inversión. Subir tasas
  hace el camino inverso: menos ahorro privado, inversión y actividad.
- El gasto recortado también se deja de gastar en la ciudad. Recortar gasto que no presta servicio cuesta
  poco; recortar uno necesario trae reclamos, como en R4b.
- La baja no se paga sola siempre. Decir en pantalla que los efectos económicos son ficticios.

**Trámites**
- Medida aparte de la tasa: unificar pedidos, sacar papeles repetidos, plazos y trámite digital.
- Cuesta algo al principio, ahorra tiempo y plata a quien hace el trámite y acelera aperturas y obras.
- Antes de programar: verificar con fuente qué puede cambiar el intendente por decreto y qué pide ordenanza.
  Anotarlo en DATOS.md. Si no se encuentra, tratarlo como ordenanza y marcarlo como regla del juego.

**Pantalla "Economía"**
- Plata que quedó en manos de la gente, inversión, locales, empleo privado, confianza y cuánto volvió al municipio.
- Son índices que arrancan en 100, salvo la plata. No poner cantidades reales de locales o empleo sin fuente.
- Una línea de causa y efecto por cambio importante, también en el diario. No citar textos de los libros.

**Ideas de base** (libros de Thiago, fuera del repo; no copiar pasajes)
- Hazlitt: mirar también al que paga y los efectos de largo plazo. Mises: el capital invertido hace prosperar.
  Hayek: cada uno conoce su situación mejor que una oficina central.

**Pruebas**
- Se puede elegir cualquier valor entre 0 y el tope, y la recaudación cambia en proporción.
- Con las tasas sin tocar, la caja da lo mismo que antes de esta fase.
- Bajar no sale con 6 votos y sí con 7.
- La actividad reacciona con demora y nunca recupera plata de una tasa que está en 0.
- La misma baja rinde más con cuentas en orden que con déficit.
- Eliminar todas las tasas sin recortar nada pierde la partida.
- Bajar tasas con ahorro equivalente deja mejor actividad que no tocar nada.
- Una partida guardada con rebajas viejas se convierte sin romperse: cada paso de 10 % y cada tasa eliminada
  quedan con el valor equivalente.
- El equilibrio sigue pasando. El ajuste fino queda para R5b.

## R4c. Organigrama y planta
Fuente: ORGANIGRAMA.md. No volver a buscar cargos ni montos.

**Pantalla**
- Intendente arriba; debajo las cinco secretarías, el Juzgado de Faltas y el EMSU; adentro, sus direcciones.
  El Concejo se muestra, pero no depende del intendente.
- Al tocar un área: gasto, cargos si hay dato, estado y qué se puede hacer. En celular, lista desplegable.

**Funcionarios políticos**
- Hay 58 cargos removibles de 65. Se remueven en el momento, sin Concejo y de a uno o en grupo.
- Se ahorra su sueldo, que es ficticio, y sube algo la aprobación, con tope.
- Un área sin conducción atiende más lento y peor. Se puede fusionar con otra para evitarlo.
- Si el funcionario es de carrera, vuelve a su puesto de planta: se ahorra solo la diferencia (Ley 643, art. 45).
- Los que sean de un partido aliado: removerlos baja la lealtad de ese bloque. Es regla del juego.

**Estructura**
- Fusionar o cerrar direcciones: decide el intendente (Ordenanza 7021/2024, art. 4).
- Cambiar la cantidad de secretarías: ordenanza en el Concejo.

**Planta**
- No renovar contratos temporarios: ahorro rápido, conflicto medio.
- Congelar vacantes y jubilaciones: ahorro lento, conflicto bajo.
- Retiros voluntarios: cuestan al principio y ahorran después.
- Cerrar un área: los empleados confirmados siguen cobrando hasta 24 meses, salvo que se los reubique, y
  después cesan con indemnización (Ley 643, arts. 46 a 48).
- Echar a un empleado confirmado sin causa no es una opción. Explicar el motivo en pantalla.
- Concesionar un servicio del EMSU: licitación, canon o costo, control y qué pasa con el personal.
- El conflicto gremial puede terminar en paro y frenar arreglos por un tiempo.
- Antes de programar: verificar qué ordenanza aplica la Ley 643 al municipio y anotarla en DATOS.md.

**Pruebas**
- Se pueden remover los 58, y no el contador, el tesorero, sus segundos, el juez de Faltas ni su secretario.
- Cerrar un área no ahorra los sueldos de los confirmados en el acto.
- Achicar con orden mejora las cuentas; vaciar todo hunde los servicios y puede perder la partida.

## R4d. Reelección
- Al mes 48: elección contra el PJ con el simulador de R2b. Ahora pesan la gestión y cómo se trató a los aliados.
- Prueba obligatoria: en partidas simuladas, la estrategia liberal gana más seguido y deja
  mejores cuentas que la de gasto y deuda. Sigue siendo posible perder jugando mal.
- El resultado final muestra cómo quedó el municipio frente a cómo lo recibió: gasto, tasas, cargos, caja y deuda.

## R5b. Equilibrio final
- Volver a equilibrar la partida completa y repetir las pruebas de R4.
- Revisar en celular (360 px).

## E. Barrios, electorado y cuadras
Aprobadas por Thiago el 2/1/2027. De a una, en este orden. Los efectos y puntajes son ficticios y van en `config.json`.

### E1. Nombre del barrio en el mapa (hecha)
- Al tocar un barrio, o elegirlo en la lista, aparece su nombre en un cartel. En el mapa 3D y en el simple.
- Si el marcador elegido ya dice ese barrio, el cartel no se repite.

### E2. Tu electorado y la reelección (hecha)
- Indicador nuevo de 0 a 100, "Tu electorado", al lado de la aprobación general. Se mueve al cerrar cada mes.
- **Suma:** bajar o eliminar tasas, cerrar con superávit, recortar gasto y cargos políticos, concesionar servicios,
  simplificar trámites, y que crezcan el empleo y la actividad.
- **Resta:** subir tasas, déficit o caja en rojo, agrandar áreas, tomar préstamos, un año sin ninguna reforma, y que
  caigan el empleo y la actividad.
- Base de ideas: Pacto de Mayo (cuentas equilibradas, menos gasto, menos impuestos y trámites más simples). Anotar la
  fuente en DATOS.md. No poner frases de personas reales.
- **Mes 48:** con el electorado conforme, te vota completo; si no, una parte se queda en su casa aunque la aprobación sea
  alta. La pantalla final muestra qué medidas sumaron y cuáles restaron.
- Que no cuente dos veces lo que ya pesa en `reeleccion` (actividad y cuentas): repartirlo entre los dos.
- Recortar de más sigue bajando la aprobación general: para ganar hacen falta las dos cosas.
- **Pruebas:** con la misma aprobación, gobernar con reformas saca más votos que gastar y endeudarse; la estrategia
  liberal no pasa del 86 % de reelecciones que tiene hoy; una partida guardada vieja abre con un valor inicial.

### E3. Asfaltar cuadra por cuadra (hecha)
- Se tocan las cuadras de tierra en el mapa, se ve el costo total y se confirma. Al terminar, cambian de color.
- **Costo:** $26 millones por cuadra (presupuesto 2027: 100 cuadras por $2.600 millones, en RECAUDACION.md).
- **Ritmo:** hasta 8 por mes, valor de juego parecido a esas 100 al año.
- **Efecto:** cada cuadra suma un poco de aprobación. Los reclamos por calles de tierra se cierran cuando el barrio llega a
  un porcentaje asfaltado, que va en `config.json`.
- Reemplaza al "Plan de pavimento". Las partidas guardadas que lo tengan en marcha o prometido en el Concejo lo terminan.
- **Datos:** qué calle es de tierra sale de OpenStreetMap, no es oficial; decirlo en pantalla. Hay tramos que miden varias
  cuadras: cortarlos en las esquinas con un script antes de programar lo demás, y mostrar el resultado.
- Las calles sin dato no se ofrecen para asfaltar.
- Con el mapa simple también se tiene que poder elegir cuadras.

## F. Modificaciones pedidas el 2/1/2027
Salen de la lista de Thiago. Van de a una y en este orden. "Procedé con F1" es el OK de F1 y de ninguna otra.
Lo que se agrega (servicios por barrio, rosca, medios, Código Urbano, colectivos) va en CIUDAD.md, después de F.

**Reglas para todas**
- Cada etapa: pruebas nuevas, `npm test`, `npm run build`, 360 px, commit y cómo probarla.
- Los números propuestos son ficticios y van en `src/data/`. Si rompen el equilibrio, ajustarlos a ellos, no a la prueba.
  Si hay que aflojar una prueba vieja, frenar y preguntar.
- Una partida guardada vieja se abre: todo campo nuevo del estado es opcional.
- **Antes de la próxima etapa:** subir el límite de tiempo de Vitest a 60 segundos (`testTimeout`). La simulación de 1.000 partidas de
  `equilibrio.test.ts` pasa, pero en una máquina lenta supera los 5 segundos, falla por tiempo y GitHub no publica.
- Al terminar cada etapa, correr las estrategias de R5b y anotar en DATOS.md cuánto reelige cada una.

### F1. Fallas y salidas tramposas
Comprobado el 2/1/2027 con el motor (commit 3cdab94).

1. **El drenaje no queda guardado.** "Obra de drenaje" ($504 M) cierra el reclamo, pero el sorteo del temporal no la mira:
   en 287 de 300 partidas el mismo barrio se volvió a inundar.
   - Guardar en el estado `mejoras: { plantillaId, barrio, opcion, mes }[]` toda solución de fondo terminada.
   - Drenaje: ese barrio no se inunda más. Limpiar desagües: lo protege 6 meses. Bombear: no protege.
   - Obra mala: 1 de cada 10 drenajes falla en el primer temporal. Se avisa antes de pagar, sale en el diario y
     rehacerla cuesta la mitad. Con "control de obra" (10 % más caro) no falla.
   - Un recorte de área no puede volver a traer un problema con solución de fondo en ese barrio. Hoy
     `reclamoDeMas` solo descarta lo activo, lo pendiente y lo que está en agenda.
2. **Pedidos de asfalto.** 34 de las 104 tarjetas son de calles de tierra y seis barrios repiten. Además,
   "Asfaltar la cuadra" cuesta $432 M y en el mapa una cuadra cuesta $26 M.
   - Una sola tarjeta por barrio en todo el mandato, y como mucho una nueva cada 4 meses en toda la ciudad.
   - Opciones: pasar la máquina, enripiar y "Elegir cuadras en el mapa" (abre E3 en ese barrio). Sacar la de $432 M.
   - Si ya hay cuadras asfaltadas o pedidas ahí, la tarjeta no sale.
   - Controlar que la agenda alcance para 48 meses. Si sobran meses sin reclamo, dejarlos tranquilos: no inventar temas.
3. **Reclamarle a la Provincia sale gratis.** Mientras dura la gestión no se pierde nada, aunque no haya agua.
   - En agua, cloacas y servicios, la ayuda inmediata y el reclamo se pueden elegir juntos o por separado.
   - Solo reclamar: −2 de aprobación por mes hasta que se resuelva, porque la gente sigue sin el servicio.
   - Solo ayudar: alivia, pero vuelve. Las dos: se pagan las dos y no se pierde aprobación mientras dura la ayuda.
   - Vale también para "Derivar". Mostrar las tres combinaciones con su resultado antes de confirmar.
4. **Ahorro contado dos veces.** Con residuos y colectivos concesionados, el recorte del EMSU se sigue aplicando sobre esa
   plata. Recortar 20 % y concesionar suma $431 M por mes (305 + 127); unos $181 M no existen.
   - El recorte corre solo sobre las direcciones que siguen en pie. Lo mismo con las cerradas.

**Pruebas:** con drenaje bien hecho no se inunda en 300 partidas; ningún barrio repite pedido de asfalto; reclamar sin ayudar
pierde más aprobación que hacer las dos cosas; recortar y concesionar nunca ahorra más que el gasto de lo que queda en pie.

### F2. Que se entienda (hecha)
Solo textos, cuentas a la vista y dibujo. No cambia ninguna regla.

1. **Mapa:** sacar los carteles fijos "Parque Lineal" y "Laguna Don Tomás". Las zonas se siguen tocando.
2. **Plata por mes y por año**, siempre las dos, en Presupuesto y Municipio. Mostrar el total con sueldos; aparte, qué parte se
   puede mover desde ahí. Hoy la pantalla muestra solo la última columna y por eso el Concejo parece costar $7 M.

   | Área | Por año | Por mes | Sueldos por mes | Resto por mes |
   |---|---|---|---|---|
   | Intendencia | 1.069 | 89,1 | 78,5 | 8,4 |
   | Gobierno | 13.613 | 1.134,4 | 759,7 | 296,7 |
   | Desarrollo Social | 12.077 | 1.006,4 | 499,8 | 401,2 |
   | Cultura, Educación y Deporte | 9.393 | 782,8 | 716,9 | 52,2 |
   | Hacienda | 36.365 | 3.030,4 | 2.615,0 | 247,0 y 81,9 de Tesorería |
   | Obras y Servicios Públicos | 25.220 | 2.101,7 | 1.237,1 | 684,6 |
   | Juzgado de Faltas | 1.378 | 114,9 | 99,6 | 12,1 |
   | Concejo Deliberante | 3.482 | 290,2 | 281,7 | 6,8 |
   | EMSU | 40.437 | 3.369,8 | 1.619,5 | 1.385,9 |

   En millones de pesos de 2027 (ORGANIGRAMA.md). Lo que falta para llegar al total son obras, bienes de capital y deuda. Las obras en el
   juego se pagan al hacerlas: decirlo en pantalla.
3. **Qué hace cada área:** dos renglones por secretaría y uno por dirección. Fuente: Ordenanza 7021/2024. Si no se puede leer el
   articulado, escribirlo a partir del nombre y el gasto, y marcarlo "resumen del juego".
4. **Por qué es de la Provincia:** en cada reclamo ajeno, una línea con el motivo y la fuente de PROBLEMAS-2026.md, y qué
   puede hacer el municipio mientras tanto. Si el motivo no está documentado, decirlo.
   Juntar "Derivar" y "Gestionar" en un bloque, "Pedírselo a la Provincia": mandar una nota (gratis, menos chance) o
   presentar un proyecto (cuesta, más chance).
5. **Por qué vota así cada concejal:** mostrar la cuenta que ya hace `votoDe`. Ejemplo: "Lealtad 58 + tu aprobación 2,5 + le
   importa el comercio 15 = 75,5. Vota a favor desde 50". Decir cuánto le falta al que vota en contra.

**Pruebas:** la tabla suma el total de ORGANIGRAMA.md; la cuenta mostrada da el mismo voto que el motor en todos los casos.

### F3. Tasas en su valor real (hecha)
Reemplaza la barra de "100 = como en 2027". Montos y normas: RECAUDACION.md. Por dentro se siguen guardando los "pasos".

| Tasa | Lo que ve y mueve el jugador | Sobre qué se cobra |
|---|---|---|
| Seguridad e higiene | 0,75 % (la escala más alta; 0,6, 0,65 y 0,7 la acompañan) | Lo que factura el comercio, por mes |
| Combustibles (nueva en el juego) | 1,575 % | El 10 % de las ventas netas |
| Servicios municipales | 1,5 % (la escala del medio; 1,2 y 2 la acompañan) | Valor municipal de referencia, por mes |
| Agua y cloacas | 3 módulos | Cada m³ |
| Construcción | $4.200 o $5.040 | Cada m² de vivienda |
| Licencia de conducir y oficina | $14.700 | Licencia B por 5 años |
| Habilitaciones | 250 módulos | Comercio minorista, una vez |
| Publicidad | 3 a 32 módulos | Cada m² de cartel, por mes |

- Se escribe el valor: 0,5 %, 2 %, 10 %. Pasos de 0,05 puntos en la barra y cualquier valor escrito.
- Los pesos salen del módulo de 2026 ($210): decirlo. Agua y habilitaciones tienen otro módulo, que no se encontró.
- Al lado, un caso: "Un comercio que vende $10 M por mes paga $60.000 (0,6 %)". Calcularlo con la escala que le toca.
- **Topes:** seguridad e higiene y combustibles, hasta 10 %. Servicios y agua, hasta 1,5 veces lo actual, por el límite legal
  (Ley 1597, art. 109). El resto, hasta 3 veces.
- **Subir mucho no rinde:** hoy recauda en proporción, y con 10 % sobraría la plata. Agregar cumplimiento: pasado el doble del
  valor actual se paga cada vez menos y cierran locales. Con 10 % entra menos que con 0,75 %. Curva ficticia.
- **Sumar las que faltan**, con su monto del Presupuesto 2027: supermercados ($113,7 M por mes), espacio público ($289,4 M) y
  estacionamiento medido ($166,6 M). Antes, verificar si hoy están en `ingresos.tasas` o en `otrosPropios`: el total no cambia.
- **Combustibles** no tiene partida propia: su recaudación es ficticia y se resta de seguridad e higiene.
- **Reclamo de las estaciones**, que hoy no lleva a nada:
  - Bajarla: abre Presupuesto en esa tasa y la deja en el proyecto. Si se aprueba, el reclamo se cierra y suma.
  - Mesa de trabajo: a los 3 meses vuelve con un valor pedido. Aceptarlo es un compromiso; no cumplirlo cuesta más.
  - Sostenerla: conserva la recaudación, no vuelve por 12 meses y baja "Tu electorado".
  - Sin botón "Rechazar": sería lo mismo que sostenerla.

**Pruebas:** sin tocar nada, la caja da igual que antes; 1,5 % en seguridad e higiene recauda más que 0,75 % y 10 % menos;
las partidas con rebajas viejas muestran su equivalente.

### F4. Áreas: cualquier número y consecuencias claras
Hoy: recorte hasta 20 % y suba hasta 10 %, de a 10. Son topes del juego, no legales. Recortar 10 % en Intendencia o en el Juzgado
no tiene ninguna consecuencia, y cerrar cualquier dirección pega igual en toda su secretaría.

- **Elegir el número:** de −50 % a +50 %, escrito o con barra, o en pesos por mes. Para llegar a cero está cerrar la dirección.
- **Cada dirección hace algo propio.** Antes de confirmar se ve "perdés esto / ganás esto".

| Dirección | Si se recorta o se cierra | Si se refuerza |
|---|---|---|
| Tránsito | Más choques y reclamos, menos multas cobradas | Menos reclamos de tránsito |
| Comercio | Habilitar tarda más y frena la actividad | Aperturas más rápidas |
| Modernización | Se pierde parte de lo ganado con "Trámites" | Trámites más rápidos |
| Jurídicos | Cada tanto, un juicio perdido para pagar | Menos juicios |
| Seguridad Alimentaria | Riesgo de clausuras e intoxicaciones | Poco efecto |
| Comunicación | La gente se entera menos de las obras | Suma algo, con tope |
| Gestión Social, Familia y Niñez | Conflicto social y aprobación en barrios | Menos conflicto |
| Cultura, Educación, Deporte y Turismo | Baja la aprobación de a poco | Sube de a poco, con tope |
| Rentas | Se cobra menos | Se cobra más, con tope |
| Compras | Las obras salen más caras | Salen más baratas, con tope |
| Saneamiento | Más roturas de agua y cloacas | Menos roturas |
| Vialidad | Más reclamos de tierra y baches | Más cuadras por mes |
| Obras y Planeamiento | Las obras tardan una cuota más | Una cuota menos en las largas |
| Servicios Públicos | Más plazas, luces y arbolado sin atender | Menos reclamos |
| Residuos | Más basura y microbasurales | Menos |
| Transporte | Menos frecuencia: reclamos en barrios alejados | Mejor frecuencia |
| Planta de asfalto | Menos cuadras por mes y más caras | Más cuadras |
| Juzgado de Faltas | Se cobran menos multas (hoy $218,4 M por mes) | Algo más de cobro |
| Asuntos Políticos | Cuesta más sumar votos en el Concejo | Cuesta menos |

- **Parejo con el eje liberal:** el primer 10 % sale casi gratis, porque es gasto que no se nota. De ahí a 25 % cuesta; más de
  25 % rompe el servicio. Sumar plata rinde cada vez menos y nunca se paga sola.
- Si un servicio está concesionado, su parte desaparece de la pantalla y queda "lo paga la concesión".
- **Al cerrar el mes,** una línea por área movida: "Recortaste Vialidad 20 %: ahorraste $X y hubo 2 reclamos más".

**Pruebas:** toda área no fija tiene al menos una consecuencia al 30 %; recortar 10 % parejo conviene y 50 % parejo pierde.

### F5. Obras: cada barrio distinto
Hoy cuestan y suman lo mismo en Regazzoli (63 edificios) que en el Centro (3.974).

- **Tamaño por edificios de Overture** (incluye galpones y otros; no es población, decirlo en pantalla). `scripts/` guarda el
  número en `src/data/tamanio-de-barrios.json`.

| Tamaño | Edificios | Barrios | Cordón y refugios | SUM y playón | Aprobación general |
|---|---|---|---|---|---|
| Chico | menos de 300 | 12 | × 0,6 | × 0,8 | × 0,4 |
| Mediano | 300 a 899 | 30 | × 1 | × 1 | × 0,8 |
| Grande | 900 a 1.799 | 15 | × 1,5 | × 1,3 | × 1,2 |
| Muy grande | 1.800 o más | 9 | × 2,2 | × 1,6 | × 1,6 |

  Ejemplo: el cordón cuneta de $259 M pasa a $155 M en un barrio chico y a $570 M en uno muy grande.
  "200 Lotes IPAV" y "280 Viviendas Casa Propia" no tienen edificios en Overture: van como chicos y se aclara.
- **Aprobación por barrio,** de 0 a 100. Arranca igual a la general. Una obra suma 12 en el barrio, 3 en los que limitan con él y
  en la ciudad lo que dé la tabla. Un reclamo sin atender la baja ahí. Un barrio muy enojado trae más protestas.
- **Si ya está hecha, no se ofrece.** La lista muestra dónde la hiciste y el mapa la deja marcada. Poder tener la misma obra en
  marcha en dos barrios a la vez, si alcanza la caja.
- **Agua:** mostrar desde el mes 1 los barrios con anegamientos conocidos (`anegamiento.lugares`) y cuáles ya protegiste.
- Las obras hechas antes de 2028 no están cargadas: avisarlo hasta que esté el relevamiento de CIUDAD.md.

**Pruebas:** la misma obra cuesta distinto en barrios de distinto tamaño; no se puede repetir en el mismo barrio; un barrio
sin obras y con reclamos termina peor que uno atendido.

### F6. Concejales que piden algo concreto
Hoy el jugador elige cualquier obra de la lista y la puede hacer en cualquier barrio.

- Cada concejal empuja dos barrios, sorteados por partida. Es ficticio: nunca escribir que "vive" ahí, porque algunos nombres
  aluden a personas reales.
- **Pide una obra en un barrio,** por ejemplo "un playón en Villa Germinal". Nunca una que ya esté hecha.
- El jugador acepta, ofrece la misma obra en su otro barrio, ofrece otra obra, o dice que no.
- **El trato es por una votación, no por todas.** Para la siguiente vuelve a pedir.

| Momento | Lealtad |
|---|---|
| Prometer | +4 |
| Empezar la obra en el barrio acordado | +5 |
| Terminarla | +8 |
| No empezarla a tiempo | −25, y −10 a su bloque |
| Empezarla y cortarla | −15 |

- Hoy empezar da +15 de una vez: pasa a repartirse como dice la tabla.
- El plazo para empezar sube de 2 a 4 meses, porque ahora el barrio está fijado.
- El PJ sigue pidiendo el doble, pero acepta tratos sobre obras en sus barrios.

**Pruebas:** hacer la obra en otro barrio no cumple; incumplir deja la lealtad más baja que antes de prometer; un trato no
compra el voto de la ordenanza siguiente.

## Planes anotados
- **D1:** `temas.ts`, `iconos.ts`, `linea.ts` (sin DOM) y `marco.ts` (barras, menú, panel u hoja, línea de meses).
  `partida.ts` queda con estado y navegación; reclamos, obras y presupuesto pasan a archivos propios.
  `Mapa` suma `margenes()` para centrar en lo que queda libre. No se tocan `src/core` ni `src/data`.
- **D2:** `reclamos.ts`: una ficha por reclamo y uno abierto a la vez; opciones con costo, aprobación y plazo
  separados; las que no se pueden pagar se ven deshabilitadas; "Decir que no" a la vista; pasa al siguiente.
  `obras.ts`: filas que se despliegan, en marcha primero; la barrial se confirma con el barrio tocado en el mapa.
- **D3:** `concejo.ts`: ordenanzas a la izquierda; votos, artículo, 12 bancas pintadas por voto y bloques que se
  despliegan. `presupuesto.ts`: saldo siempre a la vista, barras de entrada y salida, y pestañas Áreas y Tasas.
- **D4:** campaña en dos columnas con los pasos a la vista y el resumen de la estimación fijo; lo que se toca en el
  mapa se avisa sobre el mapa; repaso de celular, mapa simple y lista de lo que había antes; borrar lo que sobra.
- **R4b2:** el valor de cada tasa se guarda como "pasos" (ahora con decimales y negativos), así las partidas viejas no
  hay que convertirlas. `core/economia.ts` calcula actividad, confianza e índices a partir de esos valores. Trámites
  va al Concejo como ordenanza. La pantalla "Economía" es una solapa del Presupuesto.
- **R4c:** `data/organigrama.json` y `core/municipio.ts`; el estado suma un bloque opcional `municipio` (sin cambiar la
  versión del guardado). Remociones, fusiones, cierres y planta los decide el intendente; la concesión de un servicio
  del EMSU y la unificación de secretarías van al Concejo. Pantalla en el menú "Municipio".
- **R4d:** `core/reeleccion.ts`: los aliados que siguen suman según su lealtad, los que se fueron van solos, y la
  gestión (aprobación, caja, deuda, actividad, obras, reclamos) mueve votos entre tu lista y el PJ. La pantalla final
  muestra el resultado y el antes y después.
- **R5b:** medir estrategias por simulación y ajustar: la vara sube cuando la aprobación es alta, el recorte de más de
  10 % cuesta aprobación y la reelección pide más gestión. Sin tocar las pruebas que ya están.
