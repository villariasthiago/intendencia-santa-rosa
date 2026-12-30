# Plan de fases

Una fase por vez, en este orden. En cada una: mostrar el plan, esperar el OK, programar,
correr `npm test` y `npm run build`, hacer commit y explicar cómo probarla.
Al terminar, marcar la casilla.

- [x] Mandato de 48 meses
- [x] R1. Reglas legales
- [x] R2. Partidos reales y elecciones
- [x] R2b. Elección 2027: alianza, lista y Concejo
- [ ] R3. Problemas reales de Santa Rosa
- [ ] R4. Eje liberal y reelección
- [ ] R5. Economía real y equilibrio final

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
- Búsqueda amplia de noticias de Santa Rosa de los últimos años, en varios medios y fuentes oficiales.
- Armar una lista de problemas concretos (qué, dónde, desde cuándo, fuente) y mostrarla antes de programar.
- Convertirlos en reclamos y obras del juego, ubicados por barrio cuando la fuente lo permita.
- Sin nombres de particulares ni direcciones de casas. Cada problema con fuente y fecha en DATOS.md.
- Costos y efectos: ficticios, marcados como tales.

## R4. Eje liberal y reelección
- Revisar la línea de comunicación y los libros de liberalismo (Milei, Ravier, Valenzuela y los demás).
- Investigar la gestión de Tres de Febrero con fuentes y anotarlas en DATOS.md.
- Proponer primero una tabla: problema, opción liberal, opción estatista, costo y efecto en el tiempo.
- Mecánicas: bajar tasas, equilibrio fiscal, simplificar trámites y habilitaciones,
  licitar o concesionar servicios, achicar estructura, publicar las cuentas.
- Al mes 48: elección contra el PJ con el simulador de R2b. Ahora pesan la gestión y cómo se trató a los aliados.
- Prueba obligatoria: en partidas simuladas, la estrategia liberal gana más seguido y deja
  mejores cuentas que la de gasto y deuda. Sigue siendo posible perder jugando mal.

## R5. Economía real y equilibrio final
- Buscar el presupuesto municipal 2027 en fuentes oficiales. Si no está publicado,
  usar el último disponible y avisar.
- Llevar ingresos, sueldos, coparticipación, tasas y costos a esa escala.
- Volver a equilibrar la partida completa y repetir las pruebas de R4.
- Revisar en celular (360 px).
