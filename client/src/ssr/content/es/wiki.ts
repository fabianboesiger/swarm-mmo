// El wiki en español.
//
// Escrito para quien tiene una duda con el juego abierto, no para quien lee el código. Una
// página dice qué se hace, qué cuesta y qué pasa, y se deja fuera cómo se dibuja y qué caso
// límite comprueba antes el servidor.
//
// Los cuerpos son HTML de confianza escrito a mano (con <b>/<table> a propósito) y se
// insertan en crudo. Todo lo demás de una página (texto de navegación, título,
// descripción, encabezado, entradilla) se renderiza como texto y se escapa, así que aquí
// va con un "&" a secas, no con "&amp;".
//
// Las cifras salen solo de `b`, para que una constante de balance retocada mueva todos los
// idiomas a la vez. numbers.test.ts detecta las cifras agrupadas escritas a mano.
//
// Los enlaces internos llevan el prefijo /es: los cuerpos son HTML en crudo, así que nadie
// los compone a partir de un idioma. i18n-routes.spec.ts comprueba que todos resuelven.
//
// Sin JSX: los tests de Playwright importan este módulo.
import { PLAY_PATH } from "../../site.js";
import type { Balance } from "../numbers.js";
import type { WikiPage } from "../../types.js";

const SUFFIX = " — Wiki de Swarm MMO";

export function wikiPages(b: Balance): WikiPage[] {
  return [
    {
      page: "getting-started",
      slug: "getting-started",
      nav: "Primeros pasos",
      title: "Cómo jugar a Swarm MMO: primeros pasos" + SUFFIX,
      description:
        "Cómo jugar a Swarm MMO: toma planetas sin dueño arrastrando sondas, mejora los que quieras conservar y colapsa el agujero negro de una galaxia para ganar.",
      heading: "Primeros pasos",
      lead: "Un repaso corto del juego para quien acaba de llegar.",
      body: `
<p>Pulsa <a href="${PLAY_PATH}?lang=es">Jugar</a> y apareces con un planeta natal rodeado de planetas sin dueño. Cada planeta que tienes produce sondas con el tiempo, y las sondas son lo que usas para tomar más planetas. La producción corre en el servidor, así que continúa, y tus planetas siguen siendo atacables, esté o no conectado tu navegador.</p>
<p>Si vienes de OGame, Galcon u otro juego de estrategia espacial, las <a href="/es/juegos-de-estrategia-espacial">páginas de comparativa</a> dicen qué se traslada y qué no.</p>
<h2>Tus primeros movimientos</h2>
<ol>
<li><b>Toma los planetas sin dueño.</b> Arrastra desde tu planeta natal hasta uno sin dueño que tengas cerca y envía sondas. Cada planeta que tomas suma a tu producción, así que expándete pronto. En una pantalla táctil, toca tu planeta, elige <b>Enviar</b> y toca el planeta sin dueño.</li>
<li><b>Vigila tus fronteras.</b> Otros jugadores aparecen cerca de ti. Que los planetas cambien de color a tu alrededor significa que alguien se está expandiendo hacia ti. La galaxia en la que apareces está cerrada a los ataques desde otras galaxias durante sus primeros ${b.gracePeriodDays} días, pero los jugadores que aparecen dentro contigo no lo están.</li>
<li><b>Mejora.</b> Un planeta de nivel 10 produce diez veces lo que uno de nivel 1. Mejora los planetas que pienses mantener.</li>
</ol>
<h2>Misiones</h2>
<p>Cinco misiones de una sola vez cubren esos primeros movimientos. La actual se nombra en la ficha de <b>siguiente objetivo</b>, junto a tus recursos arriba a la izquierda; Expándete y Mejora un planeta muestran en ella un medidor de progreso. Toca la ficha para abrir la lista completa de misiones. Cada misión paga <b>${b.questReward} créditos</b> una vez, y una tarjeta arriba anuncia la recompensa y la siguiente misión. El mapa marca el objetivo de la misión actual, y en el móvil una flecha en el borde de la pantalla lo señala mientras queda fuera de ella. Completar una misión posterior completa también las anteriores. <b>Saltar tutorial</b>, en la lista de misiones, da por hechas todas las restantes y desbloquea al instante Clan, Tecnología, Centro de mando y Personalizar, pero las misiones saltadas no pagan créditos, ni ahora ni después.</p>
<p>Durante la primera misión tu planeta lleva la etiqueta <b>Tú</b> y el objetivo la etiqueta <b>Objetivo</b>, y una tarjeta junto a tu planeta explica el primer envío. Cuando la primera misión está hecha, un recorrido de cuatro pasos señala la barra de recursos, la ficha de siguiente objetivo, Imperio y Ayuda. Ayuda puede repetirlo.</p>
<ol>
<li><b>Conquista un planeta.</b> Ten un segundo planeta además del natal.</li>
<li><b>Expándete.</b> Ten ${b.questExpandPlanets} planetas.</li>
<li><b>Reúne sondas.</b> Envía sondas desde uno de tus planetas a otro planeta tuyo.</li>
<li><b>Mejora un planeta.</b> Lleva cualquier planeta al nivel 2.</li>
<li><b>Conquista un sol.</b> Envía sondas a un sol; cada ${b.superProbeCost} se convierten en 1 supersonda al llegar y el resto se pierde. Necesitas más supersondas que el número que muestra el sol (véase <a href="/es/wiki/suns">Soles</a>).</li>
</ol>
<p>Los créditos de las misiones funcionan con una cuenta de invitado. Gastar créditos exige un correo verificado (véase <a href="/es/wiki/cosmetics">Créditos y skins</a>).</p>
<p>Cada red puede crear como máximo <b>${b.guestCreationsPerIpPerDay}</b> cuentas de invitado nuevas al día. Con un correo verificado no se aplica este límite.</p>
<h2>Al volver</h2>
<p>Si has estado fuera cinco minutos o más, una tarjeta dice cuánto tiempo has estado ausente, cuántas sondas han producido más o menos tus planetas, qué has tomado y perdido y cuál es el siguiente objetivo.</p>
<h2>Consejos</h2>
<p>Cuando las misiones están hechas, cada vez que carga el juego se saca un consejo al azar y se muestra en el centro de la pantalla; empieza por un consejo para principiantes. <b>Otro consejo</b> recorre los demás, <b>Cerrar</b> lo guarda hasta la siguiente carga, y <b>No volver a mostrar</b> lo desactiva. La casilla del panel <b>Cuenta</b> lo vuelve a activar.</p>
<h2>Perderlo todo</h2>
<p>Perder todos tus planetas no termina la partida. En cuanto no te queda nada, aparece un aviso que ofrece <b>Empezar de nuevo</b> para un sistema natal nuevo, y el mismo botón en el panel <b>Cuenta</b> está siempre disponible antes de eso. En cualquier caso conservas tu nombre de usuario, color, créditos, tecnología y prestigio.</p>
<h2>Cómo se gana</h2>
<p>Cada galaxia tiene un <b>agujero negro</b> en su centro. Controla el ${b.collapseSunControlPct}% de los soles de la galaxia, solo o con aliados de clan, conquista el agujero negro, acumula <b>${b.collapseThreshold} megasondas</b> en él y colápsalo.</p>
<p>Un colapso destruye la galaxia entera, incluido lo que tengas tú, y sube de forma permanente la energía que produce cada sol que poseas. El camino está en <a href="/es/wiki/black-holes">Agujeros negros</a>; la recompensa, en <a href="/es/wiki/prestige">Prestigio</a>.</p>`,
      related: ["planets", "attacking", "black-holes", "prestige", "cosmetics"],
    },
    {
      page: "planets",
      slug: "planets",
      nav: "Planetas",
      title: "Planetas, producción y mejoras" + SUFFIX,
      description:
        "Cómo funcionan los planetas en Swarm MMO: sondas por minuto, niveles de planeta, coste de las mejoras y por qué no hay límite de capacidad.",
      heading: "Planetas",
      body: `
<p>Cada planeta que tienes produce una sonda por minuto y por nivel: uno de <b>nivel 1</b> produce 1 y uno de <b>nivel 10</b>, diez. No hay <b>límite de capacidad</b> y las sondas no se pierden con el tiempo, así que un planeta puede quedarse sobre un montón todo lo que lo dejes.</p>
<p>El número grande de un planeta son sus sondas. Su nivel es el anillo de ${b.maxPlanetLevel} segmentos justo fuera del borde, rellenado en sentido horario desde arriba; cuando una mejora es asequible, el siguiente segmento pulsa. Un planeta con <b>Automejora</b> lleva una pequeña insignia de chevrón en el anillo. Un planeta tuyo sin relé que no tiene Automejora o ya está en el nivel máximo lleva una pequeña insignia de pausa.</p>
<h2>Mejorar</h2>
<p>Haz clic en uno de tus planetas para ver su información o mejorarlo. Una mejora cuesta <b>${b.upgradeCostPerLevel} &times; nivel&sup2; sondas</b>, contado desde el nivel que dejas:</p>
<ul>
<li>${b.upgradeToLevel2} sondas para el nivel 2</li>
<li>${b.upgradeToLevel3} sondas para el nivel 3</li>
<li>${b.upgradeToLevel4} sondas para el nivel 4, y así hasta el nivel ${b.maxPlanetLevel}</li>
</ul>
<p>Una mejora suma 1 sonda por minuto, así que tarda en amortizarse tantos minutos como sondas costó: ${b.upgradeToLevel2} minutos para el nivel 2, ${b.upgradeToLevel4} para el nivel 4. Mejora los planetas que esperes mantener y gasta el resto en expandirte.</p>
<p>Activa <b>Automejora</b> en el menú del planeta y se mejorará solo en cuanto pueda pagarlo (véase <a href="/es/wiki/automation">Automatización</a>). Arrastrar desde otro de tus planetas con <b>C</b> pulsado envía justo las sondas que a este le faltan para su próximo nivel; con Automejora activada, la mejora se aplica en cuanto aterriza el enjambre.</p>
<p>Bajo el precio de la mejora, el menú del planeta muestra cuántos minutos faltan, más o menos, para que el planeta pueda pagarla a su ritmo actual.</p>
<p>La excepción es un <a href="/es/wiki/meteorites">meteorito</a>. No produce nada y no se puede mejorar.</p>`,
      related: ["getting-started", "attacking", "meteorites", "automation", "notifications"],
    },
    {
      page: "meteorites",
      slug: "meteorites",
      nav: "Meteoritos",
      title: "Meteoritos y créditos gratis" + SUFFIX,
      description:
        "Los meteoritos son cuerpos temporales en Swarm MMO. Mantén uno la hora que dura y paga 1 crédito, una de las tres formas de ganar créditos sin comprarlos.",
      heading: "Meteoritos",
      lead: "Cuerpos temporales que pagan un crédito a quien los tenga al final.",
      body: `
<p>En cada galaxia cae un meteorito sobre una casilla vacía cada <b>${b.meteoriteSpawnMinutes} minutos</b> y dura <b>1 hora</b>. Si lo tienes cuando acaba la hora, cobras <b>${b.meteoriteReward} crédito</b>.</p>
<p>Se dibuja como una roca irregular en ámbar. Su hora son doce segmentos de cinco minutos a su alrededor que se vacían mientras corre el tiempo, con el tiempo restante escrito debajo.</p>
<h2>Tomar uno</h2>
<p>Un meteorito empieza sin dueño y se toma como cualquier otro planeta (véase <a href="/es/wiki/attacking">Ataque y captura</a>). Lo que cuesta depende de dónde haya caído: los de la mitad exterior de una galaxia tienen <b>de ${b.neutralProbeRimMin} a ${b.neutralProbeRimMax} sondas</b>, y la guarnición sube hacia el centro, hasta <b>${b.neutralProbeCoreMin} a ${b.neutralProbeCoreMax} sondas</b> en el núcleo. La mayoría cae en la mitad exterior.</p>
<p>Durante su hora no tiene nivel y no produce <b>ninguna sonda</b>, así que su guarnición solo cambia cuando llegan o salen enjambres. No se puede mejorar, y una <a href="/es/wiki/automation">automatización</a> no puede apuntarle, porque desaparecería antes de la hora. Toma los meteoritos a mano.</p>
<h2>El pago</h2>
<p>Quien tenga el meteorito al acabar la hora cobra el crédito, y desaparece. Uno que nadie tomó, o que volvió a quedarse sin dueño, no paga nada. Las sondas que tenga encima se pierden con él, y los enjambres que sigan de camino también.</p>
<p>Los meteoritos son la forma constante de conseguir créditos sin comprarlos, y funcionan con una cuenta de invitado. Las demás fuentes gratuitas están en <a href="/es/wiki/cosmetics">Créditos y skins</a>.</p>`,
      related: ["planets", "attacking", "cosmetics"],
    },
    {
      page: "attacking",
      slug: "attacking",
      nav: "Ataque y captura",
      title: "Ataque, captura y velocidad del enjambre" + SUFFIX,
      description:
        "El combate en Swarm MMO: lanza enjambres, toma planetas enemigos y sin dueño, y usa la posición de salida para controlar la velocidad del enjambre.",
      heading: "Ataque y captura",
      body: `
<p>Arrastra desde tu planeta hasta un objetivo y suelta para abrir el dial de envío y elegir cuántas sondas envías. Mientras arrastras, el cursor muestra el <b>tiempo de viaje</b>. Dentro de tu galaxia llega hasta la última sonda, así que <b>no hay pérdidas por el camino</b>.</p>
<h2>Captura</h2>
<p>Tus sondas pelean con los defensores al llegar. Si al final te quedan más sondas, el planeta es tuyo. El empate va para el defensor, así que tomar un planeta exige la guarnición más una. Las sondas enviadas a tus propios planetas, o a los de un aliado, los <b>refuerzan</b>.</p>
<p>Lo que hay que superar es la guarnición <b>al llegar</b>, no la que ves al lanzar. Un defensor de nivel ${b.maxPlanetLevel} suma ${b.maxPlanetOutput} sondas por minuto todo el tiempo que tu enjambre está en vuelo, y <a href="/es/wiki/energy-and-tech">Defensa</a> puede hacer que una guarnición cuente hasta &times;${b.techMaxMult.defence}.</p>
<p>El dial de envío hace esa cuenta por ti. Arrastra desde un solo planeta hasta el objetivo y suelta, y el dial se abre justo en el número necesario para <b>conquistarlo</b>, con el crecimiento, la Defensa y tu propio Asalto incluidos, así que tomar un planeta es arrastrar hasta el objetivo y luego pulsar <b>Enviar</b>. El centro del anillo muestra cuántas sondas salen. Una barra dice con palabras lo que haría el envío, por ejemplo «Lo toma, 3 llegan en 0:15» o «No basta, envía al menos 12», sobre los botones <b>Cancelar</b>, <b>Repetir</b> y <b>Enviar</b>. Arrastrar sobre el anillo solo reapunta el dial; soltar no lanza nada, y nada sale hasta que pulsas Enviar o Intro. Mantén <b>C</b> pulsada durante el arrastre para enviar esa misma cantidad al instante, sin abrir el dial. En un planeta propio, o en uno de un aliado, no hay nada que conquistar, así que el dial se abre con el mismo tipo de marca, y C envía de la misma forma, pero por justo lo que le falta para su próximo nivel.</p>
<p>La marca solo se dibuja para un origen. Varios enjambres llegan como peleas distintas, y <a href="/es/wiki/energy-and-tech">Resistencia</a> le devuelve al defensor parte de sus pérdidas tras cada una, así que un ataque en grupo no tiene una cifra única a la que apuntar.</p>
<p>Un impacto envía un anillo hacia fuera desde el cuerpo en el color del atacante, y los refuerzos al llegar envían un anillo hacia dentro. En ambos casos el número llegado sube flotando un momento. El contorno de un cuerpo capturado se redibuja en el color del nuevo dueño, barriendo desde el lado por el que entró el enjambre.</p>
<p>Cuando un enjambre enemigo vuela hacia un planeta, sol, base o agujero negro tuyo o de un miembro del clan, ese cuerpo lleva un anillo de cuenta atrás en el color del atacante que se vacía hasta que el enjambre aterriza, con el tiempo restante al lado. Se ve con cualquier zoom y se mantiene con <b>Líneas</b> en <b>Ocultas</b>.</p>
<h2>La velocidad depende de desde dónde lanzas</h2>
<p>La velocidad del enjambre depende de <b>desde dónde sale</b>, no de cuántas sondas lleva. Los enjambres lanzados cerca del borde de una galaxia van hasta <b>4&times;</b> la velocidad base, y los que salen del centro a tan solo <b>&frac14;&times;</b>. Un enjambre lento le da más tiempo de reacción al defensor.</p>
<p>Las sondas lanzadas desde un planeta al mismo objetivo pocos segundos después de un enjambre anterior, mientras ese enjambre sigue en vuelo, se unen a él y llegan con él en lugar de formar un enjambre nuevo.</p>
<h2>Atacar otra galaxia</h2>
<p>Una galaxia nueva normalmente es <b>inalcanzable</b> durante sus primeros ${b.gracePeriodDays} días. Todo lanzamiento hacia ella desde fuera se rechaza, y son las galaxias donde aparecen los jugadores nuevos. Su agujero negro cuenta el tiempo restante, y la galaxia aparece rodeada en el mapa. Después de eso, el mismo lugar muestra el peaje de frontera actual, que baja hacia el 0% conforme la galaxia envejece. Una galaxia deja de aceptar jugadores nuevos en cuanto se abre su frontera.</p>
<p>Siempre hay algo que atacar. Cuando todas las galaxias con sitio libre siguen protegidas, se crea una galaxia sin frontera alguna: sin protección, y sin peaje a ninguna edad, así que un enjambre llega a plena fuerza venga de donde venga. Nadie aparece en ella. Toma su agujero negro y se abre otra galaxia en otro sitio, y la que tomaste conserva su frontera abierta para siempre.</p>
<p>Después de eso, al cruzar la frontera se destruye parte del enjambre. El peaje empieza en el 100% y baja un ${b.borderTollDecayPctPerDay}% al día conforme la galaxia envejece, hasta llegar al 0% en el día ${b.borderTollOpenDays}.</p>
<table>
<thead><tr><th>Edad de la galaxia</th><th>Enjambre perdido en la frontera</th></tr></thead>
<tbody>
${b.borderToll.map((row) => `<tr><td>${row.age}d</td><td>${row.loss}%</td></tr>`).join("\n")}
</tbody>
</table>
<p>El peaje vale igual para sondas, supersondas y megasondas, y para las automatizaciones cada vez que disparan. El dial de envío te muestra la cifra actual antes de enviar.</p>
<p>Como la frontera se cobra antes de la conversión de llegada, el ataque más pequeño que aterriza algo sube con el peaje. El primer día que se abre una frontera, con un 90% perdido, una supersonda cuesta <b>${b.superProbeCostFirstDayOpen} sondas</b> y una megasonda <b>${b.megaProbeCostFirstDayOpen} supersondas</b>. Los envíos menores se rechazan en vez de aceptarse y perderse.</p>
<p>Por encima de ese mínimo no se desperdicia nada: el envío se recorta a lo que se convierte, así que ${b.trimExampleSend} sondas enviadas a un sol de tu galaxia salen como ${b.trimExampleDelivered} y el planeta se queda con ${b.trimExampleKept}.</p>`,
      related: ["planets", "meteorites", "suns", "strategy", "notifications"],
    },
    {
      page: "bases",
      slug: "bases",
      nav: "Bases",
      title: "Bases: módulos, energía y defensa" + SUFFIX,
      description:
        "Las bases de Swarm MMO se levantan arrastrando desde un planeta a una celda vacía y tienen un ranura de módulo por nivel. Sobreviven al colapso de la galaxia.",
      heading: "Bases",
      lead: "Una base es el único cuerpo que se construye en vez de encontrarse. Tiene una ranura de módulo por nivel, para llenar con una fuente de energía, un radio para efectos de campo, lanzamientos o una guarnición más dura. No pertenece a ninguna galaxia y sigue en pie cuando la galaxia que la rodea es destruida.",
      body: `
<h2>Levantar una</h2>
<p>Arrastra desde uno de tus planetas hasta una casilla vacía. Eso levanta una base de nivel 1 que es tuya desde el principio, sin ninguna supersonda de guarnición. Levantarla no cuesta nada y no envía nada.</p>
<p>En una galaxia que todavía está en su periodo de gracia solo puedes levantar una base si tienes un planeta en ella.</p>
<p>Una base vacía está <b>inactiva</b>: no consume nada, no paga nada y sus efectos de campo no hacen nada. Sigue inactiva hasta que le envíes supersondas. Mientras esté vacía, cualquier ataque enemigo que llegue la toma, así que conviene abastecer enseguida una base levantada al alcance de un enemigo.</p>
<p>Solo puedes tener una base inactiva a la vez. El hueco se libera cuando abasteces la base, cuando alguien la toma, cuando la abandonas desde su menú de anillo o cuando caduca: una base que sigue vacía durante ${b.baseDormantExpiryHours} horas se elimina.</p>
<p>Mientras siga en pie, nada más se coloca jamás en su casilla: ni un planeta ni un sol que genere la galaxia, ni un meteorito.</p>
<h2>Mantenimiento</h2>
<p>Una base abastecida consume <b>su nivel en supersondas cada minuto</b>, tenga lo que tenga construido: ${b.baseMaxUpkeep} por minuto en el nivel ${b.maxPlanetLevel}. Las tecnologías de sondas no se aplican a una base; las cuatro <a href="/es/wiki/energy-and-tech">tecnologías de base</a> sí.</p>
<h2>Ranuras y módulos</h2>
<p>Una base tiene <b>una ranura de módulo por nivel</b>, hasta ${b.maxPlanetLevel}. Se levanta sin nada construido. Los módulos vienen en cuatro líneas de tres pasos cada una y se construye a lo largo de cada una, un paso cada vez. El número de ranuras de un paso es su total: pasar de Refinería a Generador usa una ranura más, no dos. Cada paso conserva todo lo que hacía el anterior.</p>
<table>
<thead><tr><th>Línea</th><th>Paso</th><th>Ranuras</th><th>Se abre en</th><th>Efecto</th></tr></thead>
<tbody>
<tr><td rowspan="3">Energía</td><td>Refinería</td><td>${b.energyStepSlots[0]}</td><td>Conversión ${b.techNeedStart}</td><td>${b.energyStepPerMin[0]} de energía por minuto</td></tr>
<tr><td>Generador</td><td>${b.energyStepSlots[1]}</td><td>Terraformación ${b.techNeedStep}</td><td>${b.energyStepPerMin[1]} de energía por minuto</td></tr>
<tr><td>Reactor</td><td>${b.energyStepSlots[2]}</td><td>Refinado ${b.techNeedThird}</td><td>${b.energyStepPerMin[2]} de energía por minuto</td></tr>
<tr><td rowspan="3">Radio</td><td>Baliza</td><td>${b.radiusStepSlots[0]}</td><td>Asalto ${b.techNeedStart}</td><td>Los efectos de campo alcanzan ${b.radiusStepRadius[0]}</td></tr>
<tr><td>Matriz</td><td>${b.radiusStepSlots[1]}</td><td>Rescate ${b.techNeedStep}</td><td>Alcance ${b.radiusStepRadius[1]}</td></tr>
<tr><td>Proyector</td><td>${b.radiusStepSlots[2]}</td><td>Bombardeo ${b.techNeedThird}</td><td>Alcance ${b.radiusStepRadius[2]}</td></tr>
<tr><td rowspan="3">Lanzamiento</td><td>Astillero</td><td>${b.launchStepSlots[0]}</td><td>Velocidad ${b.techNeedStart}</td><td>Lanza supersondas contra soles y agujeros negros</td></tr>
<tr><td>Puerta de salto</td><td>${b.launchStepSlots[1]}</td><td>Navegación ${b.techNeedStep}</td><td>Los lanzamientos pueden saltar por cualquier Puerta de salto amiga</td></tr>
<tr><td>Ancla</td><td>${b.launchStepSlots[2]}</td><td>Exprés ${b.techNeedThird}</td><td>Una Puerta de salto; los saltos que salen por aquí pierden un ${b.anchorLossPct}% en vez de un ${b.warpGateLossPct}%</td></tr>
<tr><td rowspan="3">Defensa</td><td>Bastión</td><td>${b.defenceStepSlots[0]}</td><td>Defensa ${b.techNeedStart}</td><td>La guarnición cuenta &times;${b.defenceStepMult[0]} contra atacantes</td></tr>
<tr><td>Ciudadela</td><td>${b.defenceStepSlots[1]}</td><td>Resistencia ${b.techNeedStep}</td><td>La guarnición cuenta &times;${b.defenceStepMult[1]} contra atacantes</td></tr>
<tr><td>Fortaleza</td><td>${b.defenceStepSlots[2]}</td><td>Murallas ${b.techNeedThird}</td><td>La guarnición cuenta &times;${b.defenceStepMult[2]} contra atacantes</td></tr>
</tbody>
</table>
<p>La energía se paga cada minuto, y solo mientras la base está abastecida. Un Reactor cabe en una base de nivel ${b.energyStepSlots[2]}. La línea de Radio fija hasta dónde llegan los <a href="/es/wiki/energy-and-tech">efectos de campo</a> de la base, hasta ${b.baseRadiusMax} con un Proyector. Una base sin nada en la línea de Radio no puede llevar ningún efecto de campo. Un efecto de campo ocupa ${b.fieldHelperSlots} ranuras si te ayuda y ${b.fieldHinderSlots} si perjudica a los enemigos, además de las líneas. La línea de lanzamiento solo se puede construir en una base abastecida.</p>
<p>Un paso solo se puede construir cuando tu árbol tecnológico lo ha abierto, en la columna de arriba. Construir el primer paso de una línea, o mejorar al siguiente, no cuesta nada, pero es permanente: un módulo nunca se puede quitar ni rebajar. Un módulo construido se queda aunque su dueño no haya alcanzado el nivel que lo abre, pero no hace nada hasta que lo alcance. Eso incluye una base capturada o cedida, y la tuya tras reiniciar la tecnología. Una base neutral no tiene dueño, así que ninguno de sus módulos funciona. Para empezar de cero, abandona la base y levanta una nueva.</p>
<p><b>Astillero.</b> Una base con Astillero lanza supersondas contra soles y agujeros negros como lo hace un sol: arrastra desde la base hasta el objetivo para abrir el dial de envío, o selecciona la base y haz clic en el objetivo. En el vacío entre galaxias sus enjambres viajan a velocidad de borde y pagan el peaje de frontera de la galaxia de destino. <b>Exprés</b> los hace más rápidos.</p>
<p><b>Puerta de salto.</b> Cada Puerta de salto abastecida que sea tuya o de un aliado de clan forma parte de una sola red. Al lanzar desde una puerta propia, el dial de envío tiene un selector <b>Saltar por</b> con las puertas amigas abastecidas. Empieza en la más cercana al objetivo, o en ninguna si tu propia puerta está más cerca. Un salto destruye el <b>${b.warpGateLossPct}%</b> de la carga, o el ${b.anchorLossPct}% cuando la puerta de salida tiene un Ancla, y después paga el peaje de frontera habitual desde la galaxia de la puerta de origen hasta la galaxia de la puerta de salida. El resto sale de la puerta de salida al instante y sigue a la velocidad de esa puerta, pagando el peaje de frontera desde la galaxia de la puerta de salida hasta el objetivo, así que un lanzamiento que cruza dos fronteras de este modo paga dos peajes. Una puerta de origen en el espacio profundo paga el peaje completo de la galaxia de salida; una puerta de salida en el espacio profundo no cruza ninguna frontera. No se puede saltar a una galaxia con un peaje del 100%, por ejemplo una en periodo de gracia, y sus puertas no aparecen en la lista. Los saltos entre puertas de la misma galaxia solo cuestan la pérdida. El enjambre sigue siendo tuyo y nunca se une a la guarnición de la puerta de salida, y usar la puerta de un aliado no le cuesta nada. Si caes sobre una puerta amiga, lo que queda tras la pérdida y el peaje entra directo en su guarnición; así se mueven las supersondas entre tus propias puertas o hacia un aliado. Una Puerta de salto necesita una base de nivel ${b.launchStepSlots[1]} como mínimo, un Ancla una de nivel ${b.launchStepSlots[2]}.</p>
<p>Una base que ya estaba en pie donde se formó una galaxia nueva no cuenta como dentro de ella. Los lanzamientos de esa base hacia esa galaxia, con Astillero o con un salto de Puerta de salto, pagan el peaje de frontera de la galaxia como cualquier lanzamiento desde fuera, así que se rechazan mientras la galaxia está en periodo de gracia. Una base levantada dentro de una galaxia que ya existe cuenta como dentro de ella.</p>
<p>Las bases levantadas antes de los módulos conservan las reglas anteriores, con energía según el nivel y un radio igual al nivel, hasta que su dueño construya el primer módulo. Eso pasa la base a las reglas de módulos con todas las ranuras vacías, y el panel de construcción lo indica.</p>
<h2>En el mapa</h2>
<p>Cada línea de módulos se dibuja en su propio lado del hexágono de la base como bloques simples, uno por paso construido: la energía en las esquinas izquierda y derecha, el radio arriba, el lanzamiento debajo (la Puerta de salto añade un anillo bajo él) y la defensa en los cuatro bordes inclinados. Una base sin nada construido, o que aún usa las reglas anteriores, es un hexágono desnudo. Una fila de diez cuadrados pequeños bajo el número de supersondas muestra las ranuras: los cuadrados rellenos son ranuras usadas, los de contorno están libres y los tenues son ranuras por encima de su nivel actual. Una base inactiva o neutral conserva su contorno discontinuo y sus módulos atenuados.</p>
<p>En el mapa alejado, una base es un hexágono relleno, o hueco si está inactiva o es neutral.</p>
<h2>Mejorar</h2>
<p>Un nivel cuesta <b>100 &times; nivel&sup2; supersondas</b>, tomadas de la propia guarnición de la base: ${b.baseUpgradeFirstStep} el primero, ${b.baseUpgradeLastStep} el último, ${b.baseUpgradeTotal} la subida entera, o unas <b>${b.baseFinishedProbes} sondas</b>. Cada nivel añade una ranura de módulo. Construir módulos no cuesta nada.</p>
<h2>Agotarse</h2>
<p>Cuando a una base se le acaban las supersondas, vuelve a quedar inactiva. Conserva su nivel y todo lo construido en ella, y el refuerzo que ya iba de camino hacia ella igual llega. Una base vacía se toma con facilidad, así que mantenla abastecida. Cuando lleva vacía <b>${b.baseDormantExpiryHours} horas</b> se elimina y recibes una entrada en el registro; abastecerla reinicia el contador.</p>
<p><b>Abandonar</b> en el menú de anillo de la base pide confirmación. Una base vacía libera al instante tu hueco de base inactiva y se elimina, y su casilla queda libre. Una base abastecida pasa a ser neutral: pierdes sus supersondas, no paga a nadie y se elimina cuando se queda sin ellas. Una base hacia la que vuelan enjambres permanece en su casilla, vacía y neutral, hasta que lleguen; el primero en aterrizar la toma con sus supersondas, y cuando ya no vuela nada hacia ella se elimina.</p>
<p>Si reinicias, tus bases quedan liberadas. Una base que no pertenece a nadie se agota y desaparece en cuanto queda vacía.</p>
<h2>Abastecer una</h2>
<p>Envíale sondas desde un planeta, igual que refuerzas cualquier otra cosa; se convierten a ${b.superProbeCost} sondas por supersonda al llegar. Apunta hacia ella la automatización de sondas de un planeta y ese planeta la mantendrá abastecida.</p>
<h2>Relés de base</h2>
<p>Cualquier base abastecida puede enviar supersondas a una de tus bases o a la de un aliado de clan, a mano o con un relé. Arrastra desde la base hasta la base de destino; se abre el dial de envío, y su botón <b>Repetir</b> fija un relé que dispara cuando la guarnición llega al umbral que elijas. No hace falta Astillero. El enjambre viaja como un lanzamiento de Astillero, a velocidad de borde en el vacío y pagando peajes de frontera, y Exprés se aplica. El relé se borra cuando la base es capturada o cedida. Llegar a un sol o a un agujero negro sigue exigiendo un Astillero.</p>`,
      related: ["planets", "suns", "attacking", "energy-and-tech", "automation"],
    },
    {
      page: "suns",
      slug: "suns",
      nav: "Soles",
      title: "Soles y supersondas" + SUFFIX,
      description:
        "Los soles son los objetivos que generan energía en Swarm MMO. Tómalos con supersondas, defiéndelos y reparte refuerzos entre ellos.",
      heading: "Soles",
      lead: "Los soles producen la energía que paga la tecnología. Se dibujan como un disco relleno en el color de su dueño con rayos alrededor; el círculo tenue de borde discontinuo que lo rodea es su radio, que solo usan los filtros de ubicación del Centro de mando.",
      body: `
<h2>Tomar un sol</h2>
<p>Arrastra desde uno de tus planetas hasta un sol y elige cuántas sondas envías. Al llegar, cada <b>${b.superProbeCost} sondas se convierten en 1 supersonda</b>, y el envío se recorta a un número entero de ellas, así que un ataque necesita al menos ${b.superProbeCost} sondas. Las supersondas pelean con la guarnición del sol; si ganas, el sol es tuyo junto con su renta de energía.</p>
<p>Dos cosas mueven ese precio. La tecnología <a href="/es/wiki/energy-and-tech">Conversión</a> abarata la supersonda. Atacar cruzando una frontera la encarece, hasta ${b.superProbeCostFirstDayOpen} sondas justo cuando se abre la frontera (véase <a href="/es/wiki/attacking">Ataque y captura</a>).</p>
<h2>Mantener un sol</h2>
<p>Los soles no producen supersondas por su cuenta, así que la guarnición de un sol es solo lo que le hayas enviado. Cada ataque la desgasta, y un sol en disputa cambia de manos tras varios ataques. Tomarlo siempre exige más supersondas de las que tiene, sea cual sea tu nivel de <a href="/es/wiki/energy-and-tech">Asalto</a>: un sol pelea sin tecnología en ningún bando.</p>
<h2>Enjambres de sol</h2>
<p>Arrastra de un sol tuyo a otro para pasar supersondas entre ellos; así se mantiene abastecido un frente. Viajan como enjambres normales, a una velocidad que depende de dónde esté el sol de origen dentro de su galaxia, y pelean al llegar. Cruzando una frontera pagan el mismo peaje que todo lo demás.</p>`,
      related: ["energy-and-tech", "black-holes", "prestige", "attacking", "notifications"],
    },
    {
      page: "black-holes",
      slug: "black-holes",
      nav: "Agujeros negros",
      title: "Agujeros negros y prestigio" + SUFFIX,
      description:
        "El agujero negro del centro de una galaxia es el final de partida de Swarm MMO. Conquista sus soles, acumula megasondas y colápsalo para ganar prestigio.",
      heading: "Agujeros negros y prestigio",
      lead: "En el centro de cada galaxia hay un agujero negro. Colapsar uno es el final de partida, y destruye la galaxia que conquistaste para llegar hasta él.",
      body: `
<p>Un agujero negro se dibuja como un disco negro con un anillo de color, rodeado de anillos discontinuos que caen hacia dentro, y se sigue viendo por mucho que te alejes. Empieza sin dueño y tiene una guarnición de <b>megasondas</b>. Si lo posees, nombrarlo (véase <a href="/es/wiki/cosmetics">Créditos y skins</a>) también pone nombre a su galaxia, que se muestra en el disco de la galaxia en la vista más alejada.</p>
<p>Mientras no se pueda lanzar nada hacia su galaxia desde fuera, el tiempo restante aparece bajo el recuento de la guarnición, y la galaxia aparece rodeada incluso alejándote lo bastante como para que dejen de dibujarse los cuerpos individuales. Eso dura ${b.gracePeriodDays} días en una galaxia que nace protegida; después, ese mismo lugar muestra en su lugar el peaje de frontera actual, que baja hasta el 0% conforme la galaxia envejece (ver <a href="/es/wiki/attacking">Ataque y captura</a>). Una galaxia creada sin frontera no tiene ni el anillo ni la cuenta atrás, y su etiqueta empieza directamente en la espera de la inestabilidad. El agujero negro de una galaxia protegida tiene además, a cierta distancia, un anillo cian discontinuo.</p>
<p>En cuanto el peaje llega al 0%, la etiqueta pasa a contar el tiempo que falta para la inestabilidad, y después hasta el momento en que se agota la guarnición. Esa última cuenta aparece en ámbar, y en la vista más alejada una galaxia inestable se ve rodeada en ámbar. Sea cual sea de las tres la que muestre la etiqueta, a ese nivel de zoom también aparece en el centro del disco de la galaxia, donde el agujero negro ya no se dibuja. Un agujero negro inestable se vuelve ámbar, sus anillos caen más rápido y su anillo exterior se rompe en trozos. Cuando una galaxia colapsa, los anillos se precipitan hacia dentro y el agujero negro se cierra; un colapso ganador envía un anillo blanco hacia fuera.</p>
<h2>Atacar</h2>
<p>Solo los soles y las bases con <a href="/es/wiki/bases">Astillero</a> pueden atacar un agujero negro. Arrastra desde uno de tus <b>soles</b> o astilleros y, al llegar, cada <b>${b.megaProbeCost} supersondas se convierten en 1 megasonda</b>, así que un ataque necesita al menos ${b.megaProbeCost} supersondas. Supera la guarnición y el agujero negro es tuyo.</p>
<p>Puedes atacar el agujero negro de cualquier galaxia, incluso desde otra, donde el peaje de frontera sube el mínimo hasta <b>${b.megaProbeCostFirstDayOpen} supersondas</b> justo cuando se abre la frontera.</p>
<h2>Colapsar</h2>
<p>Un colapso exige tres cosas a la vez:</p>
<ul>
<li>El agujero negro es tuyo.</li>
<li>Hay <b>${b.collapseThreshold} megasondas</b> de guarnición en él, es decir, ${b.collapseThresholdSuperProbes} supersondas o ${b.collapseThresholdProbes} sondas. Las megasondas solo salen de supersondas enviadas desde un sol o un Astillero, que al llegar se convierten a razón de ${b.megaProbeCost} por 1. Cada ataque enemigo desgasta la guarnición.</li>
<li>Tú y tus aliados de clan controlan el <b>${b.collapseSunControlPct}% de los soles de la galaxia</b>. Los soles de otros jugadores y los que no tienen dueño cuentan en tu contra.</li>
</ul>
<p>El menú del agujero negro lista estos requisitos y cuánto te falta para cada uno. Lo ve cualquier jugador que lo abra, no solo el dueño. Cuando se cumplen los tres, elige <b>Colapsar</b>; confirmarlo exige marcar la casilla <b>Entiendo que esto no se puede deshacer</b>.</p>
<h2>Lo que paga un colapso</h2>
<p>Un nivel de <a href="/es/wiki/prestige">prestigio</a> y nada más: ni energía ni créditos. Cada nivel suma de forma permanente 1 energía por minuto a cada sol tuyo, en cualquier punto del universo. Cada aliado de clan que tenga al menos un sol en la galaxia gana también un nivel, uno cada uno sin importar cuántos soles tuviera. El prestigio se conserva tras reiniciar o ser eliminado.</p>
<h2>Lo que destruye un colapso</h2>
<p>La galaxia entera: cada planeta con su nombre y sus automatizaciones, sus meteoritos, cada sol y el propio agujero negro junto con su guarnición de ${b.collapseThreshold} o más megasondas. También se eliminan las automatizaciones de otros lugares que apuntan a un cuerpo de la galaxia. Como hacía falta conquistar la galaxia para poder colapsarla, la mayor parte es tuya, y tu renta baja hasta que reconstruyas. La tecnología, la energía, los créditos, los clanes y el prestigio no se tocan.</p>
<h2>Inestabilidad</h2>
<p>${b.instabilityDays} días después de crearse una galaxia, su agujero negro se vuelve <b>inestable</b> y empieza a consumir su propia guarnición: ${b.consumptionStartPerDay} megasonda al día al principio, duplicándose cada día.</p>
<table>
<thead><tr><th>Días inestable</th><th>Megasondas por día</th><th>Sondas por día</th><th>Consumido hasta ahora</th></tr></thead>
<tbody>
${b.blackHoleConsumption.map((row) => `<tr><td>${row.days}</td><td>${row.ratePerDay}</td><td>${row.rateProbes}</td><td>${row.total}</td></tr>`).join("\n")}
</tbody>
</table>
<p>Una megasonda son ${b.probesPerMegaprobe} sondas, dos conversiones de profundidad, así que la columna de sondas por día es la que se compara con lo que producen tus planetas.</p>
<p>Si la guarnición llega a 0, la galaxia colapsa igual que en un colapso provocado por un jugador, con cada planeta y sol destruido, salvo que a nadie se le da un nivel de prestigio.</p>
<p>El agujero negro tiene que ser tuyo para alimentarlo: una llegada hostil resta de la guarnición en vez de sumar. Tener una galaxia significa tener su agujero negro.</p>
<p>Haz clic en un agujero negro que sea tuyo y el menú indica el tiempo que le queda a la guarnición, las próximas megasondas que se le restan y cuándo, y lo que se lleva el día siguiente, que es la cifra que un suministro tiene que igualar para mantener la guarnición.</p>
<p>Una galaxia que nadie guarnece desaparece el día ${b.instabilityDays}. Una que se mantiene activamente dura cerca de un mes, y guarnecerla más apenas aporta nada: la tasa se duplica cada día, así que cuadruplicar tu producción solo retrasa el día en que cae unos dos días. Cada planeta del disco al nivel máximo llega al día ${b.fullDiskLifetimeDays}.</p>
<p>Una reserva de ${b.collapseThreshold} megasondas, como la que exige un colapso con recompensa, aguanta sola cerca de ${b.collapseThresholdDaysAtOnset} días, sin que nada más la alimente.</p>
<p>Aparecen galaxias nuevas a medida que las existentes se llenan, y una galaxia que termina de cualquiera de las dos formas libera su sitio.</p>
<p>Una galaxia creada sin frontera envejece con el mismo reloj que cualquier otra, así que también se vuelve inestable en el día ${b.instabilityDays}. Cuando desaparece, otra galaxia abierta ocupa su lugar.</p>`,
      related: ["prestige", "suns", "energy-and-tech", "clans", "notifications"],
    },
    {
      page: "prestige",
      slug: "prestige",
      nav: "Prestigio",
      title: "Prestigio: energía permanente" + SUFFIX,
      description:
        "Cómo funciona el prestigio en Swarm MMO: cada galaxia que colapsa tu clan suma 1 energía por minuto a cada sol que tengas, en todo el universo, para siempre.",
      heading: "Prestigio",
      lead: "El prestigio es todo lo que paga un colapso de galaxia. Sube la energía que produce cada sol tuyo, de forma permanente y en todas partes.",
      body: `
<p>Ganas un nivel de prestigio cada vez que colapsas un <a href="/es/wiki/black-holes">agujero negro</a>, o cuando un aliado de clan colapsa uno en una galaxia donde tengas un sol. Un sol pasa entonces a producirte <b>1 + tu nivel de prestigio</b> de energía por minuto: 1 antes del primer colapso, 2 después, 3 tras el segundo. No hay tope de niveles, y el bono se aplica a todos los soles que tengas, no solo a los de la galaxia que colapsó.</p>
<table>
<thead><tr><th>Prestigio</th><th>Energía por sol y minuto</th><th>Renta con ${b.prestigeSampleSuns} soles</th></tr></thead>
<tbody>
${b.prestigeIncome.map((row) => `<tr><td>${row.level}</td><td>${row.perSun}</td><td>${row.income} / min</td></tr>`).join("\n")}
</tbody>
</table>
<h2>Conseguir un nivel</h2>
<p>Un colapso exige que el agujero negro sea tuyo con <b>${b.collapseThreshold} megasondas</b> de guarnición, y que tú o un aliado de clan controlen el ${b.collapseSunControlPct}% de los soles de la galaxia. Los tres requisitos están en <a href="/es/wiki/black-holes">Agujeros negros</a>. Ganas el nivel aunque no tuvieras ningún sol allí, porque el agujero negro era tuyo.</p>
<h2>Lo que cuesta un colapso</h2>
<p>El colapso borra la galaxia: todos sus planetas y soles, los tuyos incluidos, junto con sus automatizaciones, y el agujero negro con su guarnición. Lo que tengas en otras galaxias queda intacto, y nadie sale del juego. Si te deja sin nada, aparece un aviso que ofrece <b>Empezar de nuevo</b> para un sistema natal nuevo. Reconstruye en su lugar desde lo que tengas en otra parte, o usa <b>Empezar de nuevo</b> en el panel de cuenta cuando quieras.</p>
<p>Una galaxia también puede colapsar sola: ${b.instabilityDays} días después de crearse, su agujero negro se vuelve inestable y empieza a consumir su propia guarnición. Si esa guarnición se agota, la galaxia colapsa igual, pero sin pagar a nadie. Mantener una galaxia más allá del día ${b.instabilityDays} significa alimentar su agujero negro (véase <a href="/es/wiki/black-holes">Agujeros negros</a>).</p>
<p>El prestigio, tu saldo de energía, los niveles de tecnología, los créditos y las skins van con tu cuenta y sobreviven al colapso de todos modos.</p>
<p>Que salgas ganando depende de cuántos de tus soles estaban en esa galaxia. Con prestigio 0 el ritmo pasa de 1 a 2, así que puedes perder hasta <b>la mitad</b> de tus soles y seguir ganando más que antes. Con prestigio 1 el punto de equilibrio es un tercio, con prestigio 2 un cuarto, y se va estrechando. La producción de sondas se lleva el golpe peor, porque solo volver a expandirse recupera los planetas.</p>
<h2>Por qué siguen valiendo los niveles altos</h2>
<p>Cada nivel suma la misma energía por sol, así que el primer colapso duplica tu ritmo y el décimo añade un 10%. Lo que mantiene interesantes los niveles altos es el árbol tecnológico: subir una sola tecnología hasta el nivel ${b.maxTechLevel} cuesta ${b.techRunTotal} de energía (véase <a href="/es/wiki/energy-and-tech">Energía y tecnología</a>).</p>
<h2>Prestigio en un clan</h2>
<p>Los soles aliados cuentan para el requisito, así que un <a href="/es/wiki/clans">clan</a> puede conquistar una galaxia entre todos, y el nivel se reparte igual: todo el que tenga un sol en la galaxia cuando colapsa gana uno, además de quien fuera dueño del agujero negro. Un miembro que no tuviera nada allí no gana nada. Por eso repartir los soles del clan por la galaxia vale más que concentrarlos.</p>
<h2>Dónde se ve</h2>
<p>Tu nivel y el ritmo que sale de él están en el panel de <b>Tecnología</b>, al lado de tu saldo de energía. La ficha de otro jugador muestra <b>Galaxias colapsadas</b> en cuanto tiene una. La confirmación del colapso te dice el ritmo antes y después.</p>`,
      related: ["black-holes", "energy-and-tech", "clans", "suns"],
    },
    {
      page: "energy-and-tech",
      slug: "energy-and-tech",
      nav: "Energía y tecnología",
      title: "Energía y árbol tecnológico" + SUFFIX,
      description:
        "La energía es la moneda de investigación de Swarm MMO y sale de soles y bases. Gástala en un solo árbol: tecnologías de sondas, de bases y efectos de campo.",
      heading: "Energía y árbol tecnológico",
      body: `
<h2>Energía</h2>
<p>Los soles son la principal fuente de energía: cada sol tuyo suma <b>1 de energía por minuto</b> a tu saldo, que se ve en el panel de <b>Tecnología</b>. Colapsar el <a href="/es/wiki/black-holes">agujero negro</a> de una galaxia no paga energía directamente; lo que hace es subir ese ritmo de forma permanente en uno por sol (véase <a href="/es/wiki/prestige">Prestigio</a>). La energía nunca se comparte dentro de un clan.</p>
<p>Una <a href="/es/wiki/bases">base</a> con un módulo de energía es la otra fuente de energía: mientras está abastecida paga una tasa fija por minuto, no una tasa de prestigio. <b>Refinado</b> sube lo que pagan tus bases.</p>
<h2>El árbol</h2>
<p>El panel de <b>Tecnología</b> es un solo árbol que empieza en Construcción. De él salen cuatro cadenas, cada una con dos tecnologías de sondas seguidas de una tecnología de base. Más adentro, cada tecnología de base abre ocho <b>efectos de campo</b> y los pasos posteriores de las líneas de módulos de base. Cada tecnología llega al <b>nivel ${b.maxTechLevel}</b>, y puedes tenerlas todas: nada excluye nada. Arrastra el árbol para moverlo, y haz pellizco o usa la rueda para acercarlo.</p>
<table>
<thead><tr><th>Primera tecnología de sondas</th><th>Segunda tecnología de sondas</th><th>Tecnología de base</th></tr></thead>
<tbody>
<tr><td>Conversión</td><td>Terraformación</td><td>Refinado</td></tr>
<tr><td>Asalto</td><td>Rescate</td><td>Bombardeo</td></tr>
<tr><td>Defensa</td><td>Resistencia</td><td>Murallas</td></tr>
<tr><td>Velocidad</td><td>Navegación</td><td>Exprés</td></tr>
</tbody>
</table>
<p>El primer nivel de una tecnología necesita a su predecesora en un nivel mínimo. La primera tecnología de cada cadena necesita <b>Construcción ${b.techNeedStart}</b>, cada tecnología posterior de una cadena necesita el <b>nivel ${b.techNeedStep}</b> de la anterior, y un efecto de campo necesita el <b>nivel ${b.techNeedField}</b> de la tecnología de la que cuelga: la segunda tecnología de sonda de su cadena si ayuda, la tecnología de base si estorba. En cuanto tienes un nivel, la tecnología se queda abierta gastes lo que gastes.</p>
<h2>Tecnologías de sondas</h2>
<p>Las tecnologías de sondas funcionan en todos tus planetas y enjambres, estén donde estén. El radio de un sol o de una base no influye, y el sol o la base de un aliado no te da nada. Los valores son pequeños: Velocidad, Construcción, Defensa y Asalto llegan a &times;${b.techMaxMult.velocity} en el nivel ${b.maxTechLevel}, las demás al ${b.techMaxPct.toughness}%. Las bases y los soles pelean sin tecnología de sondas, de ambos lados.</p>
<ul>
<li><b>Construcción (+${b.techConstructionPct}%/nivel):</b> tus planetas producen sondas más deprisa.</li>
<li><b>Velocidad (+${b.techVelocityPct}%/nivel):</b> tus enjambres van más rápido, ya salgan de un planeta o de un sol.</li>
<li><b>Defensa (+${b.techDefencePct}%/nivel):</b> cuando atacan a tu planeta, su guarnición cuenta más. El <a href="/es/wiki/attacking">dial de envío</a> del atacante lee tu nivel y marca el requisito mayor, así que esto te compra sondas, no sorpresa.</li>
<li><b>Asalto (+${b.techAssaultPct}%/nivel):</b> las sondas cuentan más cuando tu enjambre ataca un planeta o un meteorito. El mismo <a href="/es/wiki/attacking">dial de envío</a> lee tu nivel y marca el requisito menor. Asalto y Defensa al mismo nivel se anulan exactamente. La guarnición de un sol pelea sin ninguna tecnología, ni la tuya ni la suya, así que tomarlo siempre exige más que su guarnición completa.</li>
<li><b>Resistencia (${b.techToughnessPct}%/nivel):</b> cuando tu planeta aguanta un ataque, esa parte de las sondas que habría perdido sobrevive. Contra una oleada de enjambres sueltos se acumula.</li>
<li><b>Rescate (${b.techSalvagePct}%/nivel):</b> cuando tu enjambre toma un planeta, esa parte de las sondas que gastó en romper la guarnición se suma a la nueva. Es la Resistencia del atacante, y salta en cada conquista en vez de solo cuando te atacan.</li>
<li><b>Navegación (${b.techNavigationPct}%/nivel):</b> tus enjambres pierden esa parte menos al pasar a otra galaxia. Una galaxia dentro de su periodo de gracia está cerrada, no cara, y ningún nivel la abre.</li>
<li><b>Terraformación (${b.techTerraformingPct}%/nivel):</b> tus planetas pagan esa parte menos por su siguiente nivel, así que en el nivel ${b.maxTechLevel} un planeta de nivel 1 cuesta ${b.upgradeToLevel2AtMaxTerraforming} sondas en vez de ${b.upgradeToLevel2}. Las automatizaciones también esperan el precio rebajado.</li>
<li><b>Conversión (${b.techConversionPct}%/nivel):</b> convertir supersondas cuesta menos, así que en el nivel ${b.maxTechLevel} una cuesta ${b.superProbeCostAtMaxConversion} sondas en vez de ${b.superProbeCost}. Las automatizaciones pagan el precio entero.</li>
</ul>
<h2>Tecnologías de base</h2>
<p>La última tecnología de cada cadena funciona solo en tus bases, y cada una suma ${b.techRefiningPct}% por nivel, &times;${b.techMaxMult.refining} en el nivel ${b.maxTechLevel}.</p>
<ul>
<li><b>Refinado:</b> tus bases pagan esa parte más de energía.</li>
<li><b>Bombardeo:</b> los enjambres lanzados desde tus bases cuentan más en combate.</li>
<li><b>Murallas:</b> las guarniciones de tus bases cuentan más al defender, además del multiplicador de la línea de Defensa.</li>
<li><b>Exprés:</b> los enjambres lanzados desde tus bases vuelan más rápido.</li>
</ul>
<h2>Efectos de campo</h2>
<p>Un efecto de campo se construye en una de tus <a href="/es/wiki/bases">bases</a> y actúa dentro de su radio. Necesita una base abastecida con un paso de Radio, ranuras libres suficientes (${b.fieldHelperSlots} para un auxiliar, ${b.fieldHinderSlots} para uno que perjudica) y al menos el nivel 1 de ese efecto de campo. Es permanente. El radio es lo que alcanza el paso de Radio: ${b.radiusStepRadius[0]}, ${b.radiusStepRadius[1]} o ${b.radiusStepRadius[2]} unidades de rejilla.</p>
<p>Un auxiliar actúa sobre tus planetas y enjambres. Uno que perjudica actúa sobre jugadores que no son tú ni tus aliados de clan; los cuerpos neutrales nunca se ven afectados. Hábitat, Despliegue, Búnker y Acelerador son auxiliares, y Sifón, Brecha, Escudo e Interdictor son los que perjudican y les corresponden.</p>
<table>
<thead><tr><th>Efecto de campo</th><th>Necesita</th><th>Dentro del radio</th></tr></thead>
<tbody>
<tr><td>Hábitat</td><td>Terraformación ${b.techNeedField}</td><td>Tus planetas producen más</td></tr>
<tr><td>Sifón</td><td>Refinado ${b.techNeedField}</td><td>Los planetas enemigos producen menos</td></tr>
<tr><td>Despliegue</td><td>Rescate ${b.techNeedField}</td><td>Los enjambres que lanzas desde ahí atacan con más fuerza</td></tr>
<tr><td>Brecha</td><td>Bombardeo ${b.techNeedField}</td><td>Las guarniciones enemigas defienden menos cuando las atacas tú o tus aliados de clan</td></tr>
<tr><td>Búnker</td><td>Resistencia ${b.techNeedField}</td><td>Tus planetas defienden mejor</td></tr>
<tr><td>Escudo</td><td>Murallas ${b.techNeedField}</td><td>Los enjambres enemigos que aterrizan ahí atacan menos</td></tr>
<tr><td>Acelerador</td><td>Navegación ${b.techNeedField}</td><td>Los enjambres que lanzas desde ahí vuelan más rápido</td></tr>
<tr><td>Interdictor</td><td>Exprés ${b.techNeedField}</td><td>Los enjambres enemigos con destino a un cuerpo de ahí vuelan más lento</td></tr>
</tbody>
</table>
<p>Una base da +${b.fieldEffectPct}% por nivel del efecto de campo, así que &times;${b.fieldEffectMax} en el nivel ${b.maxTechLevel}; uno que perjudica divide por la misma cifra. El nivel es el de su dueño. Una base inactiva o neutral no hace nada.</p>
<p>Donde se solapan los radios de varias de tus bases, la más fuerte cuenta entera y cada base adicional suma el ${b.fieldStackNextPct}% de la anterior: la segunda el ${b.fieldStackNextPct}% de su bono, la tercera el ${b.fieldStackThirdPct}%, y así sucesivamente. Una pila nunca suma más de ${b.fieldStackLimit} veces su mejor base. Un auxiliar y uno que perjudica de igual fuerza en el mismo sitio se anulan.</p>
<h2>El límite combinado</h2>
<p>Producción, ataque, defensa y velocidad del enjambre toman cada uno un multiplicador de las tecnologías de sondas y los efectos de campo juntos. Ese producto se mantiene entre <b>&times;${b.techCapLo} y &times;${b.techCapHi}</b>. El multiplicador de guarnición de la línea de Defensa y las tecnologías de base quedan fuera.</p>
<h2>Lo que cuesta un nivel</h2>
<p>Un nivel de tecnología cuesta <b>${b.techCostPerLevel} &times; el cuadrado del nivel que compras</b>, en energía, multiplicado por un factor que depende de dónde está la tecnología en el árbol. Con &times;1 son ${b.techCostLevel1} para el nivel 1, ${b.techCostLevel2} para el 2, ${b.techCostLevel3} para el 3, ${b.techCostLevel5} para el 5 y ${b.techCostMaxLevel} para el ${b.maxTechLevel}.</p>
<table>
<thead><tr><th>Tecnología</th><th>Factor</th><th>Nivel 1</th></tr></thead>
<tbody>
<tr><td>Construcción</td><td>&times;${b.techTierCost[0].mult}</td><td>${b.techTierCost[0].level1}</td></tr>
<tr><td>Conversión, Asalto, Defensa, Velocidad</td><td>&times;${b.techTierCost[1].mult}</td><td>${b.techTierCost[1].level1}</td></tr>
<tr><td>Terraformación, Rescate, Resistencia, Navegación</td><td>&times;${b.techTierCost[2].mult}</td><td>${b.techTierCost[2].level1}</td></tr>
<tr><td>Refinado, Bombardeo, Murallas, Exprés</td><td>&times;${b.techTierCost[3].mult}</td><td>${b.techTierCost[3].level1}</td></tr>
<tr><td>Hábitat, Despliegue, Búnker, Acelerador</td><td>&times;${b.techTierCost[4].mult}</td><td>${b.techTierCost[4].level1}</td></tr>
<tr><td>Sifón, Brecha, Escudo, Interdictor</td><td>&times;${b.techTierCost[5].mult}</td><td>${b.techTierCost[5].level1}</td></tr>
</tbody>
</table>
<p>Construcción hasta el nivel ${b.techNeedStart} cuesta ${b.techCostConstructionToStart} de energía en total, y al añadir Conversión ${b.techNeedStart}, que abre la Refinería, sube a ${b.techCostRefineryPath}. Llevar una tecnología de factor &times;1 hasta el nivel ${b.maxTechLevel} cuesta ${b.techRunTotal}, y el árbol entero ${b.techTreeTotal}, así que el fondo del árbol es un objetivo a largo plazo para quien lleva varios colapsos. Es aparte del coste de mejora de un <a href="/es/wiki/planets">planeta</a>, que se paga en sondas.</p>
<h2>Cola de investigación</h2>
<p>Con el <a href="/es/wiki/command-center">Centro de mando</a> alquilado, el panel de <b>Tecnología</b> puede comprar niveles por ti. <b>Añadir a la cola</b>, en los detalles de una tecnología, pone su siguiente nivel al final de la cola. Cada entrada es un nivel, la misma tecnología puede estar varias veces en la cola, y la cola admite hasta <b>${b.researchQueueMax}</b> niveles. Una tecnología aún bloqueada puede añadirse si una entrada anterior la desbloquea.</p>
<p>Las entradas se compran estrictamente en orden, al precio normal del nivel. La primera espera hasta que tengas la energía para ella, y ninguna de las siguientes se le adelanta. Las compras ocurren una vez por minuto, cuando los soles pagan su energía, y de inmediato cuando cambias la cola y la primera entrada ya es asequible. Las entradas pueden subirse, bajarse, quitarse o vaciarse todas a la vez. Cada nivel que compra la cola escribe una línea en el panel de Registro con el tipo Centro de mando.</p>
<p>Mientras el alquiler del Centro de mando haya caducado, la cola se pausa y conserva sus entradas; continúa cuando vuelves a alquilarlo, y vaciarla no requiere alquiler. Restablecer el árbol tecnológico o reembolsar una tecnología vacía la cola.</p>
<h2>Módulos de base en el árbol</h2>
<p>Los pasos de las líneas de módulos de base se abren en el mismo árbol, gratis, según se alcanzan sus niveles de tecnología: el primer paso de una línea en el nivel ${b.techNeedStart} de la primera tecnología de su cadena, el segundo en el ${b.techNeedStep} de la segunda, el tercero en el ${b.techNeedThird} de la tecnología de base. <a href="/es/wiki/bases">Bases</a> tiene la lista completa. Un módulo solo funciona mientras su dueño haya alcanzado el nivel que lo abre.</p>`,
      related: ["suns", "prestige", "black-holes", "cosmetics"],
    },
    {
      page: "clans",
      slug: "clans",
      nav: "Clanes",
      title: "Clanes y alianzas" + SUFFIX,
      description:
        "Crea un clan en Swarm MMO o únete a uno. Los miembros son aliados cuyos planetas refuerzas en vez de atacar, y sus soles cuentan para colapsar una galaxia.",
      heading: "Clanes",
      body: `
<p>Crea un clan desde el panel de clan, o acepta la invitación de otro jugador. Para fundar o unirte a un clan hace falta un correo verificado; una cuenta de invitado no basta. Los miembros del clan cuentan como <b>aliados</b>, así que los enjambres enviados a sus planetas los refuerzan en vez de atacarlos. Solo puedes estar en un clan a la vez. Un clan admite hasta <b>${b.clanMaxMembers} miembros</b>, el fundador incluido, y su nombre puede tener hasta ${b.clanNameMax} caracteres; dos clanes no pueden llamarse igual, sin importar las mayúsculas. Las invitaciones no cuentan para el límite, pero aceptar una falla cuando el clan ya está lleno. El fundador y los líderes que designe pueden enviar y retirar invitaciones; solo el fundador puede expulsar a miembros, cambiar roles o disolver el clan, y no puede salir sin disolverlo. Salir de un clan, expulsar a un miembro y disolverlo piden ahora confirmación primero; disolverlo exige además marcar la casilla <b>Entiendo que esto no se puede deshacer</b>. El chat del clan está en el panel de clan, bajo el nombre del clan, y solo aparece mientras perteneces a un clan.</p>
<p>La energía no se comparte. Tu saldo, tus <a href="/es/wiki/energy-and-tech">niveles de tecnología</a> y tu prestigio se quedan en tu propia cuenta al unirte o salir, y unirte no te da energía. Los niveles de un aliado nunca se aplican a ti. Lo que cambia con un clan es adónde pueden enviar tus bases: un relé de base puede apuntar a la base de un aliado de clan, y tus efectos de campo que perjudican dejan en paz los planetas y enjambres aliados.</p>
<p>Colapsar el <a href="/es/wiki/black-holes">agujero negro</a> de una galaxia exige tener el <b>${b.collapseSunControlPct}% de sus soles</b>, y los soles de tus compañeros de clan cuentan para eso. Un clan toma una galaxia mucho más deprisa que alguien en solitario, y una galaxia disputada es difícil de tomar de otro modo.</p>
<p>El nivel de <a href="/es/wiki/prestige">prestigio</a> que da un colapso va a cada miembro que tenga un sol en esa galaxia, y al miembro que fuera dueño del agujero negro. Un miembro que no tenga nada allí no gana nada, así que compensa que cada miembro tome un sol propio en vez de dejar que uno solo los tenga todos.</p>
<p>Un miembro del clan puede poner un <b>marcador</b> en cualquier planeta, sol, base o agujero negro, propio o no: Atacar, Defender o Abastecer. Aparece como una bandera de color con su etiqueta sobre ese cuerpo para todos los miembros del clan, con cualquier zoom, y dura ${b.clanMarkerMinutes} minutos. Un cuerpo lleva un marcador por clan, y uno nuevo lo sustituye. Cada miembro puede tener ${b.clanMarkerMax} activos a la vez; sustituir uno propio no cuenta. Tú quitas tus propios marcadores, y el líder del clan puede quitar cualquiera. Los demás miembros reciben una entrada de registro y una notificación cuando se pone uno, y el panel del clan lista los marcadores activos. Los jugadores ajenos al clan no ven nada.</p>
<p>La automatización de relevo de un planeta puede apuntar a cualquier base, también la de un aliado de clan.</p>
<p>Los clanes pueden firmar <b>pactos de no agresión</b>, que se gestionan en la sección <b>Pactos de no agresión</b> del panel del clan. El fundador y los líderes pueden ofrecer un pacto a otro clan escribiendo su nombre, aceptar una oferta dirigida a su clan, rechazar o retirar una oferta y cancelar un pacto. Mientras un pacto esté en vigor, los miembros de los dos clanes no pueden enviarse sondas a los planetas, soles, bases, meteoritos o agujeros negros del otro, ni para atacar ni para reforzar. El mapa rechaza ese envío con un aviso, y los relevos dirigidos a un cuerpo del socio se eliminan. Un enjambre que llega a un cuerpo en manos de un socio del pacto, porque el objetivo cambió de dueño mientras el enjambre volaba, se pierde, y los dos jugadores reciben una entrada en el registro. No se puede ofrecer ni aceptar un pacto mientras uno de los clanes tenga un enjambre en camino hacia un cuerpo del otro. Esto incluye los enjambres desde o hacia antiguos miembros que siguen sujetos al pacto, así que un pacto nuevo nunca destruye un enjambre que ya está en vuelo. El centro de mando también omite esos objetivos. Las ofertas solo se registran en el clan que las recibe.</p>
<p>Cualquiera de los dos clanes puede cancelar un pacto en cualquier momento, pero sigue obligando a ambos durante ${b.clanNapNoticeHours} horas tras la cancelación. En ese plazo cualquiera de los clanes puede ofrecer renovarlo y el otro puede aceptar, lo que lo restablece. Al entrar en un clan quedas cubierto por sus pactos de inmediato. No puedes unirte mientras un enjambre vuele, en cualquiera de los dos sentidos, entre tú y alguien cubierto por esos pactos, incluidos los pactos en proceso de cancelación y los antiguos miembros que siguen sujetos tras irse. Los demás ataques no importan, y la invitación se mantiene si la entrada es rechazada. Quien deja un clan, es expulsado o ve disuelto su clan sigue sujeto a sus pactos, en ambos sentidos, durante ${b.clanNapNoticeHours} horas, o hasta que el pacto termine si ocurre antes. Volver a entrar no lo anula. Un pacto no convierte a los clanes en aliados: los efectos de campo, el control de soles en el colapso y las Puertas de Salto no cambian, y solo se bloquean atacar y reforzar. Si un clan se disuelve, el otro clan recibe al momento una entrada en el registro.</p>`,
      related: ["black-holes", "prestige", "strategy", "energy-and-tech", "notifications"],
    },
    {
      page: "strategy",
      slug: "strategy",
      nav: "Estrategia y mapas",
      title: "Selección múltiple y lectura del mapa" + SUFFIX,
      description:
        "Maneja muchos planetas a la vez con la selección múltiple, y lee los colores, líneas y contadores del mapa para ver amenazas y planetas inactivos en Swarm MMO.",
      heading: "Estrategia y mapas",
      body: `
<h2>Selección múltiple</h2>
<p>Puedes dar órdenes a varios de tus planetas a la vez. Hay dos formas de formar una selección:</p>
<ul>
<li>Haz clic en uno de tus planetas, soles, agujeros negros o bases y elige <b>Seleccionar</b>, y repite en más.</li>
<li>Activa <b>Selección</b> en la esquina inferior derecha (o pulsa <b>B</b>) y arrastra sobre tus planetas. Una barra dice «Arrastra sobre tus planetas para seleccionarlos»; un marco sustituye la selección, y el interruptor <b>Añadir a la selección</b> de la barra, o Mayús en un teclado, la amplía. <b>Hecho</b> o el botón Selección apagan el modo. <b>Ctrl y arrastrar</b> dibuja un marco sin activar el modo. Un marco da prioridad a tus planetas; si no atrapa ninguno de los tuyos, a tus soles, o a tus agujeros negros si tampoco atrapa ninguno de esos. Nunca selecciona bases.</li>
</ul>
<p>El indicador de abajo en el mapa dice cuántos hay seleccionados, y <b>Limpiar</b> vacía la selección; hacer doble clic en el vacío o pulsar <b>Escape</b> hace lo mismo. Mientras hay una selección activa, poner el cursor sobre un cuerpo dibuja una línea hacia él desde cada origen seleccionado, con lo que llegaría y cuánto tardaría.</p>
<p>Haz clic en un planeta o en un sol para atacarlo desde <b>todos</b> los planetas o soles seleccionados a la vez. El porcentaje que elijas se envía desde cada uno. Pulsa <b>Repetir</b> en el dial para fijar en su lugar la <b>automatización de ataque</b> para todo el grupo. Con bases seleccionadas, haz clic en un sol, un agujero negro o una puerta amiga para abrir el dial de envío para ellas. La selección se mantiene después de enviar, así que puedes elegir el siguiente objetivo y atacar de nuevo enseguida. Un envío de menos de ${b.attackThresholdMin} sondas desde un planeta, de menos de ${b.thresholdMin} supersondas desde un sol a un agujero negro o de menos de ${b.sunSmallSendThreshold} a otro sol es un enjambre pequeño. Cada enjambre pequeño que envías, desde el dial, desde varios cuerpos a la vez o desde el Centro de mando, usa un punto de una reserva de ${b.smallSwarmAllowance}, que se recarga ${b.smallSwarmRegenPerSec} por segundo. Cuando se agota, los enjambres pequeños restantes se quedan donde están y el resto del envío sale. Los enjambres mayores y unirse a un enjambre que ya está en vuelo nunca la usan. Agotarla por sí solo no pausa tu cuenta, pero sí enviar una y otra vez mientras se retienen enjambres pequeños. Cada segundo con un envío manual retenido (el Centro de mando no cuenta) usa un punto de una segunda reserva de ${b.heldSendBurst}, que se recarga un punto cada ${b.heldSendRegenSec} segundos. Varios envíos en el mismo segundo cuentan una vez, así que esperar unos segundos entre envíos retenidos nunca provoca una pausa.</p>
<p>Los botones del indicador actúan sobre toda la selección. Para planetas: <b>Mejorar</b> sube el nivel de todos los que puedan pagarlo, y <b>Automejora</b> alterna la automejora. <b>SinAuto</b> borra las automatizaciones de ataque de los planetas seleccionados o las automatizaciones de supersondas de los soles seleccionados. Solo un tipo está seleccionado a la vez: elegir un planeta, un sol o un agujero negro borra la selección de los otros dos.</p>
<h2>Niveles de zoom</h2>
<p>Alejarse quita detalle en tres pasos. Primero cada cuerpo se reduce a una marca que conserva su forma: un punto para un planeta, un rombo para un sol, un hexágono para una base, un triángulo pequeño para un meteorito y un disco negro con un anillo de color para un agujero negro. Tus planetas inactivos se dibujan huecos. Más lejos solo se dibujan soles, agujeros negros y meteoritos, de modo que una galaxia se lee como un grupo de puntos. En el extremo, una galaxia es un solo disco del color de quien tenga su agujero negro, gris si sigue sin dueño. Una galaxia colapsada deja un trozo de rejilla vacío. La cuenta atrás del agujero negro pasa al centro del disco. Una flecha apunta de una galaxia a otra, o de una galaxia a una base fuera de cualquier galaxia, mientras haya un enjambre en vuelo entre ellas. Tiene el color del remitente y las mismas capas que las líneas de enjambre de más abajo: los ataques contra ti o tu clan son los más marcados, los combates entre otros jugadores, tenues. Si dos jugadores envían por el mismo trayecto, cada uno tiene su flecha. Si hay enjambres volando en ambos sentidos, hay dos flechas una al lado de la otra, una por sentido. No muestra qué llevan los enjambres ni cuántos son, y aparece y desaparece poco después de que salgan o lleguen.</p>
<h2>Mantener una galaxia</h2>
<p>Una galaxia que quieras conservar necesita una guarnición en su agujero negro a partir del día ${b.instabilityDays}, la misma reserva que exige un colapso con recompensa (véase <a href="/es/wiki/black-holes">Agujeros negros</a>).</p>
<p>Siempre hay al menos una galaxia con sitio libre a la que se puede llegar desde fuera, así que un jugador ya establecido nunca tiene que esperar a que se abra una frontera para tener un objetivo (véase <a href="/es/wiki/attacking">Ataque y captura</a>).</p>
<h2>Mapa</h2>
<p>Hay un solo mapa. Los cuerpos se tiñen con el color de su dueño. La opción <b>Colorear el mapa por relación</b> del panel <b>Cuenta</b>, junto a <b>Visión del color</b>, los recolorea por relación: azul tú, verde tu clan, rojo todos los demás. Se aplica con cualquier zoom. <b>Visión del color</b> cambia estos colores a una paleta para daltonismo rojo-verde o azul-amarillo, o a alto contraste.</p>
<p>Alejado, las líneas de enjambre se dibujan salvo que <b>Líneas</b> esté en <b>Ocultas</b>, en capas según cuánto te afectan: los ataques contra ti o tu clan, los más marcados y con punta de flecha; luego tus propios ataques con punta de flecha; luego tu suministro; luego las automatizaciones (tenues, con una flecha de dirección en el punto medio, solo cuando <b>Líneas</b> las muestra) y los combates entre otros jugadores como líneas finísimas.</p>
<p>Dos botones de la esquina inferior derecha aparecen cuando tienen algo que mostrar. <b>Ataques</b>, con un número, lleva la cámara al siguiente cuerpo tuyo o de tu clan que esté siendo atacado, el más próximo primero; al pasar el cursor muestra cuándo llega el primer ataque. <b>Inactivos</b>, con un número, la lleva al siguiente de tus planetas sin nada que hacer. Cada clic va al siguiente de la lista, y el botón se oculta cuando llega a cero.</p>
<p>El botón <b>Líneas</b> de la esquina inferior derecha, visible con cualquier zoom, recorre <b>Líneas</b>, <b>Enjambres</b> y <b>Ocultas</b>. <b>Enjambres</b> oculta las líneas de automatización (ataques permanentes y relés de sol) pero mantiene las de los enjambres en vuelo. <b>Ocultas</b> quita todas las líneas, también las de los ataques contra ti; si no, un enjambre en vuelo se ve solo como sus puntos en movimiento y el número de sondas. Los anillos de cuenta atrás de los cuerpos atacados se mantienen en todos los modos. La elección se guarda en tu navegador.</p>
<h2>Panel de enfoque</h2>
<p>Enfocar, en Imperio dentro de la navegación, abre un panel en lugar de mover la cámara directamente. <b>Enfoque rápido</b> hace lo que hacía antes el botón: centrar la cámara en tu mayor posesión, dando más peso a un agujero negro, luego a un sol o una base (ambos llevan supersondas), luego a un planeta o un meteorito y, si no, el que tenga más sondas.</p>
<p>Tus propios ataques salientes se dibujan en tu color, no en rojo.</p>
<p>Debajo, unas pestañas listan cada planeta, sol, agujero negro y base que posees, y cada meteorito que tengas, además de cada movimiento de sondas en el que participas: ataques y refuerzos que enviaste, sondas que se mueven entre tus propios planetas, y apoyo o ataques que llegan de alguien más. Hacer clic en un cuerpo centra la cámara en él; hacer clic en un movimiento centra la cámara en las sondas, en su posición actual, estén donde estén en el trayecto.</p>
<p>Cada pestaña de cuerpos se puede filtrar por id o nombre, por rango de nivel (planetas y bases), por un mínimo de sondas, por galaxia en cuanto tengas cuerpos en más de una, y por automatización: automejora o ataque automático para un planeta, relé para un sol. <b>Limpiar filtros</b> lo restablece todo. Las cabeceras de columna, id, nivel, sondas y distancia al centro de la vista, ordenan la lista, y pulsar de nuevo la que ya está ordenada invierte el orden; una línea sobre la lista indica cuántos cuerpos coinciden, por ejemplo «12 de 40 planetas». El filtro y el orden se mantienen la próxima vez que abras el panel. Cada fila tiene una casilla <b>Seleccionar</b> que añade ese cuerpo a tu selección múltiple; al seleccionar un tipo se descarta una selección de otro. La casilla de la fila de cabecera selecciona todos los cuerpos que coinciden con los filtros actuales, en todas las páginas, y al pulsarla de nuevo los deselecciona todos; si solo están seleccionados algunos, muestra una marca parcial.</p>
<p>Cada fila de planeta, sol, agujero negro y base tiene un botón de estrella a la izquierda de su id. Pulsarlo destaca el cuerpo, pulsarlo de nuevo quita la estrella, y <b>Solo destacados</b> en los filtros deja solo los destacados. Las estrellas se guardan en tu cuenta y solo tú las ves. Los meteoritos no se pueden destacar.</p>`,
      related: ["controls", "automation", "attacking"],
    },
    {
      page: "automation",
      slug: "automation",
      nav: "Automatización",
      title: "Automatización de ataques y mejoras" + SUFFIX,
      description:
        "Qué se puede automatizar en Swarm MMO: ataques, refuerzos a soles y bases y mejoras de planetas. Todo se ejecuta en el servidor aunque tengas el juego cerrado.",
      heading: "Automatización",
      body: `
<p>Las automatizaciones corren en el servidor, así que siguen trabajando con el juego cerrado.</p>
<p>Una consulta guardada del <a href="/es/wiki/command-center">Centro de mando</a> también puede ejecutarse sola según una programación o con un evento.</p>
<h2>Automatización de ataque</h2>
<p>Un planeta manda lo que tiene contra un objetivo cada vez que llega a un umbral que tú eliges, entre <b>${b.thresholdMin} y ${b.thresholdMax} sondas</b>. El umbral mínimo que puedes establecer sube con el nivel del planeta, hasta <b>${b.thresholdMinAtMaxLevel}</b> en el nivel ${b.maxPlanetLevel}. Se monta manteniendo ESPACIO mientras arrastras, o desde el menú radial: pulsa <b>Repetir</b> y el botón de envío del dial se convierte en <b>Fijar</b>. Arrastra el anillo para apuntar el umbral y pulsa Fijar para aplicarlo, incluido el umbral con el que arranca el dial.</p>
<p>Apuntada a un sol, las sondas se convierten en supersondas al llegar como en cualquier envío. Cruzando una frontera, el reparto paga el peaje cada vez que dispara, lo que sube su mínimo hasta <b>${b.thresholdMinFirstDayOpen}</b> justo cuando se abre la frontera.</p>
<p>Un <a href="/es/wiki/meteorites">meteorito</a> no puede ser objetivo de una automatización, porque caduca en menos de una hora.</p>
<p>Una <a href="/es/wiki/bases">base</a> es un objetivo válido para la automatización de sondas de un planeta, también la de un aliado; así es como la mantienes abastecida.</p>
<p>Desactivar una automatización pide confirmación, ya sea desde el botón <b>Repetir</b> del dial en un objetivo que ya la tiene, o desde el <b>SinAuto</b> de la barra de selección.</p>
<h2>Automatización de sol</h2>
<p>Un sol pasa su guarnición en cuanto llega a un umbral que tú eliges, a otro sol o a un agujero negro. Apuntado a un sol, el dial va de <b>${b.sunRelayThresholdMin} a ${b.thresholdMax} supersondas</b>. En la parte baja el sol la pasa en cuanto tiene algo, que es como se mantienen los refuerzos yendo hacia el frente; más arriba la acumula y la manda de una vez. Apuntado a un agujero negro, el dial empieza en ${b.thresholdMin}, porque las supersondas se convierten en megasondas al llegar.</p>
<p>Mantener ESPACIO mientras arrastras desde un sol hasta otro sol pone el umbral más bajo que puede tomar. Usa el <b>Repetir</b> y el <b>Fijar</b> del dial para elegir uno más alto.</p>
<p>Un relé no puede disparar de nuevo antes de <b>${b.automationMinFireIntervalSeconds} segundos</b> después de su último disparo. Borrar un relé y volver a fijarlo no reinicia la espera: uno que disparó hace menos que ese tiempo sigue esperando el resto.</p>
<h2>Automatización de base</h2>
<p>Cualquier base abastecida puede reenviar su guarnición a una de tus bases o a la de un aliado de clan en cuanto llega a un umbral que elijas. No hace falta Astillero. Arrastra desde la base hasta la base de destino y pulsa <b>Repetir</b> en el dial de envío, luego <b>Fijar</b>. Exprés se aplica a estos enjambres, y el relé se borra cuando la base es capturada o cedida. Un relé de base no puede apuntar a un sol ni a un agujero negro.</p>
<h2>Automatización de mejora</h2>
<p>Un planeta se mejora solo en cuanto tiene sondas de sobra, así que tu imperio sigue creciendo mientras no estás. No se puede poner en un meteorito, que nunca se puede mejorar. Un planeta con Automejora se puede completar hasta su próximo nivel en un solo arrastre con <b>C</b> pulsado, y la mejora se aplica al llegar en vez de esperar a que el planeta produzca el resto.</p>
<p>El envío de defensa (<b>G</b>) no envía nada a un planeta con Automejora o con un relé que salga de él, porque ambos gastan las sondas antes de que puedan defender. Desactívalo primero.</p>
<p>Automejora se desactiva solo en cuanto un planeta alcanza el nivel ${b.maxPlanetLevel}: ya no queda nada que comprar.</p>
<p>Una automatización se borra cuando un cuerpo es conquistado. El nuevo dueño pone la suya.</p>
<p>Un relevo dirigido a un cuerpo de un socio de pacto se elimina la próxima vez que fuera a dispararse (ver <a href="/es/wiki/clans">Clanes</a>). No se puede crear un relevo hacia un cuerpo de un socio de pacto.</p>
<p>Un moderador puede restablecer todas las automatizaciones de un jugador (véase <a href="/es/wiki/moderation">Moderación</a>).</p>
<h2>Cola de investigación</h2>
<p>Con el <a href="/es/wiki/command-center">Centro de mando</a> alquilado, también se pueden automatizar los niveles de tecnología: una cola de hasta <b>${b.researchQueueMax}</b> niveles se compra en orden en el servidor, con el juego abierto o cerrado. Véase <a href="/es/wiki/energy-and-tech">Energía y árbol tecnológico</a>.</p>
<h2>Las ráfagas de acciones están limitadas</h2>
<p>El servidor limita cuántas acciones puede lanzar una cuenta en poco tiempo. Jugando normal nunca se llega al límite; el tráfico automatizado sí. Al saltar, las acciones se rechazan unos segundos, con una cuenta atrás abajo en el mapa. Agotar la reserva de envíos retenidos pausa todas las acciones con una escalera propia: ${b.heldSendLockout1Secs} segundos, ${b.heldSendLockout2Minutes} minutos, ${b.heldSendLockout3Hours} hora y después ${b.heldSendLockout4Hours} horas por cada una más. Si ocurre ${b.heldSendReportTrips} veces en ${b.heldSendDecayHours} horas, la cuenta se notifica automáticamente a los moderadores y debe superar de nuevo la comprobación del navegador.</p>
<p>Seleccionar un grupo y actuar sobre él cuenta como una acción, no una por cuerpo, así que seleccionar cien planetas en modo Selección cuesta lo mismo que un solo clic. Las automatizaciones no cuestan nada.</p>
<h2>Comprobación del navegador</h2>
<p>Crear una cuenta y actuar en el juego necesitan una comprobación reciente de que lo hace un navegador. La comprobación corre en segundo plano y normalmente no la verás nunca.</p>
<p>De vez en cuando pide un clic. Aparece un recuadro en el centro de la pantalla; confírmalo y el juego sigue donde estaba.</p>
<p>Las automatizaciones y la producción no se comprueban nunca. Corren en el servidor, así que un planeta sigue mejorándose solo y un reparto sigue disparando mientras no estás, por muy antigua que sea tu última comprobación.</p>
<p>Si un bloqueador de scripts impide que la comprobación termine, tus acciones se rechazan. Permite challenges.cloudflare.com y recarga.</p>`,
      related: ["planets", "strategy", "controls", "meteorites"],
    },
    {
      page: "controls",
      slug: "controls",
      nav: "Controles",
      title: "Controles, atajos de teclado y táctil" + SUFFIX,
      description:
        "Controles de Swarm MMO: arrastra para enviar sondas, 1-9 para envío rápido, C para enviar lo justo, G para defender, B para el modo Selección y gestos táctiles.",
      heading: "Controles y atajos",
      body: `
<p>Pulsa <b>?</b> fuera de un campo de texto, para ver esta misma lista dentro del juego, con el título <b>Teclado y ratón</b>; también es la pestaña Teclado del panel <b>Ayuda</b> del juego. La tarjeta de consejos también enlaza a ella.</p>
<h2>Navegación y Ayuda</h2>
<p>Una barra de recursos arriba a la izquierda muestra tus créditos, las sondas de todos tus planetas con las <b>+N/min</b> que producen, y los planetas que posees. La navegación tiene cinco entradas: <b>Imperio</b> (Enfocar, y además Centro de mando y Tecnología una vez hecho el tutorial), <b>Registro</b>, <b>Social</b> (Chat, y además Clan una vez hecho el tutorial), <b>Ranking</b> y <b>Ayuda</b>. Cuenta, y Personalizar tras el tutorial, están detrás de tu avatar. Un panel muestra los demás miembros de su grupo como pestañas arriba.</p>
<p>En un móvil en vertical, los recursos y el siguiente objetivo van arriba y la navegación es una barra en el borde inferior; los paneles se abren como una hoja desde abajo. Arrastrar el asa o la cabecera hacia arriba la despliega a toda altura, arrastrarla hacia abajo la devuelve a la altura normal, y más abajo aún la cierra. Tocar el asa alterna la altura completa. En un móvil apaisado la navegación es un carril por el borde derecho. En una tableta o un ordenador todo va en una sola fila arriba, y los paneles se abren en una columna a la derecha.</p>
<p><b>Ayuda</b> abre un panel del juego con las pestañas Básico, Táctil y Teclado, un botón <b>Repetir el recorrido</b> y un enlace <b>Guía completa</b> que abre esta wiki.</p>
<h2>Ratón y teclado</h2>
<table>
<thead><tr><th>Entrada</th><th>Acción</th></tr></thead>
<tbody>
<tr><td>Arrastrar planeta</td><td>Suelta sobre un objetivo para abrir el <a href="/es/wiki/attacking">dial de envío</a> sobre él. No se envía nada hasta Enviar o Intro</td></tr>
<tr><td>Dial de envío</td><td>Arrastrar sobre el anillo solo lo apunta; el dial se abre en el envío que conquista el objetivo, y se engancha al 25%, 50%, 75%, 100%, y desde un solo planeta también en el envío que <a href="/es/wiki/attacking">conquista el objetivo</a>, o en un planeta propio, en el envío para su próximo nivel. Soltar fuera del anillo devuelve la puntería a donde estaba</td></tr>
<tr><td>Arrastrar planeta &rarr; sol</td><td>Atacar sol (${b.superProbeCost} sondas = 1 supersonda)</td></tr>
<tr><td>Arrastrar planeta &rarr; casilla vacía</td><td>Levantar una <a href="/es/wiki/bases">base</a></td></tr>
<tr><td>Arrastrar base con Astillero &rarr; sol o agujero negro</td><td>Abre el dial de envío, como desde un sol</td></tr>
<tr><td>Arrastrar base &rarr; base amiga</td><td>Abre el dial de envío; su botón <b>Repetir</b> fija un relé de base. No hace falta Astillero</td></tr>
<tr><td>Seleccionar base, clic en sol, agujero negro o base amiga</td><td>Abre el dial de envío sin arrastrar</td></tr>
<tr><td>Arrastrar en el panel de Tecnología</td><td>Mueve el <a href="/es/wiki/energy-and-tech">árbol tecnológico</a></td></tr>
<tr><td>Ctrl + rueda o botones de zoom en el panel de Tecnología</td><td>Acerca el árbol tecnológico; <b>Ajustar</b> lo muestra entero</td></tr>
<tr><td>Mantener 1-9 + arrastrar</td><td>Envío rápido del 10%-90%</td></tr>
<tr><td>Mantener 0 + arrastrar</td><td>Envío rápido del 100%</td></tr>
<tr><td>Mantener C + arrastrar</td><td>Enviar justo lo necesario para <a href="/es/wiki/attacking">tomar el objetivo</a>, o en un planeta propio, justo lo necesario para su próximo nivel, sin abrir el dial</td></tr>
<tr><td>Mantener G + arrastrar</td><td>Sobre un planeta propio bajo ataque: enviar justo lo necesario para defenderlo de todos los enjambres hostiles en camino, sin abrir el dial</td></tr>
<tr><td>Mantener ESPACIO + arrastrar</td><td>Fijar automatización de ataque</td></tr>
<tr><td>En el dial: 1-9, 0</td><td>Enviar el 10%-90%, o todo</td></tr>
<tr><td>En el dial: C</td><td>Enviar justo lo necesario para <a href="/es/wiki/attacking">tomar el objetivo</a>, o en un planeta propio, justo lo necesario para su próximo nivel</td></tr>
<tr><td>En el dial: G</td><td>Enviar justo lo necesario para defender tu planeta de los enjambres en camino</td></tr>
<tr><td>En el dial: botón Cancelar</td><td>Cierra el dial sin enviar</td></tr>
<tr><td>En el dial: Intro</td><td>Enviar la cantidad marcada en el dial</td></tr>
<tr><td>En el dial: botón Enviar</td><td>Lanza la cantidad apuntada</td></tr>
<tr><td>En el dial: botón Repetir</td><td>Cambia el dial para fijar automatización de ataque; su botón de envío se convierte en <b>Fijar</b></td></tr>
<tr><td>En el dial: botón Fijar</td><td>Aplica el umbral apuntado como automatización, incluido el umbral con el que se abrió el dial</td></tr>
<tr><td>En el dial: flechas</td><td>Mueve la puntería un 1% (un paso mayor mientras se fija un umbral de automatización)</td></tr>
<tr><td>En el dial: Re Pág / Av Pág</td><td>Mueve la puntería un 10%</td></tr>
<tr><td>En el dial: Inicio / Fin</td><td>Salta la puntería al 0% o al 100%</td></tr>
<tr><td>Dial de envío: Saltar por</td><td>Al lanzar desde tu propia <a href="/es/wiki/bases">Puerta de salto</a>, elige por qué puerta amiga abastecida salta el enjambre; empieza en la más cercana al objetivo</td></tr>
<tr><td>Clic en planeta propio</td><td>Menú de planeta (mejorar / automejora / gesto / nombrar / seleccionar), o el objetivo de un envío en grupo si tienes una selección</td></tr>
<tr><td>Clic en base propia</td><td>Menú de base (construir / mejorar / gesto / nombrar / seleccionar / abandonar)</td></tr>
<tr><td>Clic en un cuerpo ajeno, como miembro del clan</td><td>Anillo pequeño con <b>Marcar</b> y <b>Propietario</b>. Propietario abre la ficha de su jugador</td></tr>
<tr><td>Marcar (en el anillo de un cuerpo)</td><td>Abre el selector de marcador: <b>Ataque</b>, <b>Defensa</b> o <b>Suministro</b>, y <b>Borrar</b> donde haya un marcador tuyo (el líder del clan puede quitar cualquiera del clan)</td></tr>
<tr><td>Seleccionar en el menú</td><td>Añadir planeta, sol o agujero negro a la selección</td></tr>
<tr><td>Botón Líneas</td><td>Recorre Líneas (todas), Enjambres (sin líneas de automatización) y Ocultas (ninguna línea)</td></tr>
<tr><td>Botón Selección, o B</td><td>Modo selección: arrastra sobre tus planetas para seleccionarlos. Ambos lo encienden y lo apagan; el interruptor <b>Añadir a la selección</b> de la barra conserva la selección actual</td></tr>
<tr><td>Mayús + arrastrar marco</td><td>Sumar el marco a la selección en vez de sustituirla</td></tr>
<tr><td>Ctrl / Cmd + arrastrar</td><td>Selecciona sin activar el modo</td></tr>
<tr><td>Arrastrar sol</td><td>Lanzar enjambre de sol</td></tr>
<tr><td>Arrastrar sol &rarr; agujero negro</td><td>Atacar agujero negro (${b.megaProbeCost} supersondas = 1 megasonda)</td></tr>
<tr><td>Clic en sol propio</td><td>Menú de sol (gesto / nombrar / seleccionar), o el objetivo de un envío en grupo si tienes una selección</td></tr>
<tr><td>Clic en agujero negro propio</td><td>Menú de agujero negro (seleccionar, gesto, nombrar, o colapsar con ${b.collapseThreshold} megasondas y el ${b.collapseSunControlPct}% de los soles de la galaxia en tus manos o las de un aliado)</td></tr>
<tr><td>Clic en agujero negro de otro jugador</td><td>Muestra sus requisitos de colapso; solo el dueño puede colapsarlo</td></tr>
<tr><td>Clic en meteorito propio</td><td>Dial de gestos</td></tr>
<tr><td>Escape</td><td>Cerrar el diálogo, panel o menú de arriba; después vaciar la selección; después apagar el modo Selección; después apagar el modo de cursor de mapa</td></tr>
<tr><td>Doble clic en el vacío</td><td>Vaciar la selección</td></tr>
<tr><td>WASD, o las flechas fuera del modo de cursor de mapa</td><td>Mover la cámara</td></tr>
<tr><td>Rueda / + / -</td><td>Acercar / alejar</td></tr>
<tr><td>Arrastrar el vacío</td><td>Mover la cámara</td></tr>
<tr><td>Borde de la pantalla</td><td>Mover la cámara mientras arrastras un enjambre</td></tr>
<tr><td>Botón Enfocar</td><td>Abre el <a href="/es/wiki/strategy">panel de enfoque</a>: salto rápido a tu mayor posesión, o explora y salta a cualquiera de tus planetas, soles, agujeros negros, bases, meteoritos y movimientos de sondas en curso</td></tr>
<tr><td>F (fuera de un campo de texto)</td><td>Abre o cierra el <a href="/es/wiki/strategy">panel de enfoque</a></td></tr>
<tr><td>Botón Grabar, o V (fuera de un campo de texto)</td><td>Abre el panel de grabación</td></tr>
</tbody>
</table>

<p>Los recuentos grandes del mapa y de las listas del <a href="/es/wiki/strategy">panel Enfoque</a> y del <a href="/es/wiki/command-center">Centro de mando</a> se abrevian, por ejemplo 12,4 mil, 3,1 M. Los recuentos menores se muestran completos, igual que en los menús que abre un clic sobre un cuerpo, el dial de envío incluido.</p>
<h2>Táctil</h2>
<p>Todas las acciones se alcanzan con el dedo. Las teclas modificadoras no, así que el dial de
envío lleva lo que hacen: arrastra desde tu planeta hasta el objetivo y suelta, y el dial se abre
sobre el objetivo, ya fijado en el número que lo conquista, con los botones <b>Cancelar</b>, <b>Repetir</b> y <b>Enviar</b>. Arrastrar sobre el anillo solo lo apunta; pulsa <b>Enviar</b> para lanzarlo. En el móvil, la barra con el resultado queda anclada al borde inferior de la pantalla. Un arrastre que empieza en un planeta que no es tuyo, antes de tu primer envío, muestra «Un envío empieza en uno de tus planetas, el marcado con Tú».</p>
<table>
<thead><tr><th>Gesto</th><th>Acción</th></tr></thead>
<tbody>
<tr><td>Tocar un cuerpo</td><td>El tuyo: su menú. El de cualquier otro: la ficha de su dueño, o, si eres del clan, un anillo con <b>Marcar</b> y <b>Propietario</b></td></tr>
<tr><td>Tocar uno de tus cuerpos, con una selección activa del mismo tipo</td><td>Lo añade a la selección, o lo quita si ya está en ella (lo que hace Ctrl-clic con un ratón)</td></tr>
<tr><td>Tocar cualquier otra cosa, con una selección activa</td><td>Envía la selección hacia allí</td></tr>
<tr><td>Tocar tu propio planeta o sol, con el zoom demasiado alejado para lanzar desde él</td><td>Hace zoom sobre él para que puedas lanzar (un clic de ratón hace lo mismo)</td></tr>
<tr><td>Mantener un dedo sobre un cuerpo, cosa de medio segundo</td><td>Abre su menú si es tuyo, o si no, la ficha de su dueño, incluso con una selección activa. El menú de tu propio planeta o sol tiene entonces un botón <b>Reforzar</b> que le envía la selección</td></tr>
<tr><td>Arrastrar desde tu propio planeta, sol o base</td><td>Lanza un enjambre; suelta sobre el objetivo para abrir el dial de envío, o suelta un arrastre de planeta en una casilla vacía para <a href="/es/wiki/bases">levantar una base</a>. Hace falta tener el zoom bastante acercado; alejado, el mismo arrastre mueve la cámara en su lugar, con un aviso para acercar el zoom</td></tr>
<tr><td>Tocar tu propio planeta, elegir <b>Enviar</b> y tocar un objetivo</td><td>Envía desde ese planeta sin arrastrar. El objetivo puede ser un planeta enemigo o sin dueño, un sol u otro planeta tuyo, y al tocarlo se abre el dial de envío. Tocar de nuevo el planeta de origen, o dar doble toque en el vacío, cancela</td></tr>
<tr><td>Soltar un arrastre justo al lado de un cuerpo</td><td>Cuenta como soltado sobre él. Un arrastre soltado claramente en un espacio vacío sigue ofreciendo <a href="/es/wiki/bases">levantar una base</a>. El arrastre sigue teniendo que empezar en tu planeta</td></tr>
<tr><td>Cancelar un arrastre</td><td>Suéltalo de vuelta sobre el cuerpo del que salió; en el dial, arrastra fuera del anillo o pulsa <b>Cancelar</b></td></tr>
<tr><td>Arrastrar el vacío</td><td>Mover la cámara</td></tr>
<tr><td>Doble toque en el vacío</td><td>Vaciar la selección y cancelar un <b>Enviar</b> pendiente</td></tr>
<tr><td>Pellizco con dos dedos</td><td>Zoom, anclado entre los dedos. El dedo que queda en la pantalla después sigue moviendo la cámara. Los cuerpos son más fáciles de tocar cuanto más alejado estás. En el panel de Tecnología, arrastrar mueve el <a href="/es/wiki/energy-and-tech">árbol tecnológico</a> y el pellizco lo acerca</td></tr>
<tr><td>Arrastrar desde tu propia base hasta una base amiga</td><td>Abre el dial de envío; <b>Repetir</b> fija un relé de base</td></tr>
<tr><td>Marca <b>lo conquista</b> / <b>lo mejora</b> del dial</td><td>Apunta el envío a justo lo necesario para tomar el objetivo, o en un planeta propio, justo lo necesario para su próximo nivel (lo que hace mantener C); pulsa <b>Enviar</b> para lanzarlo</td></tr>
<tr><td>Botón <b>Repetir</b> del dial</td><td>Cambia el dial para fijar automatización de ataque; su botón de envío se convierte en <b>Fijar</b> (lo que hace mantener ESPACIO). Un Repetir en gris, en el dial o en el <b>SinAuto</b> de la barra de selección, explica por qué al tocarlo</td></tr>
<tr><td>Botón Selección</td><td>Tócalo para encender o apagar el modo selección. El interruptor <b>Añadir a la selección</b> de su barra es el trabajo de Mayús en un teclado</td></tr>
</tbody>
</table>
<p>Mientras arrastras un lanzamiento, el indicador se dibuja encima del dedo en vez de debajo, y el
mapa se desplaza si el arrastre se acerca al borde de la pantalla, salvo sobre los botones de mapa. En Android, una vibración corta marca el inicio de un arrastre, que un
objetivo válido llegue bajo el dedo, que el dial se enganche a una marca, y un envío.</p>

<h2>Grabar clips</h2>
<p>El botón <b>Grabar</b> entre los botones de herramientas del mapa, o <b>V</b> fuera de un campo de texto, abre el panel de grabación. Allí eliges el encuadre (vertical 9:16, horizontal 16:9 o cuadrado), la duración (15, 30 o 60 segundos), un modo de cámara y si los <b>Subtítulos</b> están activados. <b>Grabar</b> inicia el clip y cierra el panel. Mientras se graba, todo lo que queda fuera del encuadre se oscurece, y una etiqueta arriba muestra el tiempo transcurrido y un botón <b>Detener</b>. El clip termina solo al llegar a la duración elegida y el panel se reabre sobre él.</p>
<p>El clip contiene el mapa, con sus propias marcas como las rutas y los anillos de selección. La interfaz del juego, la etiqueta incluida, no aparece. El nombre del sitio, swarm-mmo.com, queda en una esquina. Con los subtítulos activados, una línea nombra lo que muestra la cámara: el número de sondas de un enjambre al que sigue, o «Agujero negro», «Meteorito» o «Base neutral».</p>
<p>Modos de cámara:</p>
<ul>
<li><b>Manual</b>: tú mueves la cámara.</li>
<li><b>Director</b>: la cámara elige los momentos por sí sola. Va a los ataques a punto de aterrizar, los mayores primero y los tuyos y los de tu clan antes que los de otros, a los agujeros negros que se pueden tomar o son inestables, a los meteoritos y a las bases neutrales. Solo conoce lo que el juego ya ha cargado: lo que hay cerca de la vista, los agujeros negros, meteoritos y bases de todo el mapa, y los enjambres enviados por ti o dirigidos a ti. Se pueden ajustar <b>Mi bando</b> o <b>Todos</b> y los tipos de momentos.</li>
<li><b>Selección</b>: se queda en el planeta o sol seleccionado.</li>
<li><b>Próximo lanzamiento</b>: espera tu próximo enjambre y lo sigue desde el lanzamiento hasta el aterrizaje.</li>
<li><b>Aterrizaje pronto</b>: lista los ataques en vuelo con su número de sondas y los segundos hasta el aterrizaje; tocar uno lo sigue.</li>
<li><b>Movimiento de cámara</b>: fija una vista inicial y una final, elige 5, 10 o 20 segundos y pulsa reproducir; la cámara se mueve suavemente de una a otra.</li>
</ul>
<p>Cualquier desplazamiento, zoom o toque en el mapa te devuelve la cámara desde cualquiera de estos modos. Durante la grabación, la cámara se desliza hasta donde la mueves en lugar de saltar, y los cortes del director también.</p>
<p><b>Conservar el último minuto</b> es un interruptor que graba en segundo plano. El botón <b>Clip</b> de la etiqueta guarda entonces los últimos 30 a 60 segundos de lo mostrado.</p>
<p>El clip terminado se reproduce en el panel con <b>Compartir</b>, <b>Descargar</b> y <b>Descartar</b>. Compartir abre el menú de compartir del dispositivo con el clip y tu enlace de invitación, el mismo del panel de skins. Donde el navegador no puede compartir archivos, Compartir descarga el clip y copia en el portapapeles el texto con el enlace de invitación. Los clips son MP4 si el navegador lo admite y WebM en caso contrario. Se crean en tu dispositivo y no se sube nada. Algunos navegadores no pueden grabar un canvas; el panel dice entonces que el navegador no puede grabar el mapa.</p>

<h2>Paneles</h2>
<p>Los paneles se abren en una columna a la derecha, o como una hoja desde abajo en un móvil en vertical, y abrir otro panel cambia directamente a él. <b>Escape</b> cierra lo que esté más arriba: primero un diálogo, luego un panel, luego un menú radial abierto; si no hay nada abierto vacía la selección, y pulsarlo otra vez después de eso apaga el modo Selección.</p>
<p>La entrada <b>Construir</b> del menú de tu propia base abre el panel de construcción. Muestra cuántas ranuras se usan del total de la base, el mantenimiento y la energía que aporta, y una fila por línea con sus pasos, lo que hace el paso actual y un botón: <b>Construir</b>, <b>Mejorar a</b> el siguiente paso o <b>Completo</b> cuando la línea está terminada. Un botón en gris dice por qué: la base necesita más ranuras y qué nivel hace falta, o hay que abastecerla antes. Construir pide confirmación una vez, porque no se puede deshacer.</p>
<h2>Chat y rechazos</h2>
<p>Haz clic en el nombre de quien envía un mensaje en el chat para abrir su ficha. Una ficha abierta desde la clasificación, el panel de clan o el chat vuelve a ese panel al cerrarla. Los insultos discriminatorios y los insultos graves en el chat global y en el de clan se sustituyen por asteriscos; las palabrotas corrientes no. Puedes enviar hasta ${b.chatBurstMax} mensajes seguidos y después uno cada ${b.chatRegenSeconds} segundos; el chat global y el de clan comparten el mismo límite. Repetir tu mensaje anterior en menos de ${b.chatDuplicateSeconds} segundos se rechaza.</p>
<p>En el chat global y en el de clan hay un interruptor <b>Traducir mensajes</b>, desactivado por defecto; es un icono de traducción al principio del cuadro de mensaje, a la izquierda de donde escribes. Al activarlo, tu navegador traduce a tu idioma de interfaz los mensajes de otros jugadores, en tu dispositivo; no se envía nada al servidor del juego. Cada mensaje traducido indica de qué idioma viene, y <b>Ver original</b> devuelve ese mensaje a su texto. Tus propios mensajes y los que el navegador no identifica con seguridad se quedan como están. El interruptor solo aparece en navegadores con traducción integrada, ahora Chrome y Edge en escritorio. La primera vez que aparece un idioma, sobre los mensajes sale un botón <b>Descargar</b> que nombra los idiomas. Un clic los descarga, y al terminar esos mensajes se traducen.</p>
<p>Cuando el servidor rechaza algo que intentaste, como una invitación de clan a alguien ya invitado, una compra o un mensaje, aparece un aviso en la parte de abajo de la pantalla. Un mensaje de chat rechazado vuelve a aparecer en el campo de texto.</p>
<h2>Instalar como aplicación</h2>
<p>El icono de descarga de la navegación instala SWARM en cualquier dispositivo compatible,
y lo abre a pantalla completa sin la barra de direcciones del navegador. En el móvil, una ventana
emergente ofrece lo mismo en cada carga; <b>Cerrar</b> la descarta para esa carga y <b>No volver a
mostrar</b> la desactiva para siempre. Durante el tutorial, la ventana espera a que el tutorial termine. En iOS, donde no existe instalación con un solo toque,
tanto el icono como la ventana emergente explican en su lugar cómo añadirlo a la pantalla de
inicio desde el menú Compartir.</p>

<h2>Visión del color</h2>
<p>El panel <b>Cuenta</b> tiene un ajuste <b>Visión del color</b>, con una paleta para daltonismo rojo-verde o azul-amarillo y un modo de alto contraste. Cubre los colores por relación del mapa, los colores de los jugadores, el color de advertencia de los meteoritos, las bases abandonadas y los temporizadores de meteoritos, el gris de los cuerpos neutrales, y los colores de bien y mal en los paneles y registros; en los modos para daltonismo, los registros ahora se colorean solo por malo, bueno o entrante, no por tipo de cuerpo.</p>
<h2>Accesibilidad</h2>
<p>El juego se puede jugar solo con el teclado y funciona con lector de pantalla; <a href="/es/wiki/accessibility">Accesibilidad</a> explica un primer turno. El <a href="/es/wiki/strategy">panel <b>Enfoque</b></a> es una vía de entrada. Pulsa <b>F</b> fuera de un campo de texto para abrirlo o cerrarlo. El primer Tab lleva a un enlace <b>Ir al panel Enfoque</b>, así no hace falta pasar por todo el mapa con Tab para llegar hasta él.</p>
<p>Cada uno de tus cuerpos en la lista del panel tiene tres botones: <b>Acciones</b> abre su menú, el mismo anillo que abre un toque en el mapa (mejorar, automejora, ceder, nombrar, seleccionar y demás); <b>Objetivos</b> lista los cuerpos a los que puede enviar, más cercanos primero, cada uno con su dueño, nivel, guarnición y distancia, y cuántas sondas lo toman o lo suben de nivel; y <b>Seleccionar</b> lo añade a la selección. Cada objetivo tiene su propio botón <b>Enviar…</b>, que abre el <a href="/es/wiki/attacking">dial de envío</a> sobre él; con una selección activa, <b>Enviar…</b> envía toda la selección hacia allí en su lugar. La lista de objetivos solo cubre lo que se ha cargado en el mapa cerca del origen, así que abrirla mueve la cámara hasta allí y la lista se completa a medida que se carga la zona.</p>
<p>El dial de envío y los menús radiales también funcionan por teclado. En el dial, las flechas mueven la puntería un 1% (un paso mayor mientras se fija un umbral de automatización), Re Pág y Av Pág la mueven un 10%, Inicio y Fin saltan a los extremos, Tab llega a <b>Cancelar</b>, <b>Repetir</b> y <b>Enviar</b>, e Intro envía la cantidad marcada; los números y C siguen enviando al instante. Un lector de pantalla lo lee como un control deslizante, con el porcentaje, cuántas sondas envía y cuántas llegan, y el tiempo de viaje. En un menú radial, las flechas mueven el foco entre sus botones, Intro pulsa el que tiene el foco, y Escape lo cierra; el coste o requisito de un botón se lee junto con él.</p>
<p>Los diálogos y paneles se anuncian al abrirse, y el foco del teclado vuelve a donde estaba en cuanto se cierran. Los rechazos, una conexión perdida y el límite de ráfagas de acciones se leen en voz alta, junto con los mensajes de chat nuevos y las entradas nuevas del panel <a href="/es/wiki/notifications">Registro</a>: ataques, capturas, pérdidas, enjambres entrantes y eventos de clan. El panel <b>Cuenta</b> tiene un interruptor, <b>Leer eventos del juego para lectores de pantalla</b>, activado por defecto.</p>
<h2>Teclado y lector de pantalla</h2>
<p>El modo de cursor de mapa recorre el propio mapa con el teclado, con cada cuerpo leído en voz alta en cuanto el cursor lo alcanza. Actívalo o desactívalo con <b>M</b> fuera de un campo de texto, con el botón <b>Cursor</b> en los controles del mapa, abajo a la derecha, o pulsando Tab hasta el mapa; el navegador recuerda si está activado. En el modo, las flechas saltan de cuerpo en cuerpo en vez de mover la cámara; WASD sigue moviéndola. Cada salto se lee en voz alta, con dirección, distancia y el cuerpo, y también se muestra en un subtítulo al pie del mapa. El cursor en sí es un anillo blanco pulsante alrededor del cuerpo. Al hacer clic en un cuerpo con el modo activado, el cursor se coloca ahí.</p>
<table>
<thead><tr><th>Tecla</th><th>Acción</th></tr></thead>
<tbody>
<tr><td>M (fuera de un campo de texto), el botón Cursor, o Tab hasta el mapa</td><td>Activa o desactiva el modo de cursor de mapa</td></tr>
<tr><td>Flechas</td><td>Salta al cuerpo más cercano en esa dirección y lo lee en voz alta, con su dirección y distancia; con una selección activa, también cuánto tardaría un envío desde ella, o que el objetivo está fuera de alcance. Si no hay nada cargado en esa dirección, lo dice y mueve la vista hacia allí para que la siguiente pulsación encuentre lo que cargue</td></tr>
<tr><td>Mayús + flechas</td><td>Salta solo a cuerpos con la misma relación de dueño que el actual: tuyo, aliado, enemigo o neutral</td></tr>
<tr><td>Re Pág / Av Pág</td><td>Recorre tus propios cuerpos</td></tr>
<tr><td>Inicio</td><td>Salta a tu cuerpo más fuerte</td></tr>
<tr><td>R</td><td>Lee lo que hay en un radio de 60 unidades de rejilla, por punto cardinal y por dueño, con el más cercano en cada dirección</td></tr>
<tr><td>L</td><td>Lee dónde está el cursor: su galaxia y posición en ella, o en el espacio profundo el borde de galaxia más cercano, y tu cuerpo propio más cercano</td></tr>
<tr><td>I</td><td>Lee los enjambres hostiles entrantes, en el cuerpo del cursor si es tuyo o si no en cualquiera de los tuyos, el más próximo primero</td></tr>
<tr><td>Espacio</td><td>Añade el cuerpo bajo el cursor a la selección, o lo quita</td></tr>
<tr><td>Intro</td><td>Con una selección activa, la envía al cuerpo de aquí y abre el dial de envío; sin ella, abre el menú del cuerpo (si es tuyo) o la ficha del dueño</td></tr>
</tbody>
</table>`,
      related: ["strategy", "automation", "getting-started", "notifications"],
    },
    {
      page: "accessibility",
      slug: "accessibility",
      nav: "Accesibilidad",
      title: "Jugar con un lector de pantalla" + SUFFIX,
      description:
        "Cómo jugar a Swarm MMO con el teclado y un lector de pantalla: el cursor de mapa, enviar sondas, mejorar y oír los ataques según ocurren.",
      heading: "Accesibilidad",
      lead: "Cómo jugar con el teclado y un lector de pantalla.",
      body: `
<h2>El juego en breve</h2>
<p>El mapa es una galaxia de cuerpos: planetas, soles, bases, meteoritos y un agujero negro en el centro de cada galaxia. Empiezas con un planeta natal. Cada planeta que tienes produce sondas con el tiempo. Enviar sondas a otro cuerpo lo ataca, y si llegan las suficientes, lo tomas. Otros jugadores hacen lo mismo a tu alrededor. El objetivo a largo plazo es tomar todos los soles de una galaxia y después su agujero negro (ver <a href="/es/wiki/getting-started">Primeros pasos</a>).</p>
<h2>Activar el cursor de mapa</h2>
<p>Pulsa <b>M</b> en cualquier sitio fuera de un campo de texto. Oyes "Cursor de mapa activado", seguido del cuerpo más cercano al centro de la vista. Pulsa <b>M</b> otra vez para desactivarlo. El juego recuerda el ajuste para la próxima vez.</p>
<p>Mientras el cursor está activado, las flechas saltan de cuerpo en cuerpo en lugar de mover el mapa.</p>
<h2>Tu primer turno</h2>
<ol>
<li>Pulsa <b>Inicio</b>. El cursor salta a tu planeta más fuerte; al empezar, es tu planeta natal.</li>
<li>Pulsa <b>R</b> para oír lo que tienes alrededor, ordenado por dirección: cuántos de los cuerpos son tuyos, aliados, enemigos o neutrales, y a qué distancia está el más cercano.</li>
<li>Pulsa <b>Espacio</b> para seleccionar tu planeta natal. Oyes "1 seleccionado".</li>
<li>Usa las flechas para ir a un <b>planeta neutral</b>. Como tu planeta está seleccionado, cada lectura termina ahora con lo que tardaría un envío, o dice que el objetivo está fuera de alcance.</li>
<li>Pulsa <b>Intro</b> sobre el objetivo. Se abre el <a href="/es/wiki/attacking">dial de envío</a>. Las flechas cambian la cantidad un 1%, y Re Pág y Av Pág un 10%. Intro envía esa cantidad. Atajos: <b>0</b> envía todo, y <b>C</b> envía justo lo necesario para tomar el objetivo.</li>
<li>Pulsa <b>Escape</b> para vaciar la selección cuando termines.</li>
</ol>
<h2>Orientarse</h2>
<table>
<thead><tr><th>Tecla</th><th>Acción</th></tr></thead>
<tbody>
<tr><td>Flechas</td><td>Van al cuerpo más cercano en esa dirección. Cada salto dice la dirección, la distancia en celdas de la rejilla y el cuerpo: dueño, tipo, nombre, nivel y guarnición. Por ejemplo: "noreste, 14 celdas: planeta (enemigo) Vega, nivel 12", seguido de su guarnición y su dueño</td></tr>
<tr><td>Mayús + flechas</td><td>Van solo a cuerpos con la misma relación de dueño que el actual. Por ejemplo, de un planeta enemigo al siguiente cuerpo enemigo</td></tr>
<tr><td>Re Pág / Av Pág</td><td>Recorren tus propios cuerpos uno a uno</td></tr>
<tr><td>Inicio</td><td>Vuelve a tu cuerpo más fuerte</td></tr>
<tr><td>L</td><td>Dónde estás: en qué galaxia, a qué distancia de su centro y en qué dirección, a qué distancia del borde, y dónde está tu cuerpo propio más cercano</td></tr>
</tbody>
</table>
<p>Si en una dirección no hay nada cerca, oyes "Nada cargado hacia el ..." y la vista se mueve hacia allí. Pulsa la misma flecha un momento después para encontrar lo que haya aparecido.</p>
<h2>Mejorar y otras acciones</h2>
<p>Vacía primero cualquier selección. Después ve a uno de tus cuerpos y pulsa <b>Intro</b> para abrir su menú. Las flechas se mueven entre sus botones, como Mejorar (su coste se lee con él), Automejora, Dar y Nombrar. <b>Intro</b> pulsa el botón y <b>Escape</b> cierra el menú. En <a href="/es/wiki/planets">Planetas</a> está lo que hace una mejora.</p>
<h2>Mantenerse al tanto</h2>
<ul>
<li><b>I</b> lista los enjambres hostiles que vienen hacia ti, el más próximo primero, con la dirección de la que llegan y cuánto falta para que lleguen.</li>
<li>Los ataques, capturas, pérdidas y enjambres entrantes se leen en voz alta según ocurren. Puedes desactivarlo en el panel <b>Cuenta</b>.</li>
<li>Si el cuerpo bajo el cursor cambia de dueño, oyes "Cambió de manos".</li>
</ul>
<h2>Otras vías de entrada</h2>
<ul>
<li><b>F</b> abre el panel Enfoque, que lista tus cuerpos y a qué puede atacar cada uno. Es útil cuando quieres listas en lugar de recorrer el mapa.</li>
<li><b>?</b> abre la lista de todas las teclas. <a href="/es/wiki/controls">Controles</a> tiene las tablas completas.</li>
<li><b>Escape</b> retrocede un paso cada vez: cierra un menú abierto, después vacía la selección y luego desactiva el cursor de mapa.</li>
</ul>`,
      related: ["controls", "getting-started", "attacking", "notifications"],
    },
    {
      page: "notifications",
      slug: "notifications",
      nav: "Registro y notificaciones",
      title: "Registro y notificaciones" + SUFFIX,
      description:
        "El registro de Swarm MMO anota lo que ha pasado en tus planetas, soles y agujeros negros. Agrupa suscripciones, silencia avisos y activa las notificaciones.",
      heading: "Registro y notificaciones",
      lead: "El registro anota lo que ha pasado en los cuerpos que tienes, y de qué se te avisa.",
      body: `
<p>La entrada <b>Registro</b> de la navegación abre el panel de registro. Lista los sucesos en los cuerpos que tienes, del más reciente al más antiguo, y lleva un punto mientras haya algo sin leer. Se guardan tus últimas <b>${b.logsKept}</b> entradas. Cada entrada con un lugar lo muestra como «en x, y» con un botón <b>Ver</b> que mueve el mapa allí, en cualquier dispositivo. Una entrada de Clan o de Centro de mando no tiene ningún lugar que mostrar.</p>
<h2>Suscripciones</h2>
<p>La sección <b>Suscripciones</b>, arriba en el panel, elige qué sucesos se anotan, en cinco grupos:</p>
<ul>
<li><b>Planetas:</b> atacado, conquistado, perdido, reforzado y un ataque en camino hacia uno de los tuyos.</li>
<li><b>Soles:</b> los mismos cinco para los <a href="/es/wiki/suns">soles</a>.</li>
<li><b>Agujeros negros:</b> otra vez los mismos cinco, más <b>Agujero negro inestable</b> cuando el tuyo empieza a consumir su propia guarnición, indicando cuántas horas le quedan, y <b>Galaxia colapsada</b> si esa guarnición se agota; aparte porque perder uno te cuesta la galaxia.</li>
<li><b>Clan:</b> invitaciones, entrar, ser expulsado, y un cuerpo dado o recibido de un compañero de clan, y sucesos de <b>Pacto de no agresión</b>: ofrecido, aceptado, cancelado, oferta descartada, terminado y un enjambre perdido por un pacto (ver <a href="/es/wiki/clans">Clanes</a>).</li>
<li><b>Otros:</b> un <a href="/es/wiki/meteorites">meteorito</a> que paga, una invitación que paga, una línea por cada tirada del <a href="/es/wiki/command-center">Centro de mando</a> y una por cada aviso de una vigilancia.</li>
</ul>
<p>Cada grupo tiene un interruptor que silencia o devuelve todo lo suyo de una vez. Abre un grupo para ajustar sus entradas una por una.</p>
<p>Silenciar impide que el suceso se anote siquiera, así que no llega al panel y no manda notificación. Las entradas ya guardadas vuelven cuando reactivas el tipo; lo que pasó entretanto no está.</p>
<p>Cuando el mismo jugador vuelve a atacar, apoyar o lanzar contra tus planetas, soles, bases o agujeros negros, y su entrada anterior de ese tipo sigue sin leer en cualquier cuerpo de esa clase (cualquiera de tus planetas, cualquiera de tus soles, etc.) y su último suceso tiene menos de ${b.logGroupMinutes} minutos, el nuevo suceso se añade a esa entrada en lugar de crear una propia. La entrada muestra el total de sondas, supersondas o megasondas y cuántas veces ocurrió, y sube al principio del panel, señalando el último cuerpo alcanzado. Abrir el registro marca todo como leído, así que el siguiente suceso inicia una entrada nueva. Las conquistas, las pérdidas y las entradas de Clan, Base y Centro de mando nunca se fusionan.</p>
<h2>Notificaciones push</h2>
<p>Debajo de las suscripciones hay un interruptor de <b>notificaciones push</b>, en los navegadores que las admiten. Con él activo, el primer suceso de un grupo llega como notificación en ese dispositivo, y cada repetición fusionada actualiza esa notificación en silencio, sin sonido ni vibración, en lugar de enviar otra. Es por dispositivo, así que activarlo en el móvil deja el ordenador como estaba, y un tipo silenciado no manda nada. Puede haber hasta <b>${b.pushDevices}</b> dispositivos registrados a la vez; si lo activas en uno más, el que lleva registrado más tiempo deja de recibir notificaciones.</p>
<p>Una vigilancia del <a href="/es/wiki/command-center">Centro de mando</a> también puede enviar un correo cuando avisa, si marcas <b>Avisarme también por correo</b> en su preset.</p>`,
      related: ["controls", "attacking", "black-holes", "clans"],
    },
    {
      page: "rules",
      slug: "rules",
      nav: "Reglas",
      title: "Reglas" + SUFFIX,
      description:
        "Las reglas de Swarm MMO: sin trampas ni bots, sin chat abusivo, sin nombres ofensivos, sin acoso a otros jugadores. Las sanciones van de aviso a expulsión.",
      heading: "Reglas",
      body: `
<ul>
<li><b>Sin trampas ni bots:</b> nada de bots, scripts, macros, extensiones del navegador ni clientes modificados que jueguen por ti, y nada de aprovechar fallos. Las automatizaciones del juego y el <a href="/es/wiki/command-center">Centro de mando</a> están permitidos.</li>
<li><b>Sin chat abusivo:</b> nada de acoso, insultos, amenazas ni discurso de odio, ni en el chat global ni en el del clan.</li>
<li><b>Sin nombres ofensivos:</b> vale para tu nombre de usuario, el nombre de tu clan y los nombres que pones a los cuerpos del mapa.</li>
<li><b>Sin acoso a otros jugadores:</b> estropear el juego a otros jugadores a propósito de formas que no forman parte del juego normal. Atacar a un jugador, quitarle sus soles y borrar su imperio forma parte del juego normal.</li>
</ul>
<p>Para denunciar a un jugador que incumple una de ellas, pulsa <b>Denunciar</b> en su tarjeta de jugador o en uno de sus mensajes del chat global y elige la regla como motivo.</p>
<h2>Sanciones</h2>
<p>Los moderadores eligen la sanción según lo ocurrido y si ya había pasado antes. Cada sanción queda en el registro de moderación público con su motivo; <a href="/es/wiki/moderation">Moderación</a> da los detalles.</p>
<ul>
<li><b>Advertencia:</b> un mensaje que ves la próxima vez que abres el juego.</li>
<li><b>Silenciar:</b> no puedes escribir en el chat global ni en el del clan, durante un tiempo fijado de hasta <b>${b.modBanDays} días</b>.</li>
<li><b>Restablecer nombre:</b> tu nombre de usuario pasa a ser un nombre generado <b>Guest-...</b> y se borran los nombres que pusiste a cuerpos.</li>
<li><b>Vetar:</b> una suspensión por un tiempo fijado de hasta <b>${b.modBanDays} días</b>. No puedes atacar, mejorar, chatear, cambiar nombres ni empezar de nuevo. Conservas tu imperio y tus automatizaciones siguen funcionando.</li>
<li><b>Expulsión del juego:</b> cada planeta, sol, base y agujero negro que tengas pasa a ser neutral, abandonas tu clan y la cuenta queda vetada para siempre. Con la dirección de correo y el dispositivo no se puede crear una cuenta nueva.</li>
</ul>`,
      related: ["moderation", "automation", "command-center", "clans"],
    },
    {
      page: "moderation",
      slug: "moderation",
      nav: "Moderación",
      title: "Moderación" + SUFFIX,
      description:
        "Los moderadores de Swarm MMO advierten, silencian, vetan y expulsan jugadores. Qué hace cada acción, cuáles exigen dos moderadores y los límites diarios.",
      heading: "Moderación",
      body: `
<p>Los moderadores son jugadores nombrados por el dueño del juego. Muestran una insignia <b>Mod</b> junto a su nombre en el chat y en su tarjeta de jugador. Un moderador no puede actuar sobre sí mismo, sobre otro moderador ni sobre el dueño, y toda acción necesita un motivo por escrito.</p>
<h2>Dónde actúan los moderadores</h2>
<p>Haz clic en un jugador en el mapa, en la clasificación o en un nombre del chat para abrir su tarjeta de jugador; las acciones del moderador están ahí. El panel <b>Moderación</b>, que se abre desde el panel <b>Cuenta</b>, lista las propuestas abiertas que esperan a un segundo moderador y el registro de moderación.</p>
<h2>Acciones</h2>
<ul>
<li><b>Advertir:</b> el jugador ve un mensaje la próxima vez que abre el juego y lo descarta.</li>
<li><b>Borrar un mensaje de chat:</b> elimina un mensaje del chat global.</li>
<li><b>Restablecer el nombre:</b> el nombre de usuario pasa a ser un nombre generado <b>Guest-...</b> y se borran todos los nombres que el jugador puso a cuerpos.</li>
<li><b>Silenciar:</b> el jugador no puede escribir en el chat global ni en el del clan.</li>
<li><b>Vetar:</b> el jugador no puede atacar, mejorar, chatear, cambiar nombres ni empezar de nuevo. Sus automatizaciones y los ajustes guardados del Centro de mando que estén programados siguen funcionando, y aún puede desactivar automatizaciones.</li>
<li><b>Restablecer automatizaciones:</b> borra todas las automatizaciones de relé y de mejora y quita la programación de todos los ajustes guardados del Centro de mando. Los ajustes guardados se conservan.</li>
<li><b>Expulsar:</b> cada planeta, sol, base y agujero negro del jugador pasa a ser neutral y conserva sus sondas. Sus enjambres y automatizaciones se borran, abandona su clan (un clan que dirigía se disuelve) y queda vetado de forma permanente. Con la dirección de correo y el dispositivo de invitado no se puede crear una cuenta nueva.</li>
</ul>
<h2>Denunciar a un jugador</h2>
<p>Pulsa <b>Denunciar</b> en la tarjeta de otro jugador, o en uno de sus mensajes del chat global, para avisar a los moderadores. Elige un motivo (trampas o bots, chat abusivo, nombre ofensivo, acoso a otros jugadores u otro) y añade una nota si quieres. Una denuncia hecha desde un mensaje del chat incluye ese mensaje, así que los moderadores pueden leerlo aunque el chat ya haya avanzado.</p>
<p>Solo los moderadores ven las denuncias; tú ves las tuyas como <b>Has denunciado a este jugador</b> en la tarjeta. Puedes tener una denuncia abierta por jugador y presentar como máximo <b>${b.modReportsPerDay}</b> en 24 horas, contadas desde la primera. Los jugadores vetados no pueden denunciar.</p>
<p>Las denuncias aparecen en la cola <b>Denuncias</b>, al principio del panel <b>Moderación</b>, agrupadas por jugador y con los más denunciados primero. Una denuncia se cierra cuando un moderador actúa contra ese jugador, cuando un moderador la descarta (el descarte queda en el registro de moderación) o pasados <b>${b.modReportExpiryDays} días</b>.</p>
<h2>Un moderador o dos</h2>
<p>Un moderador por sí solo puede advertir, borrar un mensaje, restablecer un nombre, restablecer automatizaciones y silenciar o vetar hasta por <b>${b.modSoloBanHours} horas</b>. También puede levantar un veto o un silencio que un solo moderador impuso.</p>
<p>Un segundo moderador tiene que aprobar un veto o silencio de más de ${b.modSoloBanHours} horas (el máximo es de <b>${b.modBanDays} días</b>), una expulsión y el levantamiento de un veto o silencio que necesitó a dos moderadores. La acción se ejecuta en cuanto el segundo moderador la aprueba. Una propuesta que nadie aprueba se descarta tras <b>${b.modProposalExpiryHours} horas</b>.</p>
<h2>Límites diarios</h2>
<p>En cualquier periodo de 24 horas, un moderador puede actuar solo como máximo <b>${b.modSoloSanctionsPerDay}</b> veces en advertencias, mensajes borrados, restablecimientos de nombre, silencios y vetos, y <b>${b.modSoloResetsPerDay}</b> veces en restablecimientos de automatizaciones. Pasado ese número, cada acción adicional necesita a un segundo moderador.</p>
<h2>Registro público</h2>
<p>Cada acción queda anotada en el registro de moderación, que puede leer cualquier jugador. Los vetos también son públicos: la tarjeta de un jugador vetado lo indica. Si el dueño retira el rol a un moderador, se levantan los vetos y silencios que ese moderador impuso solo.</p>
<h2>Si te vetan</h2>
<p>Un jugador vetado ve una pantalla con el motivo y la hora en que termina el veto, o con la indicación de que es permanente.</p>`,
      related: ["rules", "controls", "automation", "clans", "notifications"],
    },
    {
      page: "cosmetics",
      slug: "cosmetics",
      nav: "Créditos y skins",
      title: "Créditos y skins" + SUFFIX,
      description:
        "Los créditos son la moneda premium opcional de Swarm MMO para skins, gestos y colores. Cómpralos, gánalos con meteoritos y misiones o invitando a jugadores.",
      heading: "Créditos y skins",
      body: `
<p>Los créditos compran cosmética y herramientas para llevar un imperio que ya tienes. Nunca dan sondas, producción ni fuerza de combate.</p>
<h2>Qué compran</h2>
<ul>
<li><b>Skins:</b> aspectos animados para tus planetas, soles y enjambres que ve todo el mundo. Míralos en vivo antes de comprar.</li>
<li><b>Efectos de partículas:</b> un modificador que se añade a cualquier skin y cambia el aspecto de sus partículas individuales: brillo o estela.</li>
<li><b>Gestos:</b> calavera, cerebro y bomba, además de los seis gratis descritos más abajo.</li>
<li><b>Color:</b> recolorea tu imperio (${b.setColourCredits} créditos por cambio). El control deslizante muestra los colores tal como se verán en tu modo de <b>Visión del color</b> actual. Con un modo de <b>Visión del color</b> distinto de Predeterminado, tu color se muestra más claro, en mayor o menor medida según su tono, solo en tu propia pantalla.</li>
<li><b>Reiniciar mejoras:</b> desde el panel de Tecnología, recupera toda la energía gastada en tecnología y vuelve al nivel 0 (${b.upgradeResetCredits} créditos).</li>
<li><b>Reembolsar una tecnología:</b> desde el panel de Tecnología, vuelve una tecnología al nivel 0 y recupera su energía (${b.techRefundCredits} créditos). Una tecnología de la que depende otra solo se puede reembolsar después de reembolsar las que dependen de ella.</li>
<li><b><a href="/es/wiki/command-center">Centro de mando:</a></b> selecciona planetas, soles, agujeros negros y bases por condición y aplica una acción a todos, ejecuta una consulta guardada con temporizador o con un evento, o vigila una condición y recibe una línea en el registro cuando se cumple (${b.commandCentreCredits} créditos por ${b.commandCentreDays} días, o ${b.commandCentreDayCredits} por un solo día).</li>
<li><b>Impulso de regeneración de CPU:</b> regeneración de CPU del Centro de mando x${b.cpuBoostMultiplier} durante ${b.cpuBoostHours} horas (${b.cpuBoostCredits} créditos), mientras el Centro de mando esté alquilado.</li>
</ul>
<h2>De dónde salen</h2>
<p>Se compran en el panel Personalizar (el icono de la paleta) o se ganan de tres formas:</p>
<ul>
<li>Mantener un <a href="/es/wiki/meteorites">meteorito</a> durante su hora: ${b.meteoriteReward} crédito.</li>
<li>Terminar cada una de las cinco <a href="/es/wiki/getting-started">misiones</a>: ${b.questReward} créditos cada una, una sola vez.</li>
<li>Invitar a un jugador que alcance ${b.referralQualifyEnergy} de energía total: ${b.referralReward} créditos.</li>
</ul>
<p>Ganarlos funciona con una cuenta de invitado, y los que ganas como invitado te acompañan a la cuenta con la que entres. Gastarlos exige un correo verificado: en una cuenta de invitado, comprar, recolorear y reiniciar tecnología siguen desactivados, y el botón dice por qué.</p>
<p>Los paquetes de créditos muestran su precio en la moneda del idioma y la región de tu navegador, y en dólares estadounidenses cuando no hay coincidencia. La página de pago cobra en la moneda local del lugar desde el que pagas, así que el importe allí puede diferir del del panel. Cuando Stripe tiene que convertir, añade una comisión de conversión del 2 al 4%; pagar en la moneda original la evita. El pago también acepta Alipay y cobra en yuanes chinos cuando pagas desde China. El paquete que da más créditos por el dinero lleva la etiqueta <b>Mejor oferta</b>. De vez en cuando hay una oferta de bonificación: cada paquete da créditos extra al precio normal, y el panel muestra la bonificación de cada paquete junto con el tiempo restante. Las ofertas empiezan en momentos irregulares y en fechas fijas, como Navidad a partir del 24 de diciembre. Mientras hay una activa, al iniciar una sesión se abre una ventana emergente con las mismas ofertas.</p>
<h2>Enlaces de invitación</h2>
<p>El panel Personalizar también tiene tu enlace de invitación, <code>swarm-mmo.com/?ref=CODE</code>. Cuando alguien abre una cuenta nueva por él y alcanza <b>${b.referralQualifyEnergy} de energía total</b>, te llevas <b>${b.referralReward} créditos</b>. No hay límite de invitaciones por las que te pueden pagar. Las invitaciones pagan el doble, <b>${b.referralCampaignReward} créditos</b>, durante los eventos de invitación: tres días desde San Valentín (${b.inviteValentinesDay} de febrero) y desde el Día Internacional de la Amistad (${b.inviteFriendshipDay} de julio), y en momentos aleatorios, más o menos una vez al mes. La cuenta nueva tiene que abrirse mientras dura un evento; paga el importe doble aunque alcance el umbral después. Mientras hay un evento en curso, la línea de invitación del panel Personalizar muestra el importe doble y el tiempo restante.</p>
<p>La energía sale de los soles a 1 por sol y minuto, así que ese listón son unas ${b.referralQualifyHours} horas manteniendo uno. La recompensa llega bastante después de que la persona se registre, y solo si se queda. En ese mismo panel ves a cuánta gente has invitado y cuántas invitaciones han pagado.</p>
<h2>Gestos</h2>
<p>Un gesto es un pequeño símbolo que fijas en uno de tus propios cuerpos: un planeta, un sol, una base, un meteorito o un agujero negro. Todos en el mapa lo ven justo encima del cuerpo durante <b>${b.emoteLifetimeMinutes} minutos</b>, y después se desvanece y desaparece.</p>
<p>Abre el dial de tu propio planeta, sol, base o agujero negro y elige <b>Gesto</b> para escoger uno. Hacer clic en tu propio meteorito abre directamente el dial de gestos. El dial ofrece seis gestos gratis (escudo, espadas cruzadas, cara enfadada, cara riendo, signo de interrogación, signo de exclamación) más los que hayas comprado. Un cuerpo lleva como mucho un gesto a la vez; elegir otro lo sustituye y reinicia el tiempo, y <b>Limpiar</b> lo quita antes de tiempo. Puedes tener hasta <b>${b.emoteMaxActive}</b> gestos a la vez en el mapa, y un gesto desaparece si el cuerpo que lo lleva cambia de dueño o sale del mapa.</p>
<p>Otros tres, calavera, cerebro y bomba, se venden por créditos bajo <b>Gestos</b> en el panel Personalizar, y se suman al dial en cuanto los compras.</p>
<h2>Nombres</h2>
<p>Abre el dial de tu propio planeta, sol, base o agujero negro y elige <b>Nombrar</b> para darle un nombre, de hasta <b>${b.maxBodyNameLength} caracteres</b>. Deja el campo vacío para quitar el nombre. Un nombre es único en todo el mundo sin distinguir mayúsculas de minúsculas, así que "Vega" y "VEGA" nunca pueden existir a la vez. Nombrar exige un correo verificado, igual que el nombre de usuario. Una cuenta de invitado no tiene la entrada Nombrar.</p>
<p>Un nombre se queda con el cuerpo cuando cambia de dueño por captura o por un regalo a un compañero de clan; solo el dueño actual puede volver a cambiarlo. Aparece bajo el cuerpo en el mapa, como texto emergente cuando el puntero está sobre él, en el centro de su anillo, y en las listas del panel de enfoque y del Centro de mando. El nombre de un agujero negro también pone nombre a su galaxia, que se muestra en el disco de la galaxia en la vista más alejada (véase <a href="/es/wiki/black-holes">Agujeros negros</a>). El nombre desaparece con el cuerpo: una galaxia colapsada pierde todos los nombres que contenía, y una base pierde su nombre al desaparecer. Los meteoritos no se pueden nombrar.</p>`,
      related: ["meteorites", "energy-and-tech", "getting-started", "command-center"],
    },
    {
      page: "command-center",
      slug: "command-center",
      nav: "Centro de mando",
      title: "Centro de mando" + SUFFIX,
      description:
        "El Centro de mando es un panel de alquiler de Swarm MMO que selecciona planetas, soles, agujeros negros y bases por condición y les aplica una acción.",
      heading: "Centro de mando",
      lead:
        "Un constructor de consultas para un imperio demasiado grande para ir haciendo clic. Eliges un tipo, apilas filtros, eliges una acción y la aplicas a todo lo que coincida.",
      body: `
<p>El Centro de mando cuesta <b>${b.commandCentreCredits} créditos por ${b.commandCentreDays} días</b>, o <b>${b.commandCentreDayCredits} créditos por un solo día</b>, y exige una cuenta verificada. Se abre desde Imperio en la navegación. Renovarlo antes de que se acabe suma los días del plan elegido a lo que quede.</p>
<p>El panel se abre sin alquilarlo. Los tipos, los filtros, las acciones y los recuentos funcionan todos, así que puedes montar una consulta y leer lo que haría antes de pagar nada. Aplicar es la parte que activa el alquiler. Las automatizaciones que hayas montado con él siguen funcionando cuando caduca la suscripción.</p>
<p>Cerrar el panel conserva la consulta que estabas montando, así que sigue ahí cuando lo vuelves a abrir, por ejemplo después de cerrarlo para elegir un cuerpo en el mapa con <b>Selección del mapa</b>.</p>

<h2>Selección</h2>
<p>Un tipo cada vez: <b>planetas</b>, <b>soles</b>, <b>agujeros negros</b> o <b>bases</b>. Planetas y soles cubren los tuyos. Agujeros negros y bases cubren todos los del mundo, incluidos los sin dueño y los hostiles, así que el panel sirve además para encontrar la base vacía de un enemigo o un agujero negro sin colapsar.</p>

<h2>Filtro</h2>
<p>Los filtros se combinan con Y. Todos ellos:</p>
<ul>
<li><b>Todos los tipos:</b> sondas por encima o por debajo de un número; a cierta distancia de un punto.</li>
<li><b>Todos los tipos salvo bases:</b> en una galaxia dada. Una base no pertenece a ninguna galaxia, así que este filtro no se le aplica.</li>
<li><b>Planetas y bases:</b> nivel por encima, por debajo o exactamente un número; en el nivel máximo (${b.maxPlanetLevel}); por debajo del máximo; puede pagar su mejora (sondas en un planeta, supersondas en una base, al mismo ritmo).</li>
<li><b>Solo planetas:</b> tiene o no tiene automejora; tiene o no tiene automatización de sondas; inactivo, o sea ninguna de las dos; dentro o fuera del radio de un sol o una base aliada (${b.sunRadius} unidades de rejilla para un sol, hasta ${b.baseRadiusMax} para una base).</li>
<li><b>Planetas y soles:</b> bajo ataque; la automatización apunta al mismo escalón o al de arriba; su umbral está por encima o por debajo de un número; cerca del evento, a menos de una distancia, en un preajuste que se ejecuta con un evento.</li>
<li><b>Soles:</b> tiene o no tiene automatización de supersondas; más de N planetas tuyos dentro del radio del sol.</li>
<li><b>Agujeros negros y bases:</b> tuyos, sin dueño o en manos ajenas.</li>
<li><b>Solo agujeros negros:</b> listos para colapsar; tu control de soles igual o por encima de un porcentaje.</li>
</ul>
<p>Los filtros de galaxia y distancia nombran un sitio en vez de un número, así que los rellenan botones. <b>Selección del mapa</b> lee el planeta o el sol seleccionado en el mapa; <b>Centro de la vista</b> y <b>Galaxia a la vista</b> leen la cámara. La distancia va en unidades de rejilla, la misma unidad en la que se mide el radio de ${b.sunRadius} de un sol.</p>

<h2>Acción</h2>
<p>Una acción por pasada.</p>
<ul>
<li><b>Planetas:</b> activar o quitar la automejora; subir un nivel; subir hasta donde alcance; quitar la automatización de sondas; automatizar hacia el sol aliado más cercano con un umbral de ${b.thresholdMin} a ${b.thresholdMax} (el umbral mínimo sube con el nivel del planeta); automatizar hacia un objetivo elegido en el mapa; enviar un porcentaje de sondas al sol aliado más cercano, a un objetivo elegido, al planeta sin dueño más cercano, al sol sin dueño más cercano o al planeta más cercano de un jugador que elijas; enviar un porcentaje de sondas al cuerpo del evento, en un preajuste que se ejecuta con un evento.</li>
<li><b>Soles:</b> automatizar hacia el agujero negro de la galaxia con un umbral de ${b.thresholdMin} a ${b.thresholdMax}; automatizar hacia un sol elegido; quitar la automatización de supersondas; enviar un porcentaje de la guarnición al agujero negro de la galaxia, a un sol elegido o al sol sin dueño más cercano.</li>
<li><b>Bases:</b> subir un nivel, o subir hasta donde alcance su guarnición. Los módulos se construyen en el panel de construcción de la propia base, y una base no lleva automatización propia, así que mejorar es lo único que hay aquí.</li>
<li><b>Todos los tipos:</b> seleccionar en el mapa lo que coincida, lo que se lo pasa a la barra de selección de siempre; o <b>Avisarme</b>, que convierte el preajuste en una vigilancia.</li>
</ul>
<p>Los agujeros negros no tienen más acción en bloque que seleccionar y vigilar. Colapsar una galaxia sigue siendo un único clic deliberado.</p>
<p>Las acciones por cuerpo resuelven un objetivo distinto para cada uno: cada planeta busca su propio sol aliado más cercano o su propio vecino sin dueño, y cada sol alimenta el agujero negro de su propia galaxia. Las tres acciones sobre objetivos sin dueño son las que expanden, y son las que más CPU cuestan. Enviar al cuerpo sin dueño más cercano pasa de largo uno que los enjambres ya en vuelo, de quien sea, bastan para tomar: las sondas se acumulan en un vecino pesado hasta que cae, y entonces se pasa al siguiente.</p>
<p>Atacar a un jugador concreto funciona igual, contra los planetas de ese jugador: elígelo en la lista junto al porcentaje y cada planeta apunta al más cercano de los suyos dentro de su propia galaxia. Un planeta en cuya galaxia ese jugador no tiene nada no hace nada. No puedes elegirte a ti mismo.</p>

<h2>CPU</h2>
<p>Aplicar un comando gasta CPU. La reserva llega a <b>${b.cpuMax}</b> y se rellena a <b>${b.cpuRegenPerMin} por minuto</b>, así que una reserva vacía vuelve a estar llena en ${b.cpuFullMinutes} minutos. La barra encima de Aplicar muestra lo que queda y lo que costaría el comando que tienes delante.</p>
<p>Un impulso de regeneración está disponible mientras el Centro de mando esté alquilado. Cuesta ${b.cpuBoostCredits} créditos y durante las próximas ${b.cpuBoostHours} horas la reserva se rellena ${b.cpuBoostMultiplier} veces más rápido, a ${b.cpuBoostRegenPerMin} por minuto, así que una reserva vacía queda llena en ${b.cpuBoostFullMinutes} minutos en vez de ${b.cpuFullMinutes}. El tamaño de la reserva no cambia, y comprarlo de nuevo mientras está activo añade otras ${b.cpuBoostHours} horas en lugar de acumularse.</p>
<p>El precio es por cuerpo que la acción cambia de verdad:</p>
<ul>
<li><b>${b.cpuCostOwn} CPU:</b> todo lo que se queda dentro de tu imperio: poner o quitar automatizaciones, mejorar planetas y bases, y enviar a tus propios soles, agujeros negros o a un objetivo elegido por ti.</li>
<li><b>${b.cpuCostNeutralPlanet} CPU:</b> enviar al planeta sin dueño más cercano. Una reserva llena da para ${b.cpuNeutralPlanetsPerPool}.</li>
<li><b>${b.cpuCostNeutralSun} CPU:</b> enviar al sol sin dueño más cercano.</li>
<li><b>${b.cpuCostHostile} CPU:</b> cualquier cambio dirigido a un cuerpo de otro jugador, sea cual sea la acción: un planeta o sol enemigo elegido, el planeta más cercano de un jugador elegido o un agujero negro que tiene otro. Los aliados del clan no cuentan. Una reserva llena paga ${b.cpuHostilePerPool} de ellos.</li>
</ul>
<p>Cada cuerpo se cobra según su propio objetivo, así que un comando sobre soles de varias galaxias paga el precio más alto solo donde el agujero negro es de otro.</p>
<p>Los cuerpos que la acción deja en paz no cuestan nada, así que pasar "poner la automejora" por un imperio una segunda vez sale gratis. Aplicar ejecuta todo o nada, y un comando más grande que una reserva llena hay que acotarlo con un filtro, a menos que esté marcado <b>Permitir ejecución parcial</b>: entonces se ejecuta en tantos cuerpos como la reserva pague y se detiene ahí, y solo se rechaza cuando la reserva no puede pagar ni un solo cambio. Una ejecución programada toma de la misma reserva y sigue la misma regla.</p>

<p>Cada comprobación de una vigilancia cuesta <b>${b.watchCpuCost} CPU</b> fijos, sin importar cuántos cuerpos coincidan. Una comprobación que la reserva no puede pagar se omite y no cambia nada.</p>

<h2>Cifras antes de aplicar</h2>
<p>El pie dice <b>coinciden</b>, <b>cambiarán</b> y <b>omitidos</b>.</p>
<ul>
<li><b>Coinciden</b> es cuántos cuerpos pasan los filtros.</li>
<li><b>Cambiarán</b> deja fuera aquellos a los que la acción no les haría nada, como poner la automejora en un planeta que ya la tiene, o un vecino sin dueño que enjambres en vuelo ya cubren.</li>
<li><b>Omitidos</b> cuenta los envíos demasiado pequeños para aterrizar algo. Las sondas se convierten ${b.superProbeCost}:1 en supersondas en un sol y las supersondas ${b.megaProbeCost}:1 en megasondas en un agujero negro, y un objetivo en otra galaxia sube esos mínimos según su peaje. Aquí también se cuentan los envíos retenidos por la reserva de enjambres pequeños.</li>
</ul>
<p>Aplicar se desactiva cuando no cambiaría nada.</p>
<p>Bajo las cifras hay una lista de los que coinciden, una fila por cuerpo: su id, su número de sondas y, si es un planeta, su nivel. Pulsar una fila centra la cámara en ese cuerpo. Pulsar el encabezado de una columna ordena la lista por esa columna, y pulsarlo otra vez invierte el orden; se abre ordenada por sondas, de mayor a menor. La lista está paginada, así que una consulta con más coincidencias de las que caben en una página las lista todas igual.</p>

<h2>Preajustes</h2>
<p>Una consulta ya construida se puede guardar con un nombre y volver a cargarla más tarde, hasta ${b.commandPresets} de ellas. Un preajuste guarda el sujeto, los filtros, la acción y su valor, junto con el objetivo elegido en el mapa o el jugador elegido de la lista. Guardar con un nombre que ya tienes lo sobrescribe.</p>
<p>Solo se puede guardar una consulta que el panel te dejaría aplicar, así que una acción que necesita objetivo necesita uno elegido antes. Si el objetivo ya no existe cuando vuelves a cargar el preajuste, lo demás regresa y Aplicar te pide uno nuevo.</p>

<h2>Programaciones</h2>
<p>Cada preajuste tiene un campo de minutos y un botón Programar, de <b>${b.commandScheduleMinMinutes} minutos</b> a <b>${b.commandScheduleMaxHours} horas</b>. Programarlo solo arma el temporizador, así que la primera ejecución llega un intervalo después; Aplicar sigue ejecutando el preajuste al instante. Un preajuste programado muestra cada cuánto se ejecuta, cuándo toca la próxima vez, el resultado de la última y un botón Detener.</p>
<p>Una ejecución programada es Aplicar sin el clic: la misma renta exigida, el mismo precio de CPU por cuerpo que cambia, y por defecto ejecuta todo el comando o nada de él. Un preajuste guardado con <b>Permitir ejecución parcial</b> marcado se ejecuta en tantos cuerpos como cubra la reserva en lugar de omitirse. Su siguiente ejecución programada continúa desde el cuerpo posterior al último alcanzado, y vuelve a empezar desde el principio en cuanto una ejecución recorre toda la lista; Aplicar siempre empieza por el primer cuerpo. La ejecución se omite, no se acorta, cuando la ejecución anterior sobre tu imperio sigue en marcha, mientras la suscripción del Centro de mando ha caducado, o, sin ejecución parcial, cuando la reserva no cubre el comando entero; el preajuste lo indica, y una programación caducada se reanuda sola en cuanto se renueva la renta. Esto es distinto de las automatizaciones de planetas y soles montadas con el panel, que siguen funcionando aunque caduque la suscripción.</p>
<p>Si la consulta guardada ya no puede ejecutarse, por ejemplo porque el jugador al que apunta ha desaparecido, la programación se detiene y el preajuste lo indica. La acción que selecciona los que coinciden en el mapa no se puede programar, porque ocurre en tu navegador y no en el servidor. Borrar un preajuste pide confirmación y acaba con su programación. Guardar otro con el mismo nombre encima conserva la programación, salvo que la nueva consulta no se pueda programar, en cuyo caso la programación se detiene. Cada ejecución escribe la misma línea en tu registro que Aplicar.</p>

<h2>Disparadores</h2>
<p>Un preajuste puede ejecutarse con un evento en lugar de con un temporizador. Cada preajuste de la lista tiene un selector de cuándo se ejecuta: <b>Con temporizador</b> o uno de <b>Ataque en camino a un planeta</b>, <b>Planeta atacado</b>, <b>Planeta perdido</b>, <b>Ataque en camino a un sol</b> y <b>Sol atacado</b>. Un ataque en camino es un lanzamiento hostil contra uno de tus cuerpos, detectado al lanzarse, es decir, antes de que llegue. Un preajuste se ejecuta con un disparador o con un temporizador, nunca con ambos: elegir un evento detiene su temporizador, y programarlo detiene su disparador. Las vigilancias no tienen disparador.</p>
<p>El primer evento arma el disparador y el preajuste se ejecuta <b>${b.triggerDelaySeconds} segundos</b> después, de modo que una ráfaga de llegadas se convierte en una sola ejecución. Tras dispararse, el disparador ignora los eventos durante <b>${b.triggerCooldownMinutes} minutos</b>, haga lo que haga la ejecución. La fila del preajuste muestra cuánto tiempo más los ignora.</p>
<p>Una ejecución disparada es Aplicar sin el clic: la misma renta, el mismo precio de CPU por cuerpo cambiado, ejecución parcial según lo guardado y la misma línea en el registro. Silenciar esa línea en el registro no detiene el disparador.</p>
<p>Dos partes de una consulta solo existen para disparadores. El filtro de planetas y soles <b>cerca del evento, a menos de</b> una distancia conserva los cuerpos próximos al lugar del evento y no se puede combinar con <b>a cierta distancia de un punto</b>. La acción de planeta <b>Enviar al cuerpo del evento</b> envía un porcentaje de sondas al cuerpo donde ocurrió el evento, con un precio de ${b.cpuCostHostile} CPU si pertenece a otro jugador. Si ese cuerpo ya no existe cuando se dispara, la ejecución se omite y el preajuste lo indica. Una consulta que use cualquiera de los dos no se puede aplicar ni programar.</p>
<p>Por ejemplo, <b>Ataque en camino a un planeta</b> con <b>cerca del evento, a menos de</b> 30 y <b>Enviar al cuerpo del evento</b> al 40 % manda refuerzos desde los planetas cercanos antes de que llegue el ataque.</p>

<h2>Vigilancias</h2>
<p>La acción <b>Avisarme</b> existe para todos los tipos. Lleva un número, <b>coincidencias mínimas</b>, de 1 a ${b.watchThresholdMax}. Una vigilancia no tiene botón Aplicar: guárdala como preajuste y prográmala como cualquier otro, de <b>${b.commandScheduleMinMinutes} minutos</b> a <b>${b.commandScheduleMaxHours} horas</b>.</p>
<p>Cuando el número de coincidencias alcanza ese número, la vigilancia escribe una línea en el registro con el título "Vigilancia", que nombra el preajuste y el recuento. Su botón <b>Ver</b> lleva el mapa a la primera coincidencia. Como cualquier otra línea, se puede silenciar en Suscripciones (grupo Otros) y llega a las notificaciones push si están activadas.</p>
<p>Una vigilancia avisa solo cuando la condición pasa de no cumplida a cumplida, y después calla durante <b>${b.watchDedupHours} horas</b>. Una subida durante ese tiempo se ignora, no se aplaza: para el siguiente aviso el recuento tiene que bajar del número y volver a alcanzarlo una vez pasadas las ${b.watchDedupHours} horas.</p>
<p>Un preset de vigilancia tiene una casilla <b>Avisarme también por correo</b>, disponible cuando tu cuenta tiene un correo verificado. Con ella marcada, el aviso que escribe la línea de registro envía además un correo, con la misma regla: un aviso es una línea de registro y como máximo un correo. Recibes como máximo <b>${b.watchEmailsPerDay}</b> correos de vigilancia por día UTC entre todas las vigilancias; pasado ese límite la línea de registro se sigue escribiendo y solo se omite el correo. Un correo que no se pudo enviar en la hora siguiente al aviso se descarta. Cada correo trae un enlace que desactiva el correo solo para esa vigilancia, que sigue escribiendo en el registro. El ajuste de correos de galaxias nuevas no afecta a los correos de vigilancia, y el enlace no afecta a los de galaxias nuevas.</p>
<p>Igual que las programaciones, las vigilancias no comprueban nada mientras la suscripción ha caducado y siguen al renovarla. El preajuste muestra el resultado de la última comprobación y, tras un aviso, cuándo saltó y cuánto tiempo seguirá callada la vigilancia.</p>

<h2>Cola de investigación</h2>
<p>El Centro de mando también gestiona una cola de investigación para el panel de <b>Tecnología</b>: hasta <b>${b.researchQueueMax}</b> niveles de tecnología, comprados en orden con energía una vez por minuto. Se pausa mientras la suscripción haya caducado y conserva sus entradas. Los detalles están en <a href="/es/wiki/energy-and-tech">Energía y árbol tecnológico</a>.</p>

<h2>Imperios grandes</h2>
<p>Una orden se ejecuta en tandas de hasta ${b.commandBatchSize} cambios y sigue sola hasta llegar al final de tus cuerpos, volviendo a comprobar los filtros contra el número de sondas del momento. Cuando la pasada termina, cae una línea en tu registro. Pulsar Aplicar cuenta como una acción contra el límite de ráfagas que describe la página de <a href="/es/wiki/automation">automatización</a>, por muchos cuerpos que la orden acabe tocando.</p>`,
      related: ["automation", "planets", "suns", "cosmetics"],
    },
  ];
}
