// Açılış sayfasının Türkçe metni: tanıtım, bilgi şeridi, sahne açıklamaları ve oyuncunun
// oyna düğmesine basmadan önce sorduğu sorular.
//
// SSS cevapları <a> etiketi taşır ve ham olarak yerleştirilir; geri kalan her alan metin
// olarak işlenip kaçışlanır, o yüzden burada düz "&" ile yazılır.
//
// JSX yok: Playwright testleri LANDING_CONTENT'i içe aktarır.
import { DISCORD_URL, PLAY_PATH } from "../../site.js";
import type { LandingContent, QuestionAnswer } from "../../types.js";

const TITLE = "Swarm MMO — Ücretsiz uzay strateji oyunu";
const DESCRIPTION =
  "Swarm MMO, tarayıcıda oynanan ücretsiz bir uzay MMO'sudur. Gezegenlere sahip ol, sonda sürüsü gönder ve bir galaksinin kara deliğini çökert.";

const FACTS = [
  { label: "Fiyat", value: "Ücretsiz" },
  { label: "Kurulum", value: "Yok, tarayıcıda çalışır" },
  { label: "Hesap", value: "İsteğe bağlı" },
  { label: "Dünya", value: "Kalıcı" },
];

const TILES = [
  {
    preset: "expand",
    label: "Bir ana gezegen, çevresindeki sahipsiz gezegenleri alıyor",
    title: "Sahipsizleri al",
    description: "Sahipsiz ya da düşman gezegenleri alarak toprağını büyüt",
  },
  {
    preset: "sun",
    label: "İki oyuncu, çekişmeli bir güneşe sonda gönderiyor",
    title: "Bir güneş tut",
    description: "Enerji toplamak ve teknolojini yükseltmek için güneş al",
  },
  {
    preset: "blackhole",
    label: "Güneşler, çökene kadar bir kara deliğe süper sonda aktarıyor",
    title: "Galaksiyi çökert",
    description: "Bir kara deliği çökert ve koca galaksileri yok et",
  },
];

/**
 * Oyuncunun ilk tıklamadan önce sorduğu sorular; mekanik soruları değil. Sayfadaki SSS de
 * FAQPage zengin sonucu da bu tek diziden üretilir.
 */
const FAQ: QuestionAnswer[] = [
  {
    question: "Swarm MMO ücretsiz mi?",
    answer:
      'Evet, üstelik kurulacak bir şey de yok. Krediler kaplamalar, ifadeler, renkler ve Komuta Merkezi için isteğe bağlı bir para birimidir; asla sonda, üretim ya da savaş gücü vermez; göktaşları ve görevler ise bedava dağıtır. Bkz. <a href="/tr/wiki/cosmetics">Krediler ve kaplamalar</a>.',
  },
  {
    question: "Hesap açmam gerekir mi?",
    answer:
      "Hayır. Oyna'ya bas, misafir olarak başla. E-posta bağlamak ilerlemeni cihazlar arasında taşır ve kredi harcamak için gerekir; misafirken kazandığın krediler giriş yaptığın hesaba taşınır.",
  },
  {
    question: "Ben yokken ne oluyor?",
    answer:
      'Gezegenler üretmeye, otomasyonlar ateşlemeye, diğer oyuncular saldırmaya devam eder. Bıraktığından küçük bir imparatorlukla dönmek olağan bir sonuçtur. Bkz. <a href="/tr/wiki/automation">Otomasyon</a>.',
  },
  {
    question: "Bir galaksi ne kadar sürer?",
    answer:
      'Tur diye bir şey yok; var olanlar doldukça yeni galaksiler doğar. Ama tek bir galaksi sonsuza dek sürmez: kara deliği er ya da geç dengesizleşir ve kendi garnizonunu tüketmeye başlar; garnizon biterse galaksi kimseye ödeme yapmadan çöker. Kesin süre <a href="/tr/wiki/black-holes">Kara Delikler</a> sayfasında. Prestij, enerji, teknoloji seviyeleri, krediler ve kaplamalar hesabında durur ve her çöküşten sağ çıkar.',
  },
  {
    question: "Telefonda çalışıyor mu?",
    answer:
      "Evet. Modern her mobil tarayıcıda çalışır; sürükleme, Seç modu ve halka menüler dokunmatikte de işler. Ana ekrana eklersen Progressive Web App olarak kurulur.",
  },
  {
    question: "Gerisini nereden öğrenirim?",
    answer: `<a href="/tr/wiki">Wiki</a> her mekaniği gerçek sayılarla anlatır, <a href="${DISCORD_URL}" rel="noopener">Discord</a> ise klanların üye aradığı yerdir.`,
  },
];

export const LANDING_CONTENT: LandingContent = {
  title: TITLE,
  description: DESCRIPTION,
  heroLeadHtml:
    "<b>Tarayıcıda oynanan ücretsiz uzay strateji oyunu.</b> Gezegenlere sahip ol, sonda sürüleri gönder ve sen yokken de işlemeye devam eden bir galaksi için diğer oyuncularla savaş.",
  playNoteHtml: `İndirme yok, kayıt yok. Misafir olarak başlıyorsun. <a href="${PLAY_PATH}?login=1&lang=tr">Bunun yerine giriş yap</a>`,
  aboutHeading: "Oyun hakkında",
  aboutHtml: `
<p>Swarm MMO, tek bir kaynağı ve tek bir hareketi olan, tarayıcıda oynanan bir <a href="/tr/uzay-strateji-oyunlari/uzay-mmo">uzay MMO'sudur</a>. Senin olan gezegenler sonda üretir, sen de almak istediğin şeyin üstüne sonda sürüklersin. Yapım sırası ve kapasite sınırı yoktur: bir gezegen istediği kadar sonda biriktirebilir ve hiçbir şey erimez.</p>
<p>Sahipsiz gezegenlerle çevrili bir ana gezegende başlarsın; aynı galakside güneşler ve merkezde bir kara delik de vardır. Güneşler enerji öder, enerji teknolojiyi öder, kara delik ise tek kazanma yoludur. Birini çökertmek koca galaksiyi, senin elindekiler dahil, yok eder ve karşılığında kalıcı bir bonus verir.</p>`,
  questionsHeading: "Sorular",
  guidesHeading: "Rehberler",
  guidesLeadHtml:
    'Wiki her mekaniği kodun kullandığı sayılarla belgeler. Başka bir oyundan geldiysen <a href="/tr/uzay-strateji-oyunlari">tür sayfaları</a> ikisini yan yana karşılaştırır.',
  closerHeading: "Şu anda birileri gezegen alıyor",
  closerHtml:
    'Ücretsiz, tarayıcıda, kayıt olmadan. Ya da kimin önde olduğuna <a href="/tr/leaderboard">sıralamadan</a> bak.',
  facts: FACTS,
  tiles: TILES,
  faq: FAQ,
};
