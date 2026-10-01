// Prosa en español para las páginas que no son el wiki: el hub, la clasificación y el 404.
// El texto de la portada está en landing.ts, junto a sus datos y sus preguntas.
//
// Las frases que llevan un enlace dentro van como una sola cadena HTML, para que el enlace
// pueda ir donde lo pida el español. Véase la nota en ../../types.ts.
import { DISCORD_URL } from "../../site.js";
import type { LeaderboardContent, NotFoundContent, PatchNotesContent, WikiHubContent } from "../../types.js";

export const WIKI_HUB: WikiHubContent = {
  title: "Wiki de Swarm MMO — Cómo jugar, planetas, combate y prestigio",
  description:
    "Cómo se juega a Swarm MMO, con las cifras que usa el juego: producción de planetas y coste de mejoras, combate, soles, agujeros negros, energía y tecnología, clanes, automatización y controles.",
  heading: "Wiki de Swarm MMO",
  lead: "Guías de las mecánicas, los controles y el final de partida de Swarm MMO, un MMO de estrategia espacial en tiempo real y gratuito.",
  introHtml:
    "<p>Swarm MMO es un juego de estrategia espacial persistente que se juega en el navegador. Tienes planetas que producen sondas, lanzas enjambres para tomar mundos enemigos y sin dueño, mantienes soles para conseguir energía y trabajas para conquistar una galaxia entera y colapsar su agujero negro a cambio de prestigio permanente. El universo sigue funcionando mientras no estás.</p>",
  guidesHeading: "Guías",
  outroHtml: `¿Vienes de otro juego? Mira la comparativa en <a href="/es/juegos-de-estrategia-espacial">juegos de estrategia espacial</a>. ¿Dudas o ganas de equipo? <a href="${DISCORD_URL}" rel="noopener">Únete al Discord</a>.`,
};

export const LEADERBOARD: LeaderboardContent = {
  title: "Clasificación — Swarm MMO",
  description:
    "Clasificación en vivo de Swarm MMO: los mejores jugadores y clanes por energía acumulada en este MMO de estrategia espacial gratuito para navegador.",
  heading: "Clasificación de Swarm MMO",
  lead: "Los mejores comandantes y clanes de Swarm MMO, ordenados por la energía acumulada.",
  introHtml:
    "La clasificación cambia sin parar mientras los jugadores toman soles, ganan galaxias y hacen crecer sus imperios. ¿Te ves entre los 100 primeros?",
  playersHeading: "Mejores jugadores",
  clansHeading: "Mejores clanes",
  outroHtml:
    '¿Acabas de llegar? En el <a href="/es/wiki">wiki de Swarm MMO</a> se explica cómo funcionan la energía, los soles y los agujeros negros.',
};

export const PATCH_NOTES: PatchNotesContent = {
  title: "Notas del parche — Swarm MMO",
  description:
    "Todos los cambios de Swarm MMO que un jugador notaría, con fecha, los más recientes primero: mecánicas nuevas, cambios de equilibrio y correcciones.",
  heading: "Notas del parche",
  lead: "Lo que ha cambiado en Swarm MMO, lo más reciente primero.",
};

export const NOT_FOUND: NotFoundContent = {
  title: "Página no encontrada — Swarm MMO",
  description:
    "Esta página no existe. Juega a Swarm MMO, un MMO de estrategia espacial gratuito para navegador.",
  heading: "Perdido en el espacio profundo",
  lead: "Esa página se ha salido de alcance. Aquí no hay nada.",
  back: "Volver a la galaxia",
  outroHtml:
    'O pásate por el <a href="/es/wiki">wiki</a> o por la <a href="/es/leaderboard">clasificación</a>.',
};
