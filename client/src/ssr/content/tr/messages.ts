// Türkçe arayüz metinleri: gezinme, düğmeler, tablo başlıkları.
//
// Typed as `Messages`, so the compiler names any key that is missing or invented. Whole
// sentences live in pages.ts, landing.ts, wiki.ts and genre.ts as prose.
import type { Messages } from "../../i18n/messages.js";

export const messages: Messages = {
  nav: { play: "Oyna", wiki: "Wiki", leaderboard: "Sıralama", language: "Dil" },
  footer: {
    play: "Swarm MMO oyna",
    wiki: "Wiki",
    leaderboard: "Sıralama",
    patchNotes: "Yama Notları",
    discord: "Discord",
  },
  play: { label: "OYNA", now: "Hemen oyna" },
  wiki: { readNext: "Sırada:", allTopics: "Bütün konular" },
  genre: {
    hub: "Uzay strateji oyunları",
    readNext: "Sırada:",
    allPages: "Bütün karşılaştırmalar",
    readMore: "Wiki'de dahası:",
    /** Above the list of genre pages at the foot of the landing page. */
    landingLinks: "Uzay strateji oyunları:",
    /** Alt text and caption of the map picture on the genre pages. */
    mapAlt: "Swarm MMO haritasında savaşan üç oyuncu: sonda sürüleri, üzerinde sayılar olan gezegenler ve iki güneş arasında uçuyor.",
    mapCaption: "Her gezegen, üzerindeki sonda sayısını gösterir. Çizgiler uçuştaki sürülerdir.",
  },
  leaderboard: {
    rank: "#",
    player: "Oyuncu",
    clan: "Klan",
    members: "Üye",
    energy: "Enerji",
    noPlayers: "Henüz oyuncu yok.",
    noClans: "Henüz klan yok.",
    updating: "Sıralama güncelleniyor, birazdan tekrar bak.",
  },
};
