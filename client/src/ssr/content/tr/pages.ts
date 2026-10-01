// Wiki dışındaki sayfaların Türkçe metinleri: merkez sayfa, sıralama ve 404.
// Açılış sayfasının metni, kendi bilgileri ve soruları ile birlikte landing.ts'te.
//
// İçinde bağlantı geçen cümleler tek bir HTML dizesi olarak durur; böylece bağlantı
// Türkçenin istediği yere gidebilir. ../../types.ts içindeki nota bakınız.
import { DISCORD_URL } from "../../site.js";
import type { LeaderboardContent, NotFoundContent, PatchNotesContent, WikiHubContent } from "../../types.js";

export const WIKI_HUB: WikiHubContent = {
  title: "Swarm MMO Wiki — Nasıl Oynanır, Gezegenler, Savaş ve Prestij",
  description:
    "Swarm MMO nasıl oynanır, oyunun kullandığı sayılarla: gezegen üretimi ve yükseltme maliyetleri, savaş, güneşler, kara delikler, enerji ve teknoloji, klanlar, otomasyon ve kontroller.",
  heading: "Swarm MMO Wiki",
  lead: "Ücretsiz ve gerçek zamanlı uzay strateji MMO'su Swarm MMO'nun mekaniklerine, kontrollerine ve oyun sonuna dair rehberler.",
  introHtml:
    "<p>Swarm MMO, tarayıcıda oynanan kalıcı bir uzay strateji oyunudur. Sonda üreten gezegenlerin olur, düşman ve sahipsiz dünyaları almak için sürüler yollarsın, enerji için güneşleri tutarsın ve kalıcı prestij uğruna bir galaksinin tamamını fethedip kara deliğini çökertmeye çalışırsın. Sen yokken de evren işlemeye devam eder.</p>",
  guidesHeading: "Rehberler",
  outroHtml: `Başka bir oyundan mı geliyorsun? Karşılaştırma için <a href="/tr/uzay-strateji-oyunlari">uzay strateji oyunları</a> sayfasına bak. Sorun mu var, takım mı arıyorsun? <a href="${DISCORD_URL}" rel="noopener">Discord'a katıl</a>.`,
};

export const LEADERBOARD: LeaderboardContent = {
  title: "Sıralama — Swarm MMO",
  description:
    "Swarm MMO'nun anlık sıralaması: bu ücretsiz tarayıcı tabanlı uzay strateji MMO'sunda toplam enerjiye göre en iyi oyuncular ve klanlar.",
  heading: "Swarm MMO Sıralaması",
  lead: "Swarm MMO'nun en iyi komutanları ve klanları, topladıkları toplam enerjiye göre.",
  introHtml:
    "Oyuncular güneş aldıkça, galaksi kazandıkça ve imparatorluklarını büyüttükçe sıralama sürekli değişir. İlk 100'e girebilir misin?",
  playersHeading: "En iyi oyuncular",
  clansHeading: "En iyi klanlar",
  outroHtml:
    'Yeni misin? Enerjinin, güneşlerin ve kara deliklerin nasıl işlediğini <a href="/tr/wiki">Swarm MMO Wiki</a>\'de bulabilirsin.',
};

export const PATCH_NOTES: PatchNotesContent = {
  title: "Yama Notları — Swarm MMO",
  description:
    "Swarm MMO'daki oyuncunun fark edeceği bütün değişiklikler, tarihli, en yeniden en eskiye: yeni mekanikler, denge değişiklikleri ve düzeltmeler.",
  heading: "Yama Notları",
  lead: "Swarm MMO'da ne değişti, en yeniden en eskiye.",
};

export const NOT_FOUND: NotFoundContent = {
  title: "Sayfa bulunamadı — Swarm MMO",
  description:
    "Böyle bir sayfa yok. Ücretsiz tarayıcı tabanlı uzay strateji MMO'su Swarm MMO'yu oyna.",
  heading: "Uzayın derinliklerinde kayboldun",
  lead: "O sayfa menzil dışına sürüklendi. Burada bir şey yok.",
  back: "Galaksiye dön",
  outroHtml:
    'Ya da <a href="/tr/wiki">wiki</a>\'ye veya <a href="/tr/leaderboard">sıralamaya</a> göz at.',
};
