// El texto de la portada en español: el argumento, la tira de datos, los pies de las
// escenas y las preguntas que se hace alguien antes de darle a jugar.
//
// Las respuestas del FAQ llevan etiquetas <a> y se insertan en crudo; todo lo demás se
// escapa, así que aquí va con un "&" a secas.
//
// Sin JSX: los tests de Playwright importan LANDING_CONTENT.
import { DISCORD_URL, PLAY_PATH } from "../../site.js";
import type { LandingContent, QuestionAnswer } from "../../types.js";

const TITLE = "Swarm MMO — MMO espacial gratuito para navegador";
const DESCRIPTION =
  "Swarm MMO es un MMO espacial gratuito para navegador. Ten planetas, manda enjambres de sondas y colapsa el agujero negro de una galaxia.";

const FACTS = [
  { label: "Precio", value: "Gratis" },
  { label: "Instalación", value: "Ninguna, va en el navegador" },
  { label: "Cuenta", value: "Opcional" },
  { label: "Mundo", value: "Persistente" },
];

const TILES = [
  {
    preset: "expand",
    label: "Un planeta natal tomando los planetas sin dueño que lo rodean",
    title: "Toma los planetas libres",
    description: "Toma planetas sin dueño o enemigos para ampliar tu territorio",
  },
  {
    preset: "sun",
    label: "Dos jugadores enviando sondas a un sol en disputa",
    title: "Mantén un sol",
    description: "Toma soles para reunir energía y mejorar tu tecnología",
  },
  {
    preset: "blackhole",
    label: "Soles enviando supersondas a un agujero negro hasta que colapsa",
    title: "Colapsa la galaxia",
    description: "Colapsa un agujero negro y destruye galaxias enteras",
  },
];

/**
 * Preguntas que se hace alguien antes del primer clic, no dudas sobre mecánicas. De este
 * mismo array salen el FAQ de la página y el resultado enriquecido FAQPage.
 */
const FAQ: QuestionAnswer[] = [
  {
    question: "¿Swarm MMO es gratis?",
    answer:
      'Sí, y no hay nada que instalar. Los créditos son una moneda opcional para skins, gestos, colores y el Centro de mando; nunca dan sondas, producción ni fuerza de combate, y los meteoritos y las misiones los reparten gratis. Véase <a href="/es/wiki/cosmetics">Créditos y skins</a>.',
  },
  {
    question: "¿Hace falta una cuenta?",
    answer:
      "No. Le das a jugar y entras como invitado. Vincular un correo mantiene tu progreso entre dispositivos y hace falta para gastar créditos; los créditos que ganas como invitado te acompañan a la cuenta con la que entres.",
  },
  {
    question: "¿Qué pasa mientras no estoy?",
    answer:
      'Los planetas siguen produciendo, las automatizaciones siguen disparando y los demás jugadores siguen atacando. Volver con un imperio más pequeño del que dejaste es un desenlace normal. Véase <a href="/es/wiki/automation">Automatización</a>.',
  },
  {
    question: "¿Cuánto dura una galaxia?",
    answer:
      'No hay rondas; aparecen galaxias nuevas a medida que las existentes se llenan. Una galaxia no dura para siempre por sí sola: si su agujero negro se queda sin guarnición, acaba volviéndose inestable y vacía la galaxia, sin pagar a nadie. El plazo exacto está en <a href="/es/wiki/black-holes">Agujeros negros</a>. El prestigio, la energía, los niveles de tecnología, los créditos y las skins van con tu cuenta y sobreviven a cualquier colapso.',
  },
  {
    question: "¿Funciona en el móvil?",
    answer:
      "Sí. Funciona en cualquier navegador móvil moderno, y arrastrar, seleccionar por marco y los menús radiales van bien con pantalla táctil. Si lo añades a la pantalla de inicio, se instala como aplicación web.",
  },
  {
    question: "¿Dónde aprendo el resto?",
    answer: `El <a href="/es/wiki">wiki</a> cubre cada mecánica con las cifras reales, y en el <a href="${DISCORD_URL}" rel="noopener">Discord</a> es donde los clanes buscan gente.`,
  },
];

export const LANDING_CONTENT: LandingContent = {
  title: TITLE,
  description: DESCRIPTION,
  heroLeadHtml:
    "<b>Juego de estrategia espacial gratuito en el navegador.</b> Ten planetas, lanza enjambres de sondas y pelea con otros jugadores por una galaxia que sigue funcionando mientras no estás.",
  playNoteHtml: `Sin descargas ni registro. Entras como invitado. <a href="${PLAY_PATH}?login=1&lang=es">Entrar con tu cuenta</a>`,
  aboutHeading: "Sobre el juego",
  aboutHtml: `
<p>Swarm MMO es un <a href="/es/juegos-de-estrategia-espacial/mmo-espacial">MMO espacial</a> para navegador con un solo recurso y un solo gesto. Los planetas que tienes producen sondas, y tú arrastras sondas hacia lo que quieras tomar. No hay cola de construcción ni límite de capacidad: un planeta puede quedarse indefinidamente sobre un montón de sondas, y nada se pierde con el tiempo.</p>
<p>Empiezas en un planeta natal rodeado de planetas sin dueño, en una galaxia que además tiene soles y un agujero negro en el centro. Los soles dan energía, la energía paga la tecnología, y el agujero negro es la única forma de ganar. Colapsar uno destruye la galaxia entera, lo tuyo incluido, y a cambio deja un bono permanente.</p>`,
  questionsHeading: "Preguntas",
  guidesHeading: "Guías",
  guidesLeadHtml:
    'El wiki documenta cada mecánica con las cifras que usa el código. Si has llegado desde otro juego, las <a href="/es/juegos-de-estrategia-espacial">páginas del género</a> los comparan uno al lado del otro.',
  closerHeading: "Ahora mismo hay alguien tomando planetas",
  closerHtml:
    'Gratis, en el navegador y sin registro. O mira quién va por delante en la <a href="/es/leaderboard">clasificación</a>.',
  facts: FACTS,
  tiles: TILES,
  faq: FAQ,
};
