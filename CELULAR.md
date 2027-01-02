# Celular nuevo (etapas C1 a C5)

Escrito el 2/1/2027 sobre el commit 3cdab94. **C1 a C6 están hechas.**

Maqueta: https://claude.ai/artifact/2D7VXPGiaYsUQpgpHpbdFX. Votos, aprobación y algunos montos son de ejemplo:
en el juego salen siempre de `src/core`. Reemplaza lo que DISENO.md dice del celular y del pie. Lo demás de DISENO.md sigue igual.

- [x] C1. Cartel, contador y reclamos ya resueltos (celular y compu)
- [x] C2. Mapa propio y pantallas completas
- [x] C3. Resolver un reclamo sin bajar
- [x] C4. Obras: con barrio y sin barrio
- [x] C5. Concejo y Gestión
- [x] C6. Repaso después de jugarlo

**Orden con PLAN.md:** F1 es de reglas y puede ir antes o después. C1 a C5 van antes de F2, F5, F6, G3 y G4,
porque esas etapas escriben sobre estas pantallas. No correr dos etapas a la vez.

## Lo que se midió
Partida en el mes 9, pantalla de 390 × 844:

| Pantalla | Qué pasa hoy |
|---|---|
| Reclamos | La hoja deja 209 px de mapa. La primera opción está a 475 px y la hoja muestra 464: no se ve ninguna |
| Contador | Dice 10, pero solo 3 están sin decidir. Las 10 fichas ocupan media hoja |
| Concejo | Queda una franja de 76 px de mapa. El detalle de la ordenanza empieza a 566 px |
| Obras | 3 pantallas de alto. El selector de barrio está arriba de todo, también para obras que no llevan barrio |
| Mapa | Se encuadra con la hoja abierta: al bajarla, la ciudad queda arriba y el resto vacío |

## Reglas para todas
- Celular: menos de 1000 px, parado y acostado. Probar en 360 × 640, 390 × 844 y 844 × 390.
- No cambian las reglas, los montos, `src/core` ni el guardado. Una partida vieja se abre igual.
- **Nada de subir y bajar para decidir:** lista, tocar, pantalla propia, volver. El botón principal queda fijo abajo.
- Una lista larga se puede desplazar. Una decisión, no: título, opciones y botón entran juntos en 360 × 640.
  Lo que no entra va en "Más datos".
- Ninguna acción ni aviso actual se pierde.
- Cada etapa: pruebas, `npm test`, `npm run build`, commit y cómo probarla.

## C1. Cartel, contador y reclamos ya resueltos (celular y compu)
1. Sacar "Juego de ficción…" de la barra de abajo y de las ventanas del diario, del final y de lo que heredás.
   Queda en dos lugares: una vez al empezar la campaña y en "Acerca del juego" (en compu, menú de tres puntos;
   en celular, dentro de "Más" hasta C5). Ahí va también qué es real, qué es ficticio y que los nombres de concejales son inventados.
   Actualizar CLAUDE.md y DISENO.md, que hoy piden el pie siempre visible.
2. El número de Reclamos cuenta solo los que están sin decidir.
3. Un reclamo ya resuelto sale de Reclamos y pasa a Obras, en "En marcha", con lo que le falta. Si el arreglo falla o el parche
   se vence, vuelve a Reclamos con su motivo.
4. En el mapa, lo que está en marcha se ve más chico y sin competir con lo que falta decidir.
   Tocarlo abre "En marcha", no Reclamos.

**Pruebas:** con 10 reclamos y 7 en arreglo el número es 3; un reclamo resuelto aparece en "En marcha" y en ningún otro lado;
uno que falla vuelve a contar.

## C2. Mapa propio y pantallas completas (celular)
1. Menú de abajo: **Mapa, Reclamos, Obras, Concejo y Gestión.** Mapa es la pantalla de inicio.
2. Reclamos, Obras, Concejo y Gestión ocupan todo el espacio entre la barra de arriba y el menú. No queda mapa atrás.
3. Pantallas de detalle con "Volver" arriba a la izquierda. El botón "atrás" del teléfono hace lo mismo: cierra el detalle
   y no sale del juego. Al volver, la lista queda donde estaba.
4. El mapa se encuadra con toda la pantalla libre.
5. Tocar un marcador abre una tarjeta chica abajo, con título, barrio y un botón: "Resolver" o "Ver la obra".
   El marcador elegido queda a la vista, arriba de la tarjeta.
6. Tocar un barrio abre una tarjeta con su nombre y "Hacer una obra acá", que lleva a Obras con ese barrio ya elegido.
7. "Leyenda" y "Mapa simple" se juntan en un botón, "Capas".
8. Los reclamos sin lugar en el mapa se avisan arriba: "1 reclamo de toda la ciudad".
9. "Cerrar [mes]" va fijo en Mapa y en Reclamos.
10. Acostado: el mismo menú, al costado.

**Pruebas:** en ninguna sección queda mapa atrás; el marcador elegido nunca queda tapado; "atrás" vuelve de a un paso.

## C3. Resolver un reclamo sin bajar
1. Reclamos es una lista: ícono, título, barrio, a quién le toca y si es grave o protesta. Primero los más urgentes.
2. Tocar uno abre su pantalla: qué pasa, qué se pierde si no se hace nada y las opciones con costo, aprobación y plazo.
3. Se elige una opción y se confirma abajo, con lo que queda en caja. Hoy un toque sin querer ya gasta la plata.
4. "Decir que no" abre un menú con Rechazar, Patear y Derivar, cada una con su consecuencia.
5. Al confirmar, pasa al siguiente sin decidir. Cuando no queda ninguno, resalta "Cerrar [mes]".
6. "Ver en el mapa" lleva al mapa libre con el marcador elegido.
7. Origen y año del dato van en "Más datos".

**Compu:** las fichas muestran solo lo que falta decidir y también se confirma. El panel al costado sigue.

**Pruebas:** en 360 × 640 se ven todas las opciones y el botón sin desplazar, también en el reclamo de texto más largo.

## C4. Obras: con barrio y sin barrio (celular y compu)
Tres pestañas, en lugar de una lista mezclada con el selector arriba:

| Pestaña | Qué hay | Cómo se hace |
|---|---|---|
| En un barrio | Asfaltar calles de tierra, cordón cuneta, SUM, playón, refugios | Se elige la obra y después el barrio en el mapa |
| En la ciudad | Canales y bombas, Parque de la Laguna, corredor verde, cava del relleno, mantenimiento. Aparte, las que necesitan votos: desagüe troncal y red cloacal | No se elige barrio |
| En marcha | Obras y reclamos ya resueltos, con su avance | Para ver cuánto falta |

1. Obra de barrio: el mapa ocupa la pantalla, arriba dice "Playón deportivo. Tocá el barrio" y abajo sale la tarjeta con cuotas,
   aprobación y "Empezar en [barrio]". "Ver lista" deja elegirlo sin tocar el mapa.
2. **Asfalto:** es una fila más, no un cartel fijo. No pide barrio: abre el mapa con las cuadras de tierra pintadas y abajo
   "3 de 8 cuadras, $81 M" con Confirmar. Si el mapa está lejos, se acerca a donde se toca.
3. **Corredor verde:** explicar en una línea qué es, "Paseo arbolado sobre las vías, desde el Parque Lineal hasta el ex Molino Werner", y qué falta:
   "Primero hay que conseguir el convenio por las vías", con un botón a ese reclamo si está abierto.
4. El selector de barrio sale de la parte de arriba. Queda en "Ver lista", para teclado y lector de pantalla.

**Pruebas:** ninguna obra de la ciudad muestra selector de barrio; asfaltar funciona sin elegir barrio; todas las obras
están en una sola pestaña.

## C5. Concejo y Gestión
1. Concejo es una lista en tres grupos: **Plata, Servicios y trámites, Obras grandes.** Cada fila dice en una línea qué es y cómo
   viene la votación: "Alcanza", "Faltan 2 votos" o "Desde octubre".
2. Tocar una abre su pantalla: qué es, qué entra, qué sale, quién vota y "Llevar a votación" fijo abajo.
   - Presupuesto: "Cuánto gasta cada área y cuánto se cobra de tasas el año que viene." Con botón para ir a armarlo.
   - Préstamo: "Pedís plata hoy y la devolvés con intereses." Con lo que entra, la cuota, los meses y el total que se devuelve.
   - Las demás, igual: una explicación corta y los números que ya da `detalleDe`.
3. "Ver concejales y negociar" es otra pantalla, con volver. Quórum, compeler y promesas siguen andando.
4. La regla legal y su artículo quedan a un toque.
5. **Gestión** junta Presupuesto y tasas, Municipio, Diario, Calendario del mandato, Acerca del juego y Abandonar partida.
   Presupuesto y tasas se abre también tocando la caja, arriba.
6. Presupuesto en celular: Resumen, Áreas, Tasas y Economía en pestañas, con el saldo siempre a la vista.
7. Repaso de campaña, diario y final en celular. Borrar estilos y código sin uso.

**Compu:** los tres grupos, la línea que explica cada ordenanza y el estado de la votación van en la lista de la izquierda.
El detalle sigue a la derecha.

**Pruebas:** toda ordenanza tiene explicación y grupo; el total a devolver es cuota por cantidad de cuotas.

## C6. Repaso después de jugarlo
Visto el 2/1/2027 jugando el commit 9c876e0 en 360 × 640, 390 × 844, 844 × 390 y 1366 × 650. Sin cambios de reglas ni de `src/core`.

1. **El mapa queda pegado a una cuadra.** Después de tocar un reclamo, el mapa no vuelve a alejarse. Si se elige una obra de barrio
   se ven tres manzanas y no hay otro barrio para tocar.
   - Al empezar a elegir barrio, mostrar toda la ciudad. Si se viene de "Hacer una obra acá", mostrar ese barrio entero.
   - Con la tarjeta cerrada, tocar "Mapa" otra vez o un botón "Ver toda la ciudad" aleja el mapa y suelta el marcador elegido.
2. **Cancelar a la vista.** Al elegir barrio o cuadras no hay botón para salir. Agregar una ✕ en el cartel de arriba, que vuelve a Obras.
3. **Mientras se elige barrio**, los marcadores de reclamos no se muestran: hoy tapan el nombre del barrio tocado.
4. **Compu, pantalla baja (1366 × 650):** en Reclamos el aviso de la Provincia y las fichas dejan a la vista una sola opción.
   Pasar el aviso a un renglón con enlace, en lugar de texto y botón.
5. **Textos:** "$0 M" pasa a "Gratis" y "+0 aprob." no se muestra. En el celular, "tu electorado" pasa a "electorado", que entra en un renglón.
6. **Reclamos en celular:** separar las filas, que hoy están pegadas, y usar el mismo renglón corto del punto 4.

**Pruebas:** después de ver un reclamo, elegir una obra muestra toda la ciudad; la ✕ vuelve a Obras sin gastar; en 1366 × 650 se ven
al menos dos opciones enteras y el botón de confirmar.
