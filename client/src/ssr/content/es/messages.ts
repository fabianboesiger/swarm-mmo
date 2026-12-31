// Los textos de interfaz en español: navegación, botones, cabeceras de tabla.
//
// Typed as `Messages`, so the compiler names any key that is missing or invented. Whole
// sentences live in pages.ts, landing.ts, wiki.ts and genre.ts as prose.
import type { Messages } from "../../i18n/messages.js";

export const messages: Messages = {
  nav: { play: "Jugar", wiki: "Wiki", leaderboard: "Clasificación", language: "Idioma" },
  footer: {
    play: "Jugar a Swarm MMO",
    wiki: "Wiki",
    leaderboard: "Clasificación",
    patchNotes: "Notas del parche",
    discord: "Discord",
  },
  play: { label: "JUGAR", now: "Jugar ahora" },
  wiki: { readNext: "Sigue leyendo:", allTopics: "Todos los temas" },
  genre: {
    hub: "Juegos de estrategia espacial",
    readNext: "Sigue leyendo:",
    allPages: "Todas las comparativas",
    readMore: "Más en el wiki:",
    /** Above the list of genre pages at the foot of the landing page. */
    landingLinks: "Juegos de estrategia espacial:",
    /** Alt text and caption of the map picture on the genre pages. */
    mapAlt: "Tres jugadores en guerra en el mapa de Swarm MMO: enjambres de sondas vuelan entre planetas numerados y dos soles.",
    mapCaption: "Cada planeta muestra cuántas sondas tiene. Las líneas son enjambres en vuelo.",
  },
  leaderboard: {
    rank: "#",
    player: "Jugador",
    clan: "Clan",
    members: "Miembros",
    energy: "Energía",
    noPlayers: "Todavía no hay jugadores.",
    noClans: "Todavía no hay clanes.",
    updating: "La clasificación se está actualizando; vuelve dentro de un momento.",
  },
};
