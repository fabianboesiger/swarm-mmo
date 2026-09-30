// Türkçe tür sayfaları: kategori merkezi ve altındaki karşılaştırmalar.
//
// Bunlar bir mekaniği belgelemekten çok bir aramaya cevap verir. Okuyan kişi "ogame gibi
// oyunlar" gibi bir sorgudan gelir, oyunu hiç bilmez ve okumaya devam edip etmeyeceğine
// aşağı yukarı on saniyede karar verir. Bu yüzden her sayfa oyunun ne olduğunu söyler,
// aranan şeyle dürüstçe karşılaştırır ve neyi yapmadığını açıkça yazar. Yalnızca pazarlama
// yapan bir sayfa geçit sayfası olurdu ve öyle muamele görmeyi hak ederdi.
//
// Gövdeler elle yazılmış, güvenilen HTML'dir (<b>/<table> bilerek kullanılır) ve ham
// basılır. Geri kalan her şey metin olarak basılıp kaçışlanır, yani düz "&" taşır.
//
// Sayılar yalnızca `b` üzerinden gelir. Elle yazılmış binlik ayraçlı sayıları
// numbers.test.ts yakalar.
//
// Bilerek JSX içermez: Playwright testleri bu modülü içe aktarır.
import { PLAY_PATH } from "../../site.js";
import type { Balance } from "../numbers.js";
import type { GenreHubContent, GenrePage } from "../../types.js";

const SUFFIX = " — Swarm MMO";

export function genreHub(b: Balance): GenreHubContent {
  return {
    segment: "uzay-strateji-oyunlari",
    title: "Tarayıcıda Uzay MMO'su ve Strateji Oyunları" + SUFFIX,
    description:
      "Swarm MMO, tarayıcıda oynanan ücretsiz bir uzay MMO'sudur, kurulum gerektirmez. OGame ve Galcon gibi sırayla işleyen imparatorluk kurma oyunları ve gerçek zamanlı bölge oyunlarıyla karşılaştırma.",
    heading: "Tarayıcıda uzay MMO'su ve strateji oyunları",
    lead: "Türün iki yarısı, onları ayıran dört soru ve Swarm MMO'nun durduğu yer.",
    introHtml: `
<p>Tarayıcıda uzay stratejisi, birbirinden hayli farklı iki tür oyunu kapsar; insanların "eskiden oynadığım oyun gibi bir şey" derken kastettiklerinin çoğu, bu ikisinden hangisini düşündüklerine bakar.</p>

<h2>İki tür oyun</h2>
<p><b>Sayaçla işleyen imparatorluk kurma oyunları.</b> Bir gezegenin olur, binaları sıraya koyarsın, bir madenin bitmesini beklersin ve saatler sonra varacak filolar yollarsın. Referans noktası OGame'dir ve türün çoğu onun biçimini korur: birkaç kaynak, bir araştırma ağacı, bir inşa sırası, birlikte hareket edilecek bir ittifak. Bir oturum, birkaç dakika sıra kurmaktan ibarettir; bekleme sen izlesen de izlemesen de işler.</p>
<p><b>Gerçek zamanlı bölge oyunları.</b> Birlikleri bir gezegenden diğerine sürüklersin ve kavga varışta, saniyeler içinde çözülür. Referans noktası Galcon'dur. Üretim otomatiktir, sıra yoktur ve tek karar elindekini nereye yollayacağındır. Bir oturum maç kadar sürer.</p>
<p>Swarm MMO, birincinin saatiyle işleyen ikinci biçimdir. Tek kaynak sondadır ve verdiğin tek emir sürüklemektir, ama galaksi kalıcı ve ortaktır: her sürü, aynı anda başkalarının da uğruna dövüştüğü bir haritayı geçer, bu da onu tek seferlik bir maçtan çok bir uzay MMO'su yapar.</p>

<h2>Sorulmaya değer dört soru</h2>
<p>Bu türde ekran görüntüleri birbirine benzer. Bir oyunun gerçekte nasıl oynandığını değiştiren farklar şunlardır.</p>
<p><b>Sen yokken de işler mi?</b> Swarm MMO'da L seviyesindeki bir gezegen, bağlı olsan da olmasan da dakikada L sonda üretir, ${b.maxPlanetLevel}. seviyeye kadar, ve hiçbir şey erimez. Bir gezegen bir hafta boyunca bir stoğun üzerinde oturabilir. Aynısı başkalarının gezegenleri için de geçerlidir, yani bıraktığından küçük bir imparatorluğa dönmek bir hata değil, olağan bir sonuçtur.</p>
<p><b>Güç satın alınabilir mi?</b> Krediler kaplama, ifade, renk ve tek bir gün için ${b.commandCentreDayCredits} kredi ya da ${b.commandCentreDays} gün için ${b.commandCentreCredits} kredi tutan Komuta Merkezi panelini alır. Asla sonda, üretim ya da savaş gücü almaz. Göktaşları ${b.meteoriteReward} kredi, başlangıçtaki üç görev de her biri ${b.questReward} kredi öder, yani para birimine hiçbir şey harcamadan ulaşılır.</p>
<p><b>Biter mi?</b> Tarayıcıda pek çok strateji oyunu turlar hâlinde işler ve her turun sonunda herkesi siler. Swarm MMO'da tur yoktur. Kazanma koşulu vardır: bir galaksideki her güneşi tut, çekirdeğindeki kara deliği ele geçir, üzerinde ${b.collapseThreshold} mega sonda biriktir ve çökert. Çökertme, kendi gezegenlerin dâhil o galaksiyi yok eder ve sonrasında sahip olduğun her güneşin ürettiği enerjiyi kalıcı olarak artırır. Bir galaksi kendiliğinden de bitebilir: garnizonsuz bir kara delik ${b.instabilityDays}. günde dengesizleşir ve sonunda kimseye ödeme yapılmadan galaksiyi çökertir.</p>
<p><b>Telefonda çalışır mı?</b> Sürükleme, kutuyla seçim ve radyal menüler fare kadar dokunmatik ekran için de yapıldı; site ilerlemeli web uygulaması olarak ana ekrana eklenebilir. Masaüstünün gerisinde kalan ayrı bir mobil sürüm yok.</p>

<h2>Sayılar nereden geliyor</h2>
<p>Bu sayfadaki her rakam oyunun kendi sabitlerinden çıkar. Geri kalanını <a href="/tr/wiki">wiki</a> belgeler: üretim ve yükseltme maliyetleri <a href="/tr/wiki/planets">Gezegenler</a>'de, bir kavganın nasıl çözüldüğü <a href="/tr/wiki/attacking">Saldırı</a>'da, bir çökertmeye giden yolun tamamı <a href="/tr/wiki/black-holes">Kara Delikler</a>'de.</p>`,
    comparisonsHeading: "Başka bir şey oynadıysan",
    questionsHeading: "Sorular",
    guidesHeading: "Rehberler",
    guidesLeadHtml:
      'Wiki her mekaniği kodun kullandığı sayılarla belgeler. <a href="/tr/wiki">Bütün konular</a>.',
    faq: [
      {
        question: "Tarayıcıdaki en iyi uzay strateji oyunu hangisi?",
        answer:
          'Tek bir cevabı yok, çünkü tür yavaş imparatorluk kurma oyunlarıyla hızlı bölge oyunlarına ayrılır ve bunlar farklı insanlara uyar. Sıra, araştırma ve saatler süren filolar istiyorsan aradığın OGame ailesidir. Tek tür bir emir verip saniyeler içinde çözülmesini istiyorsan Swarm MMO ya da Galcon daha yakın. Farkı <a href="/tr/uzay-strateji-oyunlari/ogame-benzeri-oyunlar">OGame karşılaştırması</a> açıkça anlatıyor.',
      },
      {
        question: "Tarayıcı strateji oyunları hep parayla kazanılır mı?",
        answer:
          "Çoğu öyle, hem de belirli bir anlamda: para üretimi ya da inşa hızını satın alır. Zaman yatırmadan önce bir oyunun para biriminin gerçekte ne yaptığına bakmakta yarar var. Swarm MMO'da krediler kozmetikleri ve bir arayüz panelini alır, kavgayı etkileyen hiçbir şeyi almaz.",
      },
      {
        question: "Swarm MMO oynamak için bir şey kurmam gerekiyor mu?",
        answer:
          "Hayır. Masaüstünde ya da mobilde her modern tarayıcıda çalışır ve hesapsız, misafir olarak doğarsın. Bir e-posta bağlamak ilerlemeni cihazlar arasında taşır.",
      },
      {
        question: "Bir oturum ne kadar sürer?",
        answer:
          "İstediğin kadar. Bir sürü yollayıp inişini izlemek bir dakikadan az sürer, otomasyon da oturumlar arasında bir imparatorluğu ayakta tutabilir. Oyun sonu dakikayla değil günle ölçülür.",
      },
    ],
  };
}

export function genrePages(b: Balance): GenrePage[] {
  return [
    {
      page: "like-ogame",
      slug: "ogame-benzeri-oyunlar",
      nav: "OGame benzeri oyunlar",
      title: "OGame Benzeri Oyunlar" + SUFFIX,
      description:
        "OGame'den Swarm MMO'ya neyin taşındığı ve neyin taşınmadığı: inşa sırası yok, tek kaynak, saniyelerde varan filolar ve gerçekten kazanılabilen bir galaksi.",
      heading: "OGame benzeri oyunlar",
      lead: "Ne taşınır, ne taşınmaz ve taşınmıyorsa nereye bakmalı.",
      body: `
<p>OGame'i bırakanlar genellikle başka bir yerde aynı dört şeyi ister: çıkış yaptıklarında da işlemeye devam eden bir evren, birlikte hareket edecekleri bir ittifak, varması gerçek zaman alan saldırılar ve kurulacak hiçbir şeyin olmaması. Swarm MMO'da dördü de var. Neredeyse her başka bakımdan daha küçük ve daha kaba bir oyun; dürüst özet bu.</p>

<h2>Yan yana</h2>
<table>
<thead><tr><th></th><th>OGame</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Kaynaklar</td><td>Metal, kristal, döteryum, enerji</td><td>Sondalar ve güneşlerden enerji</td></tr>
<tr><td>İnşa sırası</td><td>Oyunun merkezinde</td><td>Yok. Üretim otomatik</td></tr>
<tr><td>Çevrimdışı üretim</td><td>Var</td><td>Var, en üst seviyede dakikada ${b.maxPlanetLevel} sonda</td></tr>
<tr><td>Filo yolculuğu</td><td>Dakikalar ya da saatler</td><td>Saniyeler, galaksi sınırı ötesinde daha uzun</td></tr>
<tr><td>Savaş</td><td>Gemi bileşimi, turlar, enkaz</td><td>Büyük sürü kazanır, kalanı gezegeni tutar</td></tr>
<tr><td>İttifaklar</td><td>Rütbeli ittifaklar</td><td>Rütbeli ve ortak görüşlü klanlar</td></tr>
<tr><td>Bitiş</td><td>Bitmez</td><td>Bir galaksinin kara deliğini çökert</td></tr>
<tr><td>Oturum</td><td>Günde birkaç kez, dakikalarca</td><td>Dakikalarca ya da ziyaretler arasında otomatik</td></tr>
<tr><td>Kurulum</td><td>Tarayıcı</td><td>Tarayıcı</td></tr>
</tbody>
</table>

<h2>Gerçekten farklı olan ne</h2>
<p>OGame'in derinliği hazırlıkta durur. Ne inşa edeceğine, hangi sırayla, hangi komşuya karşı sen karar verirsin ve bir baskın, günler önce kurulmuş bir planın karşılığıdır. Swarm MMO'da bu düzeneğin hiçbiri yok. Her gezegen aynı şeyi üretir, her emir aynı emirdir ve kararlar ne değil, nerede ve ne zaman üzerinedir.</p>
<p>Diğer fark saattir. Bir sürü saniyeler içinde iner, yani bir sınır sen bakarken kayabilir. Yavaş saat başka yerde: teknoloji, tuttuğun güneşlerden gelen enerjiyle alınır, ${b.maxTechLevel}. seviyeye kadar çıkar ve tam bir tur ${b.techRunTotal} enerji tutar; bu, günle ölçülen bir hedeftir. Bir galaksi sınırını geçmek, karşı tarafa bağlı bir paya mal olur; henüz ilk ${b.gracePeriodDays} günü içindeki bir galaksiye karşı sürünün tamamına. Dolayısıyla hiçbir şey saatlerce yol almasa da haritada gerçek bir mesafe vardır.</p>

<h2>Swarm MMO'da olmayanlar</h2>
<ul>
<li><b>Casusluk yok.</b> Görüş alanındaysa bir gezegende ne olduğunu görürsün; rapor için yollanacak bir sonda ya da saklanacak bir şey yok.</li>
<li><b>Filo bileşimi yok.</b> Tek birim var. Bir kavgayı kaç tanesinin vardığı belirler, ne oldukları değil.</li>
<li><b>O derinlikte bir araştırma ağacı yok.</b> Teknolojiler, ön koşullu bir kafes değil, enerjiyle alınan bir avuç daldır.</li>
<li><b>Ticaret, pazar ya da keşif seferi yok.</b> Başka oyuncudan hiçbir şey alınmaz ve filoyu bir şeyin üzerine yollamaktan başka gidecek yer yoktur.</li>
<li><b>Ay ya da enkaz alanı yok.</b> Yok edilen bir sürü geriye hiçbir şey bırakmaz.</li>
</ul>
<p>OGame'de sevdiğin kısımlar bunlarsa daha yakın seçenekler Hades' Star ve Astro Empires; ikisi de sırayı ve filo ayrıntısını korur. O ihtiyaç için Swarm MMO yanlış oyun ve aksini iddia etmenin anlamı yok.</p>

<h2>Ne taşınır</h2>
<p>En iyi taşınan alışkanlık sınır farkındalığıdır. Seninkilerin yakınında renk değiştiren gezegenler birinin sana doğru büyüdüğü anlamına gelir ve cevap hep olduğu gibidir: tutmayı düşündüklerini takviye et ve yükselt. Bir yükseltme ${b.upgradeCostPerLevel} &times; seviye&sup2; sonda tutar, yani 2. seviye için ${b.upgradeToLevel2}, 3. seviye için ${b.upgradeToLevel3}, 4. seviye için ${b.upgradeToLevel4}, ${b.maxPlanetLevel}. seviyeye kadar.</p>
<p>Klanlar ittifakın işlediği gibi işler. Üyeler görüşü paylaşır, birbirlerinin gezegenlerini takviye edebilir ve klan aralarında bir galaksideki her güneşi tuttuğunda o galaksi fethedilmiş sayılır; kara deliği alınabilir kılan da budur.</p>
<p><a href="${PLAY_PATH}">Oyna</a> bedavadır ve hesap istemez, dolayısıyla bu takasın sana uyup uymadığını öğrenmenin en ucuz yolu beş dakika sürer.</p>`,
      questionsHeading: "Sorular",
      faq: [
        {
          question: "Swarm MMO OGame gibi mi?",
          answer:
            "Yapı olarak evet: kalıcı ve ortak bir evren, sen çevrimdışıyken de süren üretim, klanlar ve kurulacak bir istemcinin olmaması. Ayrıntıda hayır: inşa sırası yok, dört yerine tek kaynak var ve saldırılar saatlerle değil saniyelerle iner.",
        },
        {
          question: "Swarm MMO'da OGame'deki gibi inşa sırası ve araştırma var mı?",
          answer: `Sıra yok. Üretim otomatiktir ve hızını gezegenin seviyesi belirler. Teknolojiler var; tuttuğun güneşlerden gelen enerjiyle alınır ve ${b.maxTechLevel}. seviyeye kadar çıkar, ama ön koşullu bir ağaçtan çok bir avuç daldır.`,
        },
        {
          question: "Çevrimdışıyken saldırıya uğrayabilir miyim?",
          answer:
            "Evet. Galaksi kesintisiz işler ve sen sekmeyi kapattığında diğer oyuncular durmaz. Otomasyon sen yokken savunabilir ve büyüyebilir, döndüğünde de ne olduğunu kayıt anlatır.",
        },
        {
          question: "Bir Swarm MMO evreninin sonu var mı?",
          answer: `Var, ama zamanlanmış bir silme değil, kazanma koşulu olarak. Bir galaksideki her güneşi tut, çekirdeğindeki kara deliği al, ${b.collapseThreshold} mega sonda biriktir ve çökert. Prestijin, enerjin, teknolojin, kredilerin ve kaplamaların çökertmeden sağ çıkar; galaksi çıkmaz.`,
        },
      ],
      wikiLinks: ["clans", "energy-and-tech", "automation", "black-holes"],
    },
    {
      page: "like-galcon",
      slug: "galcon-benzeri-oyunlar",
      nav: "Galcon benzeri oyunlar",
      title: "Galcon Benzeri Oyunlar" + SUFFIX,
      description:
        "Swarm MMO, Galcon'un gezegenler arası sürükleme hareketini kalıcı ve ortak bir galakside kullanır: tur yok, kapasite sınırı yok, binlerce oyuncu ve bir kazanma koşulu.",
      heading: "Galcon benzeri oyunlar",
      lead: "Aynı hareket, özel bir maç yerine herkesle paylaşılan bir galakside.",
      body: `
<p>Hareketi oturtan oyun Galcon'dur: sahip olduğun bir gezegenden istediğin bir gezegene sürükle, orada duranın bir kısmı uçup savaşsın. Swarm MMO aynı hareketi kullanır. Değiştirdiği şey çevresindeki her şey, yani bir mekanik değil bir maç.</p>

<h2>Yan yana</h2>
<table>
<thead><tr><th></th><th>Galcon</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Temel emir</td><td>Gezegenler arası sürükleme</td><td>Gezegenler arası sürükleme</td></tr>
<tr><td>Uzunluk</td><td>Dakikalar süren bir maç</td><td>Tur yok, ama bir galaksi yine de biter</td></tr>
<tr><td>Rakipler</td><td>Bir avuç kişi ya da yapay zekâ</td><td>Galaksideki herkes aynı anda</td></tr>
<tr><td>Harita</td><td>Maç başına üretilir</td><td>Ortak bir sarmal galaksi, doldukça yenileri</td></tr>
<tr><td>Kapasite</td><td>Gezegenler dolar</td><td>Sınır yok ve hiçbir şey erimez</td></tr>
<tr><td>İlerleme</td><td>Maçlar arasında yok</td><td>Hesabında enerji, teknoloji, prestij</td></tr>
<tr><td>Çevrimdışı</td><td>Maç biter</td><td>Üretim ve otomasyon sürer</td></tr>
<tr><td>Kazanmak</td><td>Haritayı tut</td><td>Bir galaksinin kara deliğini çökert</td></tr>
</tbody>
</table>

<h2>Kalıcılık neyi değiştirir</h2>
<p>Bir maçta biriktirme diye bir şey yoktur. Maç bittiğinde elindeki her şey ya harcanmış ya boşa gitmiştir. Swarm MMO'da kapasite sınırı yok ve hiçbir şey erimiyor, yani bir gezegen bir stoğu süresiz tutabilir ve beklemek gerçek bir strateji olur. ${b.maxPlanetLevel}. seviyedeki bir gezegen o yığına her dakika ${b.maxPlanetLevel} sonda ekler, sen orada olsan da olmasan da.</p>
<p>Bir hatanın bedelini de değiştirir. Kaybedilen bir maç dakikalar içinde biter; kaybedilen bir sınırla ise yan yana yaşarsın. Bu iki tarafa da işler, çünkü fazla yayılan bir komşu haftanın geri kalanında oynatabileceğin bir sınırdır.</p>
<p>Güneşlerin ve kara deliklerin Galcon'da karşılığı yok. Bir güneş enerji öder, enerji teknoloji alır ve bir güneşe yollanan sondalar varışta ${b.superProbeCost}'e 1 oranıyla süper sondaya dönüşür. Süper sondalar bir kara delikte ${b.megaProbeCost}'e 1 oranıyla yeniden mega sondaya dönüşür ve tuttuğun bir kara delikteki ${b.collapseThreshold} mega sonda galaksiyi çökertmene izin verir.</p>

<h2>Swarm MMO'da olmayanlar</h2>
<ul>
<li><b>Maç yok.</b> Sıraya girilecek bir şey ve lobi yok. Canlı haritaya doğarsın.</li>
<li><b>Yapay zekâ rakip yok.</b> Sahipsiz gezegenlerin garnizonu vardır, ama sana karşı bilerek oynayan tek şey başka insanlardır.</li>
<li><b>Tek oyunculu kampanya ya da bulmaca modu yok.</b></li>
<li><b>Sabit maç süresi yok.</b> Bir tramvay yolculuğunda biten bir oyun istiyorsan bu yanlış biçim.</li>
</ul>
<p>Kısa ve kendi içinde kapalı biçimi koruyan en yakın oyunlar Auralux ve Eufloria. Galcon'un kendisi hâlâ bunun en temiz sürümü.</p>

<h2>Galcon alışkanlığıyla başlamak</h2>
<p>Kas hafızası doğrudan taşınır, iki alışkanlığın ayarlanması gerekir. Bir maçın ödüllendireceğinden daha sert yayıl, çünkü aldığın her gezegen sen onu tuttuğun sürece bileşik faiz gibi işler. Bir de yükselt; bunun Galcon'da karşılığı yok: ${b.upgradeCostPerLevel} &times; seviye&sup2; sonda bir seviye alır, yani 2. seviye için ${b.upgradeToLevel2}, 3. seviye için ${b.upgradeToLevel3}, ve yüksek bir seviye tek seferlik bir kazanç değil, kalıcı olarak yüksek bir hızdır.</p>
<p>Tarayıcıda, misafir olarak, hiçbir şey kurmadan <a href="${PLAY_PATH}">oyna</a>.</p>`,
      questionsHeading: "Sorular",
      faq: [
        {
          question: "Swarm MMO Galcon'la aynı mı?",
          answer:
            "Temel emir aynı: gezegeninden bir hedefe sürüklersin ve sondalarının bir kısmı uçar. Fark, haritanın bir maç değil kalıcı ve ortak olması; üretim, yükseltmeler ve toprak oturumlar arasında devam eder.",
        },
        {
          question: "Swarm MMO'da kısa maçlar var mı?",
          answer:
            "Yok. Tur ve lobi yok. Bir galaksi er ya da geç biter, bir oyuncu tarafından çökertilir ya da dengesizleşmeye bırakılır, ama hemen yenisi doğar ve ziyaretin kendisi dilediğin kadar kısa olabilir.",
        },
        {
          question: "Gezegenler Galcon'daki gibi doluyor mu?",
          answer:
            "Hayır. Kapasite sınırı yok ve hiçbir şey erimiyor, yani bir gezegen istediği kadar büyük bir stoğun üzerinde oturabilir. Bu da biriktirmeyi israf değil gerçek bir seçenek yapar.",
        },
        {
          question: "Swarm MMO'yu yapay zekâya karşı oynayabilir miyim?",
          answer:
            "Hayır. Sahipsiz gezegenler garnizon tutar ve alınmaları gerekir, ama sana karşı hamle yapan her rakip başka bir oyuncudur.",
        },
      ],
      wikiLinks: ["getting-started", "attacking", "planets", "suns"],
    },
    {
      page: "idle",
      slug: "idle-uzay-oyunlari",
      nav: "Idle uzay oyunu",
      title: "Idle & Artımlı Uzay Oyunları" + SUFFIX,
      description:
        "Swarm MMO çevrimdışıyken sonda üretir, kendi yayılmasını otomatikleştirir ve prestij katmanı olarak bir galaksi çökertmesini kullanır. Ayrıca PvP'dir, ki çoğu idle oyun değildir.",
      heading: "Idle ve artımlı uzay oyunları",
      lead: "Nesi idle, nesi değil ve bir prestij turu neye benziyor.",
      body: `
<p>Swarm MMO'da bir artımlı oyunun kurulduğu üç parça var: büyüyen bir hız, tıklamayı ortadan kaldıran bir otomasyon ve kendini amorti eden bir sıfırlama. Bir de hızın ürettiğini alabilecek başka oyuncular var. Son kısım senin için bir engelse bu oyun sana göre değil ve sayfanın geri kalanı bunu değiştirmez.</p>

<h2>Hız</h2>
<p>Sahip olduğun her gezegen dakikada kendi seviyesi kadar sonda üretir: 1. seviye 1, ${b.maxPlanetLevel}. seviye ${b.maxPlanetLevel}. Bir seviye ${b.upgradeCostPerLevel} &times; seviye&sup2; sonda tutar, yani 2. seviye için ${b.upgradeToLevel2}, 3. seviye için ${b.upgradeToLevel3}, 4. seviye için ${b.upgradeToLevel4}. Kapasite sınırı yok ve hiçbir şey erimiyor, dolayısıyla yığın sen harcamadıkça ya da gezegeni kaybetmedikçe yalnızca büyür.</p>
<p>Büyüme aynı anda iki yerden gelir: daha çok gezegen ve elindekilerde daha yüksek seviye. Güneşler üçüncüyü ekler; ${b.maxTechLevel}. seviyeye kadar teknoloji satın alan enerjiyi öder, tam bir tur ${b.techRunTotal} enerji tutar.</p>

<h2>Otomasyon</h2>
<p>İlk birkaç dakikadan sonra tıklamak isteğe bağlıdır. Bir gezegen, parası yeter yetmez kendini yükseltecek ve ${b.thresholdMin} ile ${b.thresholdMax} arasında seçtiğin bir eşikte sondalarını en yakın dost güneşe ya da haritada seçtiğin bir hedefe yollayacak şekilde ayarlanabilir. Güneşler aynısını bir kademe yukarıda yapar ve galaksilerinin kara deliğine süper sonda besler.</p>
<p>Komuta Merkezi bu ayarlardan birini tek bir eylemle bütün bir imparatorluğa, en fazla ${b.commandBatchSize}'lük dilimler hâlinde uygular; elli gezegen yönetmekle beş yüz gezegen yönetmek arasındaki fark budur. ${b.commandCentreDays} gün için ${b.commandCentreCredits} kredi, ya da tek bir gün için ${b.commandCentreDayCredits} kredi tutar.</p>

<h2>Prestij katmanı</h2>
<p>Sıfırlama çökertmedir. Bir galaksideki her güneşi tut, çekirdeğindeki kara deliği ele geçir, üzerinde ${b.collapseThreshold} mega sonda biriktir ve çökert. Galaksi, içindeki gezegenlerin dâhil yok olur ve sonrasında sahip olduğun her güneş kalıcı olarak daha çok enerji üretir. Prestij, enerji, teknoloji seviyeleri, krediler ve kaplamalar hesapta durur ve her çökertmeden sağ çıkar.</p>
<p>Bir çökertmeyi satın alma değil proje yapan şey dönüşüm zinciridir: sondalar bir güneşte ${b.superProbeCost}'e 1 oranıyla süper sondaya, süper sondalar bir kara delikte ${b.megaProbeCost}'e 1 oranıyla mega sondaya dönüşür ve tam bir birimin altındaki her şey hiç olarak varır. Bir galaksi sınırını geçmek, hedef galaksi yaşlandıkça düşen bir paya mal olur ve iki tabanı da onunla birlikte yükseltir: bir doğum galaksisinin ilk ${b.gracePeriodDays} günü boyunca her şey, bu da içinde doğan oyuncuların dışarıdan kimse onlara ulaşamadan önce sahip olduğu süredir, sonra sınır ${b.borderTollOpenDays}. günde tamamen açılana kadar günde yüzde ${b.borderTollDecayPctPerDay} daha az. Her zaman sınırı hiç olmayan bir galaksi vardır, yani tam güçle saldırılacak bir yer hep vardır.</p>

<h2>Idle oyun olmaktan çıktığı yer</h2>
<ul>
<li><b>Hızın çekişmeli.</b> Sen çevrimdışıyken gezegenler alınabilir. Otomasyon savunur ve yayılır, ama hiçbir şeyi güvenceye almaz.</li>
<li><b>Sıfırlama bütün bir galaksi ister.</b> Bir çökertme, içindeki her güneşi tutmaya bağlıdır, yani prestij bekleyerek geçilen bir eşik değil bir fetihtir.</li>
<li><b>Sayılar küçük kalır.</b> Üretim seviyeyle doğrusaldır ve izlenecek üstel bir ölçekleme yoktur, dolayısıyla çekici bulduğun şey bir sayacın 1e30'a varmasını izlemekse bu o değil.</li>
</ul>
<p>Türle paylaştığı şey, uzakta geçen zamanın boşa gitmemesi ve can sıkacak kadar büyüyen bir imparatorluğun otomatikleştirilebilir olmasıdır. Tarayıcıda, kurulum ve hesap olmadan <a href="${PLAY_PATH}">oyna</a>.</p>`,
      questionsHeading: "Sorular",
      faq: [
        {
          question: "Swarm MMO bir idle oyun mu?",
          answer:
            "Kısmen. Sen çevrimdışıyken üretim ve otomasyon sürer ve bir imparatorluk büyük ölçüde el değmeden işletilebilir, ama oyun oyuncuya karşıdır, yani çalışır bıraktığın şey sen yokken alınabilir.",
        },
        {
          question: "Swarm MMO'da prestij var mı?",
          answer: `Var. Bir galaksinin kara deliğini çökertmek, kendi mülklerin dâhil o galaksiyi yok eder ve sahip olduğun her güneşin ürettiği enerjiyi kalıcı olarak artırır. Galaksideki her güneşi ve kara delikte ${b.collapseThreshold} mega sondayı ister.`,
        },
        {
          question: "Ne kadarı otomatikleştirilebilir?",
          answer: `Gezegen yükseltmeleri ve sondaları ${b.thresholdMin} ile ${b.thresholdMax} arasında bir eşikte en yakın dost güneşe ya da seçilmiş bir hedefe yollamak. Güneşler kendi kara deliklerini aynı yolla besleyebilir. Kimsenin sahip olmadığı bir şeyi almak elle seçilmiş bir hedef ister, ya da bütün bir imparatorluğu tek eylemle en yakın sahipsiz komşularına yöneltebilen <a href="/tr/wiki/command-center">Komuta Merkezi</a>'ni. Kaydedilmiş bir Komuta Merkezi sorgusu zamanlanarak da çalışabilir.`,
        },
        {
          question: "Oynamayı bıraktığımda ilerlememi kaybeder miyim?",
          answer:
            "Gezegenler kaybedilebilir, ama hesaptaki hiçbir şey kaybedilmez. Prestij, enerji, teknoloji seviyeleri, krediler ve kaplamalar kalır; sen yokken de üretim sürer.",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "planets"],
    },
  ];
}
