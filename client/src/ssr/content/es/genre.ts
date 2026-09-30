// Las páginas de género en español: el hub de la categoría y las comparativas que cuelgan
// de él.
//
// Responden a una búsqueda en vez de documentar una mecánica. Alguien llega desde una
// consulta como "juegos como ogame", no sabe nada del juego y decide en unos diez segundos
// si sigue leyendo. Por eso cada página dice qué es el juego, lo compara honestamente con
// aquello que la persona buscó y deja claro lo que no hace. Una página que solo vendiera
// sería una página puente, y merecería que la trataran como tal.
//
// Los cuerpos son HTML de confianza escrito a mano (con <b>/<table> a propósito) y se
// insertan en crudo. El resto se escapa, así que lleva un "&" a secas.
//
// Las cifras salen solo de `b`, para que una constante retocada mueva todos los idiomas.
//
// Sin JSX: los tests de Playwright importan este módulo.
import { PLAY_PATH } from "../../site.js";
import type { Balance } from "../numbers.js";
import type { GenreHubContent, GenrePage } from "../../types.js";

const SUFFIX = " — Swarm MMO";

export function genreHub(b: Balance): GenreHubContent {
  return {
    segment: "juegos-de-estrategia-espacial",
    title: "MMO espacial de estrategia para navegador" + SUFFIX,
    description:
      "Swarm MMO es un MMO espacial gratuito para navegador, sin instalación. Compáralo con los constructores de imperios por turnos y los juegos de territorio en tiempo real como OGame y Galcon.",
    heading: "MMO espacial de estrategia para navegador",
    lead: "Las dos mitades del género, las cuatro preguntas que las separan y dónde queda Swarm MMO.",
    introHtml: `
<p>La estrategia espacial en el navegador cubre dos tipos de juego bastante distintos, y casi todo lo que la gente quiere decir con "un juego como el que yo jugaba" se reduce a cuál de los dos tiene en la cabeza.</p>

<h2>Dos tipos de juego</h2>
<p><b>Constructores de imperio por turnos de reloj.</b> Tienes un planeta, encolas edificios, esperas a que termine una mina y mandas flotas que llegan horas después. OGame es la referencia y casi todo el género mantiene su forma: varios recursos, un árbol de investigación, una cola de construcción, una alianza con la que coordinarte. Una sesión son unos minutos poniendo colas, y la espera ocurre estés mirando o no.</p>
<p><b>Juegos de territorio en tiempo real.</b> Arrastras unidades de un planeta a otro y la pelea se resuelve al llegar, en segundos. Galcon es la referencia. La producción es automática, no hay cola, y la única decisión es a dónde mandas lo que ya tienes. Una sesión dura lo que dure la partida.</p>
<p>Swarm MMO es la segunda forma corriendo con el reloj de la primera. Las sondas son el único recurso y arrastrar es la única orden que das, pero la galaxia es persistente y compartida: cada enjambre cruza un mapa por el que hay otra gente peleando al mismo tiempo, lo que lo convierte en un MMO espacial y no en una partida cerrada.</p>

<h2>Cuatro preguntas que vale la pena hacerse</h2>
<p>Las capturas de este género se parecen todas. Estas son las diferencias que cambian cómo se juega de verdad.</p>
<p><b>¿Sigue funcionando mientras no estás?</b> En Swarm MMO un planeta de nivel L produce L sondas por minuto estés conectado o no, hasta el nivel ${b.maxPlanetLevel}, y nada se pierde con el tiempo. Un planeta puede quedarse una semana sobre un montón de sondas. Lo mismo vale para los planetas de los demás, así que volver con un imperio más pequeño del que dejaste es un desenlace corriente y no un fallo.</p>
<p><b>¿Se puede comprar fuerza?</b> Los créditos compran skins, gestos, colores y el panel del Centro de mando, que cuesta desde ${b.commandCentreDayCredits} créditos por un solo día hasta ${b.commandCentreCredits} créditos por ${b.commandCentreDays} días. Nunca compran sondas, producción ni fuerza de combate. Los meteoritos pagan ${b.meteoriteReward} créditos y las tres misiones iniciales ${b.questReward} cada una, así que se llega a la moneda sin gastar nada.</p>
<p><b>¿Termina?</b> Muchos juegos de estrategia de navegador van por rondas y borran a todo el mundo al final de cada una. Swarm MMO no tiene rondas. Tiene condición de victoria: ten todos los soles de una galaxia, toma el agujero negro de su centro, acumula ${b.collapseThreshold} megasondas encima y colápsalo. El colapso destruye esa galaxia, tus propios planetas incluidos, y sube para siempre la energía que produce después cada sol que tengas. Una galaxia también puede acabar por sí sola: un agujero negro sin guarnición se vuelve inestable el día ${b.instabilityDays} y acaba colapsándola sin pagar a nadie.</p>
<p><b>¿Funciona en el móvil?</b> Arrastrar, seleccionar por marco y los menús radiales se hicieron pensando tanto en la pantalla táctil como en el ratón, y la web se puede añadir a la pantalla de inicio como aplicación web progresiva. No hay una versión móvil aparte que vaya por detrás de la de escritorio.</p>

<h2>De dónde salen las cifras</h2>
<p>Todas las cifras de esta página salen de las constantes del propio juego. El <a href="/es/wiki">wiki</a> documenta el resto: producción y coste de mejoras en <a href="/es/wiki/planets">Planetas</a>, cómo se resuelve una pelea en <a href="/es/wiki/attacking">Ataque</a>, y el camino completo hasta un colapso en <a href="/es/wiki/black-holes">Agujeros negros</a>.</p>`,
    comparisonsHeading: "Si jugabas a otra cosa",
    questionsHeading: "Preguntas",
    guidesHeading: "Guías",
    guidesLeadHtml:
      'El wiki documenta cada mecánica con las cifras que usa el código. <a href="/es/wiki">Todos los temas</a>.',
    faq: [
      {
        question: "¿Cuál es el mejor juego de estrategia espacial para navegador?",
        answer:
          'No hay una única respuesta, porque el género se parte en constructores de imperio lentos y juegos de territorio rápidos, y cada mitad le va bien a gente distinta. Si quieres colas, investigación y flotas que tardan horas, lo tuyo es la familia de OGame. Si quieres dar un solo tipo de orden y verla resolverse en segundos, Swarm MMO o Galcon están más cerca. La <a href="/es/juegos-de-estrategia-espacial/como-ogame">comparativa con OGame</a> lo detalla.',
      },
      {
        question: "¿Los juegos de estrategia de navegador son siempre pay-to-win?",
        answer:
          "Muchos lo son, en el sentido concreto de que el dinero compra producción o velocidad de construcción. Vale la pena mirar qué hace en realidad la moneda de un juego antes de invertir tiempo. En Swarm MMO los créditos compran cosmética y un panel de interfaz, y nada que afecte a una pelea.",
      },
      {
        question: "¿Hay que instalar algo para jugar a Swarm MMO?",
        answer:
          "No. Funciona en cualquier navegador moderno, de escritorio o móvil, y entras como invitado sin cuenta. Vincular un correo mantiene tu progreso entre dispositivos.",
      },
      {
        question: "¿Cuánto dura una sesión?",
        answer:
          "Lo que quieras. Mandar un enjambre y verlo aterrizar lleva menos de un minuto, y la automatización puede sostener un imperio entre sesiones. El final de partida se mide en días, no en minutos.",
      },
      {
        question: "¿Hay naves espaciales en Swarm MMO?",
        answer:
          "La unidad es la sonda, y se mueve en enjambres: arrastras desde un planeta tuyo hasta un objetivo y una parte de las sondas que tiene vuela hacia allí. Es la misma idea que una flota de naves dentro de un MMO espacial persistente, con un solo tipo de unidad y sin composición que gestionar, y sin naves individuales que pilotar por separado.",
      },
    ],
  };
}

export function genrePages(b: Balance): GenrePage[] {
  return [
    {
      page: "like-ogame",
      slug: "como-ogame",
      nav: "Juegos como OGame",
      title: "Juegos como OGame" + SUFFIX,
      description:
        "Qué se traslada de OGame a Swarm MMO y qué no: sin colas de construcción, un solo recurso, flotas que llegan en segundos y una galaxia que sí se puede ganar.",
      heading: "Juegos como OGame",
      lead: "Qué se traslada, qué no, y dónde mirar si no.",
      body: `
<p>Quien deja OGame suele querer las mismas cuatro cosas en otra parte: un universo que siga funcionando con la sesión cerrada, una alianza con la que ir, ataques que tarden un tiempo real en llegar y nada que instalar. Swarm MMO tiene las cuatro. En casi todo lo demás es un juego más pequeño y más romo, y ese es el resumen honesto.</p>

<h2>Lado a lado</h2>
<table>
<thead><tr><th></th><th>OGame</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Recursos</td><td>Metal, cristal, deuterio, energía</td><td>Sondas, y energía de los soles</td></tr>
<tr><td>Cola de construcción</td><td>Central en el juego</td><td>Ninguna. La producción es automática</td></tr>
<tr><td>Producción sin conexión</td><td>Sí</td><td>Sí, ${b.maxPlanetLevel} sondas por minuto en el nivel máximo</td></tr>
<tr><td>Viaje de flota</td><td>De minutos a horas</td><td>Segundos, más si cruza una frontera de galaxia</td></tr>
<tr><td>Combate</td><td>Composición de naves, rondas, escombros</td><td>Gana el enjambre mayor, el resto se queda el planeta</td></tr>
<tr><td>Alianzas</td><td>Alianzas con rangos</td><td>Clanes con rangos y visión compartida</td></tr>
<tr><td>Final</td><td>Sin final</td><td>Colapsar el agujero negro de una galaxia</td></tr>
<tr><td>Sesión</td><td>Minutos, varias veces al día</td><td>Minutos, o automatizada entre visitas</td></tr>
<tr><td>Instalación</td><td>Navegador</td><td>Navegador</td></tr>
</tbody>
</table>

<h2>Lo que de verdad es distinto</h2>
<p>La profundidad de OGame está en la preparación. Decides qué construir, en qué orden, contra qué vecino, y un asalto es el pago de un plan trazado días antes. Swarm MMO no tiene nada de esa maquinaria. Todos los planetas producen lo mismo, todas las órdenes son la misma orden, y las decisiones son de dónde y cuándo, no de qué.</p>
<p>La otra diferencia es el reloj. Un enjambre aterriza en segundos, así que una frontera puede moverse mientras miras. El reloj lento está en otra parte: la tecnología se compra con energía de los soles que tienes, llega al nivel ${b.maxTechLevel} y una subida completa cuesta ${b.techRunTotal} de energía, que es un objetivo medido en días. Cruzar una frontera de galaxia cuesta una parte del enjambre que depende del otro lado, hasta el enjambre entero contra una galaxia que todavía está dentro de sus primeros ${b.gracePeriodDays} días, así que el mapa tiene distancia real aunque nada viaje durante horas.</p>

<h2>Lo que Swarm MMO no tiene</h2>
<ul>
<li><b>Sin espionaje.</b> Ves lo que hay en un planeta si está en tu visión; no hay sondas que mandar a por un informe ni nada que esconder.</li>
<li><b>Sin composición de flota.</b> Hay una sola unidad. Una pelea la decide cuántos llegan, no qué son.</li>
<li><b>Sin un árbol de investigación de esa profundidad.</b> Las tecnologías son un puñado de vías compradas con energía, no una red con requisitos previos.</li>
<li><b>Sin comercio, mercado ni expediciones.</b> No se le compra nada a otro jugador y no hay a dónde mandar una flota salvo contra algo.</li>
<li><b>Sin lunas ni campos de escombros.</b> Un enjambre destruido no deja nada.</li>
</ul>
<p>Si esas son las partes de OGame que te gustaban, las alternativas más cercanas son Hades' Star y Astro Empires, que mantienen las colas y el detalle de flota. Swarm MMO es el juego equivocado para ese picor y no tiene sentido fingir lo contrario.</p>

<h2>Lo que sí se traslada</h2>
<p>La costumbre que mejor viaja es la atención a la frontera. Que cambien de color planetas cerca de los tuyos significa que alguien se expande hacia ti, y la respuesta es la de siempre: refuerza los que pienses mantener y mejóralos. Una mejora cuesta ${b.upgradeCostPerLevel} &times; nivel&sup2; sondas, así que ${b.upgradeToLevel2} para el nivel 2, ${b.upgradeToLevel3} para el 3, ${b.upgradeToLevel4} para el 4, hasta el nivel ${b.maxPlanetLevel}.</p>
<p>Los clanes funcionan como una alianza. Los miembros comparten visión, pueden reforzarse los planetas entre ellos, y una galaxia cuenta como conquistada cuando el clan tiene entre todos cada uno de sus soles, que es lo que hace tomable el agujero negro.</p>
<p><a href="${PLAY_PATH}?lang=es">Jugar</a> no cuesta nada y no pide cuenta, así que la forma más barata de saber si el cambio te encaja son unos cinco minutos.</p>`,
      questionsHeading: "Preguntas",
      faq: [
        {
          question: "¿Swarm MMO es como OGame?",
          answer:
            "En estructura sí: un universo compartido y persistente, producción mientras no estás, clanes y ningún cliente que instalar. En el detalle no: no hay colas de construcción, hay un recurso en vez de cuatro, y los ataques aterrizan en segundos y no en horas.",
        },
        {
          question: "¿Swarm MMO tiene colas de construcción e investigación como OGame?",
          answer: `Colas no. La producción es automática y el nivel de un planeta fija su ritmo. Hay tecnologías, compradas con energía de los soles que tienes y que llegan al nivel ${b.maxTechLevel}, pero son un puñado de vías y no un árbol con requisitos.`,
        },
        {
          question: "¿Me pueden atacar mientras no estoy conectado?",
          answer:
            "Sí. La galaxia funciona sin parar y los demás jugadores no se detienen cuando cierras la pestaña. La automatización puede defender y expandirse mientras no estás, y el registro te cuenta qué pasó al volver.",
        },
        {
          question: "¿Un universo de Swarm MMO tiene final?",
          answer: `Sí, y es la condición de victoria, no un borrado programado. Ten todos los soles de una galaxia, toma el agujero negro de su centro, acumula ${b.collapseThreshold} megasondas y colápsalo. Tu prestigio, energía, tecnología, créditos y skins sobreviven al colapso; la galaxia no.`,
        },
      ],
      wikiLinks: ["clans", "energy-and-tech", "automation", "black-holes"],
    },
    {
      page: "like-galcon",
      slug: "como-galcon",
      nav: "Juegos como Galcon",
      title: "Juegos como Galcon" + SUFFIX,
      description:
        "Swarm MMO usa el gesto de arrastrar entre planetas de Galcon en una galaxia compartida y persistente: sin rondas, sin tope de capacidad, con miles de jugadores y una condición de victoria.",
      heading: "Juegos como Galcon",
      lead: "El mismo gesto, en una galaxia compartida con todos en vez de una partida privada.",
      body: `
<p>Galcon es el juego que fijó el gesto: arrastras de un planeta tuyo a uno que quieres, y una parte de lo que hay allí vuela y pelea. Swarm MMO usa el mismo gesto. Lo que cambia es todo lo que hay alrededor, que es una partida y no una mecánica.</p>

<h2>Lado a lado</h2>
<table>
<thead><tr><th></th><th>Galcon</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Orden principal</td><td>Arrastrar entre planetas</td><td>Arrastrar entre planetas</td></tr>
<tr><td>Duración</td><td>Una partida, de minutos</td><td>Sin rondas, pero una galaxia igual termina</td></tr>
<tr><td>Rivales</td><td>Un puñado, o IA</td><td>Toda la galaxia a la vez</td></tr>
<tr><td>Mapa</td><td>Generado por partida</td><td>Una galaxia espiral compartida, y más según se llenan</td></tr>
<tr><td>Capacidad</td><td>Los planetas topan</td><td>Sin tope, y nada se pierde con el tiempo</td></tr>
<tr><td>Progresión</td><td>Ninguna entre partidas</td><td>Energía, tecnología y prestigio en tu cuenta</td></tr>
<tr><td>Sin conexión</td><td>La partida acaba</td><td>La producción y la automatización siguen</td></tr>
<tr><td>Ganar</td><td>Quedarte con el mapa</td><td>Colapsar el agujero negro de una galaxia</td></tr>
</tbody>
</table>

<h2>Lo que cambia la persistencia</h2>
<p>En una partida no existe eso de ahorrar. Todo lo que tienes está comprometido o desperdiciado para cuando la partida acaba. Swarm MMO no tiene límite de capacidad y nada se pierde con el tiempo, así que un planeta puede guardar un montón indefinidamente y esperar es una estrategia de verdad. Un planeta de nivel ${b.maxPlanetLevel} añade ${b.maxPlanetLevel} sondas por minuto a ese montón, cada minuto, estés o no.</p>
<p>También cambia lo que cuesta un error. Una partida perdida se acaba en minutos; una frontera perdida es algo con lo que convives. Eso corta por los dos lados, porque un vecino que se estira de más es una frontera que puedes mover el resto de la semana.</p>
<p>Los soles y los agujeros negros no tienen equivalente en Galcon. Un sol paga energía, la energía compra tecnología, y las sondas enviadas a un sol se convierten a razón de ${b.superProbeCost} a 1 en supersondas al llegar. Las supersondas se vuelven a convertir a ${b.megaProbeCost} a 1 en megasondas en un agujero negro, y ${b.collapseThreshold} megasondas sobre un agujero negro tuyo te dejan colapsar la galaxia.</p>

<h2>Lo que Swarm MMO no tiene</h2>
<ul>
<li><b>Sin partidas.</b> No hay a qué apuntarse ni sala de espera. Apareces en el mapa en marcha.</li>
<li><b>Sin rivales de IA.</b> Los planetas sin dueño tienen guarnición, pero nada juega contra ti a propósito salvo otra gente.</li>
<li><b>Sin campaña de un jugador ni modo puzle.</b></li>
<li><b>Sin duración fija.</b> Si quieres un juego que termine en lo que dura un trayecto de tranvía, esta no es la forma.</li>
</ul>
<p>Auralux y Eufloria son los juegos más cercanos que mantienen la forma corta y autocontenida. El propio Galcon sigue siendo la versión más limpia de ella.</p>

<h2>Empezar con la costumbre de Galcon</h2>
<p>La memoria muscular se traslada tal cual, y hay dos costumbres que ajustar. Expándete más de lo que premiaría una partida, porque cada planeta que tomas compone mientras lo mantengas. Y mejora, que no tiene equivalente en Galcon: ${b.upgradeCostPerLevel} &times; nivel&sup2; sondas compran un nivel, así que ${b.upgradeToLevel2} para el nivel 2 y ${b.upgradeToLevel3} para el 3, y un nivel más alto es un ritmo permanentemente más alto y no una ganancia de una vez.</p>
<p><a href="${PLAY_PATH}?lang=es">Jugar</a> en el navegador, como invitado, sin instalar nada.</p>`,
      questionsHeading: "Preguntas",
      faq: [
        {
          question: "¿Swarm MMO es lo mismo que Galcon?",
          answer:
            "La orden principal es la misma: arrastras de tu planeta a un objetivo y una parte de tus sondas vuela hacia allí. La diferencia es que el mapa es persistente y compartido en vez de una partida, así que la producción, las mejoras y el territorio siguen entre sesiones.",
        },
        {
          question: "¿Hay partidas cortas en Swarm MMO?",
          answer:
            "No. No hay rondas ni sala de espera. Una galaxia acaba terminando, colapsada por un jugador o por quedarse sin guarnición, pero enseguida aparece otra y una visita en sí puede ser tan corta como quieras.",
        },
        {
          question: "¿Los planetas topan como en Galcon?",
          answer:
            "No. No hay límite de capacidad y nada se pierde con el tiempo, así que un planeta puede quedarse sobre un montón arbitrariamente grande. Eso convierte ahorrar en una opción real en vez de un desperdicio.",
        },
        {
          question: "¿Puedo jugar a Swarm MMO contra la IA?",
          answer:
            "No. Los planetas sin dueño tienen guarnición y hay que tomarlos, pero todo rival que actúa contra ti es otro jugador.",
        },
      ],
      wikiLinks: ["getting-started", "attacking", "planets", "suns"],
    },
    {
      page: "idle",
      slug: "idle",
      nav: "Juego espacial idle",
      title: "Juegos espaciales idle e incrementales" + SUFFIX,
      description:
        "Swarm MMO produce sondas sin conexión, automatiza su propia expansión y usa el colapso de una galaxia como capa de prestigio. Además es PvP, cosa que casi ningún idle es.",
      heading: "Juegos espaciales idle e incrementales",
      lead: "Qué tiene de idle, qué no, y cómo es una vuelta de prestigio.",
      body: `
<p>Swarm MMO tiene las tres piezas con las que se construye un incremental: un ritmo que crece, automatización que quita los clics y un reinicio que se paga solo. También tiene otros jugadores, que pueden llevarse lo que produjo ese ritmo. Si esa última parte es un problema, este no es el juego, y el resto de la página no lo va a cambiar.</p>

<h2>El ritmo</h2>
<p>Cada planeta que tienes produce sondas cada minuto, según su nivel: el nivel 1 hace 1 y el nivel ${b.maxPlanetLevel} hace ${b.maxPlanetLevel}. Un nivel cuesta ${b.upgradeCostPerLevel} &times; nivel&sup2; sondas, así que ${b.upgradeToLevel2} para el nivel 2, ${b.upgradeToLevel3} para el 3 y ${b.upgradeToLevel4} para el 4. No hay límite de capacidad y nada se pierde con el tiempo, así que el montón solo sube salvo que lo gastes o pierdas el planeta.</p>
<p>El crecimiento viene de dos sitios a la vez: más planetas, y niveles más altos en los que ya tienes. Los soles añaden un tercero, pagando la energía que compra tecnología hasta el nivel ${b.maxTechLevel}, a un coste de ${b.techRunTotal} de energía por una subida completa.</p>

<h2>La automatización</h2>
<p>Hacer clic es opcional pasados los primeros minutos. Un planeta se puede poner a mejorarse solo en cuanto pueda pagarlo, y a mandar sus sondas al llegar a un umbral que elijas entre ${b.thresholdMin} y ${b.thresholdMax}, sea al sol aliado más cercano o a un objetivo que marques en el mapa. Los soles hacen lo mismo un escalón más arriba, alimentando con supersondas el agujero negro de su galaxia.</p>
<p>El Centro de mando aplica una de esas configuraciones a un imperio entero en una sola acción, en tandas de hasta ${b.commandBatchSize} planetas, que es la diferencia entre llevar cincuenta planetas y llevar quinientos. Cuesta ${b.commandCentreCredits} créditos por ${b.commandCentreDays} días, o ${b.commandCentreDayCredits} créditos por un solo día.</p>

<h2>La capa de prestigio</h2>
<p>Un colapso es el reinicio. Ten todos los soles de una galaxia, toma el agujero negro de su centro, acumula ${b.collapseThreshold} megasondas encima y colápsalo. La galaxia queda destruida, tus planetas de allí incluidos, y a partir de entonces cada sol que tengas produce para siempre más energía. El prestigio, la energía, los niveles de tecnología, los créditos y las skins van con la cuenta y sobreviven a cada colapso.</p>
<p>La cadena de conversión es lo que hace de un colapso un proyecto y no una compra: las sondas se vuelven supersondas en un sol a razón de ${b.superProbeCost} a 1, las supersondas se vuelven megasondas en un agujero negro a ${b.megaProbeCost} a 1, y todo lo que no llegue a una unidad entera llega como nada. Cruzar una frontera de galaxia cuesta una parte del enjambre que baja conforme la galaxia objetivo envejece, y sube los dos mínimos con ella: todo durante los primeros ${b.gracePeriodDays} días de una galaxia donde han aparecido jugadores, que es lo que tienen esos jugadores antes de que nadie de fuera pueda alcanzarlos, y luego un ${b.borderTollDecayPctPerDay} por ciento menos cada día hasta que la frontera queda libre en el día ${b.borderTollOpenDays}. Siempre hay una galaxia sin frontera alguna, así que siempre hay algo que atacar a plena fuerza.</p>

<h2>Dónde deja de ser un juego idle</h2>
<ul>
<li><b>Tu ritmo está en disputa.</b> Te pueden quitar planetas mientras no estás. La automatización defiende y expande, pero no garantiza nada.</li>
<li><b>El reinicio necesita una galaxia entera.</b> Un colapso exige tener todos sus soles, así que el prestigio es una conquista y no un umbral que cruzas esperando.</li>
<li><b>Las cifras se mantienen pequeñas.</b> La producción es lineal con el nivel y no hay escalado exponencial que mirar, así que si el atractivo es ver un contador llegar a 1e30, esto no es eso.</li>
</ul>
<p>Lo que sí comparte con el género es que el tiempo fuera no se desperdicia, y que un imperio lo bastante grande como para ser pesado es un imperio que puedes automatizar. <a href="${PLAY_PATH}?lang=es">Jugar</a> en el navegador, sin instalar y sin cuenta.</p>`,
      questionsHeading: "Preguntas",
      faq: [
        {
          question: "¿Swarm MMO es un juego idle?",
          answer:
            "En parte. La producción y la automatización siguen mientras no estás y un imperio se puede llevar casi sin tocarlo, pero es jugador contra jugador, así que lo que dejas funcionando te lo pueden quitar mientras no miras.",
        },
        {
          question: "¿Swarm MMO tiene prestigio?",
          answer: `Sí. Colapsar el agujero negro de una galaxia destruye esa galaxia, lo tuyo incluido, y sube para siempre la energía que produce cada sol que tengas. Hace falta tener todos los soles de la galaxia y ${b.collapseThreshold} megasondas sobre el agujero negro.`,
        },
        {
          question: "¿Cuánto se puede automatizar?",
          answer: `Las mejoras de planeta, y el envío de sondas al llegar a un umbral entre ${b.thresholdMin} y ${b.thresholdMax} al sol aliado más cercano o a un objetivo elegido. Los soles pueden alimentar su agujero negro igual. Tomar algo que no es de nadie exige marcar el objetivo a mano, o el <a href="/es/wiki/command-center">Centro de mando</a>, que puede apuntar un imperio entero a sus vecinos sin dueño más cercanos en una sola acción. Una consulta guardada del Centro de mando también puede ejecutarse según una programación.`,
        },
        {
          question: "¿Pierdo progreso si dejo de jugar?",
          answer:
            "Se pueden perder planetas, pero nada de lo que está en la cuenta. El prestigio, la energía, los niveles de tecnología, los créditos y las skins se quedan, y la producción sigue mientras no estás.",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "planets"],
    },
  ];
}
