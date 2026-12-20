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
    // Query ownership, checked by keywordOwnership.test.ts: the hub owns the space MMO head
    // term since 82da813 (5 Oct 2026). Do not move it to the space-mmo article or the landing.
    title: "Uzay MMO ve Strateji Oyunları, Tarayıcıda" + SUFFIX,
    description:
      "Uzay MMO oyunları karşılaştırması: OGame, EVE Online, DarkOrbit ve Swarm MMO; indirme, tempo ve kalıcı dünya. Ayrıca tarayıcı strateji oyunları.",
    heading: "Tarayıcıda uzay MMO ve uzay strateji oyunları",
    lead: "Türün iki yarısı, onları ayıran dört soru ve Swarm MMO'nun durduğu yer.",
    introHtml: `
<p>Tarayıcıda uzay stratejisi, birbirinden hayli farklı iki tür oyunu kapsar; insanların "eskiden oynadığım oyun gibi bir şey" derken kastettiklerinin çoğu, bu ikisinden hangisini düşündüklerine bakar.</p>

<h2>İki tür oyun</h2>
<p><b>Sayaçla işleyen imparatorluk kurma oyunları.</b> Bir gezegenin olur, binaları sıraya koyarsın, bir madenin bitmesini beklersin ve saatler sonra varacak filolar gönderirsin. Referans noktası OGame'dir ve türün çoğu onun biçimini korur: birkaç kaynak, bir araştırma ağacı, bir inşa sırası, birlikte hareket edilecek bir ittifak. Bir oturum, birkaç dakika sıra kurmaktan ibarettir; bekleme sen izlesen de izlemesen de işler.</p>
<p><b>Gerçek zamanlı bölge oyunları.</b> Birlikleri bir gezegenden diğerine sürüklersin ve kavga varışta, saniyeler içinde çözülür. Referans noktası Galcon'dur. Üretim otomatiktir, sıra yoktur ve tek karar elindekini nereye göndereceğindir. Bir oturum maç kadar sürer.</p>
<p>Swarm MMO, birincinin saatiyle işleyen ikinci biçimdir. Tek kaynak sondadır ve verdiğin tek emir sürüklemektir, ama galaksi kalıcı ve ortaktır: her sürü, aynı anda başkalarının da uğruna dövüştüğü bir haritayı geçer, bu da onu tek seferlik bir maçtan çok bir <a href="/tr/uzay-strateji-oyunlari/uzay-mmo">uzay MMO'su</a> yapar.</p>

<h2>Uzay MMO'lara kısa bakış</h2>
<table>
<thead><tr><th>Oyun</th><th>İndirme</th><th>Tempo</th><th>Kalıcı dünya</th></tr></thead>
<tbody>
<tr><td>OGame</td><td>Hayır, tarayıcı</td><td>İnşa sıraları, filolar saatler sürer</td><td>Evet, birçok evren</td></tr>
<tr><td>EVE Online</td><td>Evet, PC istemcisi</td><td>Gerçek zamanlı uçuş ve savaş</td><td>Evet, tek ortak sunucu</td></tr>
<tr><td>DarkOrbit</td><td>Evet, oyun istemcisi</td><td>Gerçek zamanlı gemi savaşı</td><td>Evet, birçok sunucu</td></tr>
<tr><td>Swarm MMO</td><td>Hayır, tarayıcı ve telefon</td><td>Gerçek zamanlı sürüler, inşa sırası yok</td><td>Evet, tursuz galaksiler</td></tr>
</tbody>
</table>
<p><a href="/tr/uzay-strateji-oyunlari/ogame-benzeri-oyunlar">OGame karşılaştırması</a> ilk satırı ayrıntılı anlatıyor.</p>

<h2>Sorulmaya değer dört soru</h2>
<p>Bu türde ekran görüntüleri birbirine benzer. Bir oyunun gerçekte nasıl oynandığını değiştiren farklar şunlardır.</p>
<p><b>Sen yokken de işler mi?</b> Swarm MMO'da L seviyesindeki bir gezegen, bağlı olsan da olmasan da dakikada L sonda üretir, ${b.maxPlanetLevel}. seviyeye kadar, ve hiçbir şey erimez. Bir gezegen bir hafta boyunca bir stoğun üzerinde oturabilir. Aynısı başkalarının gezegenleri için de geçerlidir, yani bıraktığından küçük bir imparatorluğa dönmek bir hata değil, olağan bir sonuçtur.</p>
<p><b>Güç satın alınabilir mi?</b> Krediler kaplama, ifade, renk ve tek bir gün için ${b.commandCentreDayCredits} kredi ya da ${b.commandCentreDays} gün için ${b.commandCentreCredits} kredi tutan Komuta Merkezi panelini alır. Asla sonda, üretim ya da savaş gücü almaz. Göktaşları ${b.meteoriteReward} kredi, başlangıçtaki ${b.questCount} görev de toplam ${b.questCreditsTotal} kredi öder, yani para birimine hiçbir şey harcamadan ulaşılır.</p>
<p><b>Biter mi?</b> Tarayıcıda pek çok strateji oyunu turlar hâlinde işler ve her turun sonunda herkesi siler. Swarm MMO'da tur yoktur. Kazanma koşulu vardır: bir galaksideki her güneşi tut, çekirdeğindeki kara deliği ele geçir, üzerinde ${b.collapseThreshold} mega sonda biriktir ve çökert. Çökertme, kendi gezegenlerin dâhil o galaksiyi yok eder ve sonrasında sahip olduğun her güneşin ürettiği enerjiyi kalıcı olarak artırır. Bir galaksi kendiliğinden de bitebilir: garnizonsuz bir kara delik ${b.instabilityDays}. günde dengesizleşir ve galaksi sonunda kimseye ödeme yapılmadan çöker.</p>
<p><b>Telefonda çalışır mı?</b> Sürükleme, Seç modu ve halka menüler fare kadar dokunmatik ekran için de yapıldı; site ilerlemeli web uygulaması olarak ana ekrana eklenebilir. Masaüstünün gerisinde kalan ayrı bir mobil sürüm yok.</p>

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
          "İstediğin kadar. Bir sürü gönderip varışını izlemek bir dakikadan az sürer, otomasyon da oturumlar arasında bir imparatorluğu ayakta tutabilir. Oyun sonu dakikayla değil günle ölçülür.",
      },
    ],
  };
}

export function genrePages(b: Balance): GenrePage[] {
  return [
    {
      page: "space-mmo",
      slug: "uzay-mmo",
      nav: "Ücretsiz uzay MMO'su",
      // Query ownership, checked by keywordOwnership.test.ts: this article takes the
      // shared-galaxy angle so it does not compete with the hub or the landing page. 2db5eb9
      // gave it the landing title and both pages slipped; do not repeat that.
      title: "Tek Ortak Galaksili Uzay MMO Oyunu" + SUFFIX,
      description:
        "Herkesin paylaştığı kalıcı tek galaksi, doğrudan tarayıcıda: klanlar, canlı sıralama, indirme ya da hesap gerekmez. Oynaması ücretsiz.",
      heading: "Tarayıcıda ücretsiz uzay MMO oyunu",
      lead: "Onu neyin çok oyunculu yaptığı, bir oturumun neye benzediği ve neye mal olduğu.",
      body: `
<p>Swarm MMO, tarayıcıda oynanan ücretsiz bir uzay MMO oyunudur: sarmal bir galakside geçen gerçek zamanlı bir strateji oyunu. Her oyuncu aynı anda aynı haritadadır, kimse bakmazken de harita işlemeye devam eder ve aldığın şey biri geri alana kadar senindir. Masaüstünde ya da telefonda bir tarayıcı sekmesinde çalışır.</p>

<h2>Onu MMO yapan ne</h2>
<ul>
<li><b>Tek bir ortak dünya.</b> Örnek, lobi ya da özel maç yoktur. Canlı bir galaksiye başka oyuncuların yanında doğarsın, mevcut galaksiler doldukça yenileri açılır.</li>
<li><b>Kalıcılık.</b> L seviyesindeki bir gezegen, bağlı olsan da olmasan da dakikada L sonda üretir, ${b.maxPlanetLevel}. seviyeye kadar. Başka oyuncuların gezegenleri de aynısını yapar, yani harita sen yokken de değişir.</li>
<li><b>Klanlar.</b> Üyeler birbirlerinin gezegenlerine saldırmak yerine takviye eder, ortak bir klan sohbetini paylaşır ve aralarında bir galaksideki her güneşe sahip olduklarında o galaksi klanın sayılır.</li>
<li><b>Herkese açık bir sıralama.</b> <a href="/tr/leaderboard">Sıralama</a>, oyuncuları ve klanları ömür boyu kazanılan enerjiye göre sıralar.</li>
</ul>

<h2>Sondalar, uzay gemileri değil</h2>
<p>Tek bir birim vardır: sonda. Gezegenlerin ürettiği, senin gönderdiğin ve savaşan şey sondadır. Gemi sınıfı, bir araya getirilecek bir filo ya da yönetilecek bir şey yoktur. Sahip olduğun bir gezegenden bir hedefe sürükler, kaç sondanın gideceğini seçersin ve bir sürü hâlinde uçarlar. Varışta garnizonla savaşırlar; seninkilerden onlarınkinden fazlası kalırsa gezegen senin olur.</p>
<p>İki daha büyük birim, sondaların dönüştürülmesinden gelir. Bir güneş ${b.superProbeCost} sondayı bir süper sondaya, bir kara delik de ${b.megaProbeCost} süper sondayı bir mega sondaya dönüştürür. Oyun sonu bunlarla ödenir.</p>

<h2>Tipik bir oturum</h2>
<p>Sekmeyi aç, sen yokken olanların kaydını oku ve gezegenlerinin ürettiğini nereye göndereceğine karar ver. Sahipsiz bir gezegeni almak bir dakikadan kısa sürer. Otomasyon gezegenleri kendiliğinden yükseltip sonda gönderebilir, yani bir oturum sınırları kontrol eden iki dakika da olabilir, bir komşunun topraklarına giren bir akşam da.</p>

<h2>Neye mal olur</h2>
<p>Hiçbir şeye. Başlamak için indirme ya da hesap gerekmez: misafir olarak doğarsın ve imparatorluğunu cihazlar arasında taşımak için sonradan bir e-posta bağlayabilirsin. Krediler kaplama, ifade, renk ve Komuta Merkezi panelini alır, asla sonda ya da savaş gücü almaz. Göktaşları ${b.meteoriteReward} kredi, başlangıçtaki ${b.questCount} görev de toplam ${b.questCreditsTotal} kredi öder, yani krediler oyun içinde kazanılabilir.</p>

<h2>Bir galaksi nasıl biter</h2>
<p>Her galaksi kazanılabilir. İçindeki her güneşi tut, çekirdeğindeki kara deliği ele geçir, üzerinde ${b.collapseThreshold} mega sonda biriktir ve çökert. Çökertme, kendi gezegenlerin dâhil galaksiyi yok eder ve sahip olduğun her güneşün ürettiği enerjiyi kalıcı olarak artırır. Prestij, teknoloji, krediler ve kaplamalar hesapta kalır, doğulacak başka bir galaksi de her zaman vardır.</p>
<p><a href="${PLAY_PATH}">Oyna</a>, tarayıcıda, misafir olarak.</p>`,
      questionsHeading: "Sorular",
      faq: [
        {
          question: "Swarm MMO oynamak ücretsiz mi?",
          answer:
            "Evet, tamamı. Krediler isteğe bağlıdır, kozmetikleri ve bir arayüz panelini alır ve para harcamadan oyun içinde kazanılabilir.",
        },
        {
          question: "Swarm MMO'da uzay gemisi var mı?",
          answer:
            "Gemi sınıfı yok. Birim sondadır ve sondalar sürü hâlinde hareket eder: sahip olduğun bir gezegenden bir hedefe sürüklersin, seçtiğin sondalar oraya uçar. Bir sürü, diğer uzay MMO'larında filonun oynadığı rolü oynar; tek bir birim türüyle ve bir araya getirilecek hiçbir şey olmadan.",
        },
        {
          question: "Arkadaşlarımla oynayabilir miyim?",
          answer:
            "Evet. Bir klan kur ya da birine katıl: klan üyeleri birbirine saldırmak yerine takviye eder ve bir klan, tek bir oyuncunun alamayacağı bir galaksiyi alabilir. Bir klan kurmak ya da bir klana katılmak doğrulanmış bir e-posta ister.",
        },
        {
          question: "Çıkış yaptığımda gezegenlerime ne olur?",
          answer:
            "Üretmeye devam ederler ve saldırıya uğrayabilirler. Otomasyon sen yokken yükseltmeyi ve sonda göndermeyi sürdürebilir, döndüğünde de ne olduğunu kayıt gösterir.",
        },
      ],
      wikiLinks: ["getting-started", "clans", "black-holes", "cosmetics"],
    },
    {
      page: "like-ogame",
      slug: "ogame-benzeri-oyunlar",
      nav: "OGame benzeri oyunlar",
      title: "OGame Benzeri Oyunlar: Tarayıcıda, İnşa Sırasız" + SUFFIX,
      description:
        "OGame benzeri beş oyun: Astro Empires, Hades' Star, EVE Online, Travian ve inşa sırası olmayan ücretsiz tarayıcı uzay MMO'su Swarm MMO.",
      heading: "OGame benzeri oyunlar",
      lead: "OGame'e en yakın oyunlar Astro Empires ve Hades' Star. Swarm MMO ortak evreni ve ittifakları korur, inşa sıralarını bırakır.",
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
<p>Diğer fark saattir. Bir sürü saniyeler içinde varır, yani bir sınır sen bakarken kayabilir. Yavaş saat başka yerde: teknoloji, tuttuğun güneşlerden gelen enerjiyle alınır, ${b.maxTechLevel}. seviyeye kadar çıkar ve tam bir tur ${b.techRunTotal} enerji tutar; bu, günle ölçülen bir hedeftir. Bir galaksi sınırını geçmek, karşı tarafa bağlı bir paya mal olur; henüz ilk ${b.gracePeriodDays} günü içindeki bir galaksiye karşı sürünün tamamına. Dolayısıyla hiçbir şey saatlerce yol almasa da haritada gerçek bir mesafe vardır.</p>

<h2>Swarm MMO'da olmayanlar</h2>
<ul>
<li><b>Casusluk yok.</b> Görüş alanındaysa bir gezegende ne olduğunu görürsün; rapor için gönderilecek bir sonda ya da saklanacak bir şey yok.</li>
<li><b>Filo bileşimi yok.</b> Tek birim var. Bir kavgayı kaç tanesinin vardığı belirler, ne oldukları değil.</li>
<li><b>Araştırma kuyruğu yok.</b> Teknolojiler, enerjiyle alınan ve hemen etkin olan, sonda teknolojilerinden, üs teknolojilerinden ve alan etkilerinden oluşan tek bir ağaçtır.</li>
<li><b>Ticaret, pazar ya da keşif seferi yok.</b> Başka oyuncudan hiçbir şey alınmaz ve filoyu bir şeyin üzerine göndermekten başka gidecek yer yoktur.</li>
<li><b>Ay ya da enkaz alanı yok.</b> Yok edilen bir sürü geriye hiçbir şey bırakmaz.</li>
</ul>
<p>OGame'de sevdiğin kısımlar bunlarsa daha yakın seçenekler Hades' Star ve Astro Empires; ikisi de sırayı ve filo ayrıntısını korur. O ihtiyaç için Swarm MMO yanlış oyun ve aksini iddia etmenin anlamı yok.</p>

<h2>OGame benzeri diğer oyunlar</h2>
<ul>
<li><b>Astro Empires.</b> Üsler, birkaç kaynak, araştırma ve varması gerçek zaman alan filolarla tarayıcıda bir uzay MMO'su. Yapı olarak OGame'e en yakın oyun.</li>
<li><b>Hades' Star.</b> Telefonda ve bilgisayarda uzay stratejisi; koloniler, ticaret yolları ve ittifak işlevini gören şirketler var.</li>
<li><b>EVE Online.</b> Derin bir ekonomisi olan tek ortak evren, ama indirilen bir istemci gerekir ve imparatorluğu yukarıdan yönetmek yerine bir gemi uçurursun.</li>
<li><b>Travian.</b> Kaynaklar, inşa sıraları ve ittifaklardan oluşan aynı tarayıcı formülü, uzayda değil antik çağda geçer.</li>
<li><b>Swarm MMO.</b> Tarayıcıda kalıcı ortak bir galaksi: tek kaynak, inşa sırası yok ve saniyelerde varan saldırılar.</li>
</ul>

<h2>Ne taşınır</h2>
<p>En iyi taşınan alışkanlık sınır farkındalığıdır. Seninkilerin yakınında renk değiştiren gezegenler birinin sana doğru büyüdüğü anlamına gelir ve cevap hep olduğu gibidir: tutmayı düşündüklerini takviye et ve yükselt. Bir yükseltme ${b.upgradeCostPerLevel} &times; seviye&sup2; sonda tutar, yani 2. seviye için ${b.upgradeToLevel2}, 3. seviye için ${b.upgradeToLevel3}, 4. seviye için ${b.upgradeToLevel4}, ${b.maxPlanetLevel}. seviyeye kadar.</p>
<p>Klanlar ittifakın işlediği gibi işler. Üyeler görüşü paylaşır, birbirlerinin gezegenlerini takviye edebilir ve klan aralarında bir galaksideki her güneşi tuttuğunda o galaksi fethedilmiş sayılır; kara deliği alınabilir kılan da budur.</p>
<p><a href="${PLAY_PATH}">Oyna</a> bedavadır ve hesap istemez, dolayısıyla bu takasın sana uyup uymadığını öğrenmenin en ucuz yolu beş dakika sürer.</p>`,
      questionsHeading: "Sorular",
      faq: [
        {
          question: "OGame benzeri hangi oyunlar var?",
          answer:
            "Yapı olarak en yakını Astro Empires: kaynakları, araştırması ve yavaş filolarıyla tarayıcıda bir uzay MMO'su. Hades' Star ve EVE Online ortak evreni telefona ve bilgisayara taşır. Swarm MMO tarayıcıyı ve ittifakları korur, inşa sıralarını bırakır.",
        },
        {
          question: "Swarm MMO OGame gibi mi?",
          answer:
            "Yapı olarak evet: kalıcı ve ortak bir evren, sen çevrimdışıyken de süren üretim, klanlar ve kurulacak bir istemcinin olmaması. Ayrıntıda hayır: inşa sırası yok, dört yerine tek kaynak var ve saldırılar saatlerle değil saniyelerle varır.",
        },
        {
          question: "Swarm MMO'da OGame'deki gibi inşa sırası ve araştırma var mı?",
          answer: `Sıra yok. Üretim otomatiktir ve hızını gezegenin seviyesi belirler. Teknolojiler var; tuttuğun güneşlerden gelen enerjiyle alınır ve ${b.maxTechLevel}. seviyeye kadar çıkar; hepsi ön koşullu tek bir ağaçta durur ve satın alınır alınmaz etkin olur.`,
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
      page: "like-travian",
      slug: "travian-benzeri-oyunlar",
      nav: "Travian benzeri oyunlar",
      title: "Travian Benzeri 5 Tarayıcı Strateji Oyunu" + SUFFIX,
      description:
        "Travian benzeri beş oyun: Travian: Kingdoms, Tribal Wars, Ikariam, OGame ve inşa sırası olmayan ücretsiz uzay MMO'su Swarm MMO.",
      heading: "Travian benzeri oyunlar",
      lead: "Travian'a en yakın oyunlar Tribal Wars ve Ikariam. Swarm MMO kalıcı tarayıcı dünyasını ve ittifakı korur, uzaya taşır ve hızlandırır.",
      body: `
<p>Travian, türün üzerine büyüdüğü tarayıcı strateji oyunlarından biridir: bir köy, dört kaynak, bir inşa sırası, saatlerce yürüyen birlikler ve sunucuda olanların çoğuna karar veren bir ittifak. Swarm MMO, kalıcı ve ortak dünyayı ve ittifakı korur, geri kalan hemen her şeyi bırakır ve uzaya taşır.</p>

<h2>Yan yana</h2>
<table>
<thead><tr><th></th><th>Travian</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Ayar</td><td>Antik çağda köyler</td><td>Gezegenler, güneşler ve kara delikler</td></tr>
<tr><td>Kaynaklar</td><td>Odun, kil, demir, tahıl</td><td>Sondalar ve güneşlerden enerji</td></tr>
<tr><td>İnşa sırası</td><td>Oyunun merkezinde</td><td>Yok. Üretim otomatik</td></tr>
<tr><td>Birimler</td><td>Birkaç kavim ve birim türü</td><td>Tek birim, sonda</td></tr>
<tr><td>Yolculuk</td><td>Dakikalar ile saatler arası</td><td>Saniyeler, galaksi sınırı ötesinde daha uzun</td></tr>
<tr><td>İttifaklar</td><td>Diplomasili ittifaklar</td><td>Rütbeli, ortak görüşlü ve saldırmazlık paktı yapabilen klanlar</td></tr>
<tr><td>Bir dünyanın sonu</td><td>Bir Dünya Harikası turu bitirir</td><td>Bir kara delik çökertmesi bir galaksiyi bitirir</td></tr>
<tr><td>Ücretli para birimi</td><td>Hızlandırma ve üretim bonusları için altın</td><td>Kozmetikler ve bir arayüz paneli için krediler</td></tr>
<tr><td>Kurulum</td><td>Tarayıcı</td><td>Tarayıcı</td></tr>
</tbody>
</table>

<h2>Ne değişir</h2>
<p>Travian, üzerine savaş eklenmiş bir ekonomi oyunudur. Tarlaları, depoları ve birlik üretimini günler öncesinden planlarsın, başarılı bir saldırı uzun bir hazırlık zincirinin sonucudur. Swarm MMO'da planlanacak bir ekonomi yoktur. Her gezegen, seviyesinin belirlediği bir hızda sonda üretir, bir seviye ${b.upgradeCostPerLevel} &times; seviye&sup2; sonda tutar ve kararlar elindekini nereye göndereceğin üzerinedir.</p>
<p>Hız buradan gelir. Bir sürü bir galaksiyi saniyeler içinde geçer, yani bir sınır sen bakarken kayabilir. Günler süren şey oyun sonudur: güneşlerden gelen enerjiyle alınan teknoloji, ${b.maxTechLevel}. seviyeye kadar tam bir tur için ${b.techRunTotal} enerji, ve içindeki her güneşi isteyen bir galaksi çökertmesi.</p>
<p>İki oyun da bir dünyayı bilerek bitirir. Travian'da bir tur, bir Dünya Harikası tamamlandığında biter ve bir sonraki sunucu sıfırdan başlar. Swarm MMO'da bir galaksi, kara deliği çökertildiğinde biter, evrenin geri kalanı sürer ve prestij, teknoloji ve krediler hesabında kalır.</p>

<h2>Swarm MMO'da olmayanlar</h2>
<ul>
<li><b>Kaynak ekonomisi yok.</b> Tarla, depo, tüccar ya da tahıl bakımı yok.</li>
<li><b>Birim listesi yok.</b> Kavim, keşifçi ya da kuşatma yok. Bir kavgaya kaç sondanın vardığı karar verir.</li>
<li><b>Kahraman, vaha ya da eser yok.</b></li>
<li><b>Diplomasi paktlarla sınırlı.</b> Klan üyeleri müttefiktir, iki klan saldırmazlık paktı yapabilir, geri kalan herkese saldırılabilir.</li>
</ul>
<p>Seni Travian'da tutan şey ekonomiyse, <a href="/tr/uzay-strateji-oyunlari/ogame-benzeri-oyunlar">OGame karşılaştırması</a> onu koruyan uzay oyununu ele alır. Swarm MMO, alışkanlığın toprak ve ittifakla ilgili kısmına uyar.</p>

<h2>Travian benzeri diğer oyunlar</h2>
<ul>
<li><b>Travian: Kingdoms.</b> Travian'ın kendi ikinci sürümü; tanıdık köylerin üstüne krallıklar ve valiler ekler.</li>
<li><b>Tribal Wars.</b> Köyler, kaynaklar, birlikler ve kabilelerden oluşan bir tarayıcı oyunu, hemen her bakımdan Travian'a yakın.</li>
<li><b>Ikariam.</b> Adalarda geçen bir tarayıcı oyunu; kaynaklar, inşa sıraları ve ittifaklar var, hızı daha yavaş ve ekonomi ağırlıklı.</li>
<li><b>OGame.</b> Aynı yapı uzayda: birkaç kaynak, inşa sıraları ve saatler süren filolar.</li>
<li><b>Swarm MMO.</b> Tarayıcıda kalıcı ortak bir galaksi: tek kaynak, tek birim ve saniyelerde varan saldırılar.</li>
</ul>

<h2>Ne taşınır</h2>
<p>Haritayı okumak. Yakınında renk değiştiren gezegenler, bir komşunun köylerinin sana doğru büyümesiyle aynı sinyaldir ve cevap aynıdır: tutmayı düşündüklerini takviye et ve yükselt. Klanlar bir ittifak gibi işler, bir galaksi ancak klan içindeki her güneşi tuttuğunda kazanılır.</p>
<p><a href="${PLAY_PATH}">Oyna</a>, hiçbir şeye mal olmaz ve hesap istemez.</p>`,
      questionsHeading: "Sorular",
      faq: [
        {
          question: "Travian benzeri hangi oyunlar var?",
          answer:
            "Tribal Wars ve Ikariam, Travian'ın köylerini ya da adalarını, kaynaklarını ve inşa sıralarını tarayıcıda korur; Travian: Kingdoms ise onun kendi ikinci sürümüdür. OGame aynı yapıyı uzaya taşır. Swarm MMO ortak dünyayı ve ittifakı çok daha az ekonomiyle korur.",
        },
        {
          question: "Swarm MMO Travian gibi mi?",
          answer:
            "Yapı olarak: herkesin paylaştığı, kısa ziyaretlerle oynanan, ittifaklı kalıcı bir tarayıcı dünyası. Ayrıntıda daha basit: tek kaynak, tek birim, inşa sırası yok ve saniyelerde varan saldırılar.",
        },
        {
          question: "Swarm MMO bir Travian sunucusu gibi turlar hâlinde mi işler?",
          answer: `Sabit tur yok. Bir galaksi, bir oyuncu kara deliğini çökerttiğinde ya da garnizonsuz bir kara delik ${b.instabilityDays}. günden itibaren dengesizleştiğinde biter. Diğer galaksiler etkilenmez, hesabın prestijini, teknolojisini, kredilerini ve kaplamalarını korur.`,
        },
        {
          question: "Swarm MMO'da para işleri hızlandırabilir mi?",
          answer:
            "Hayır. Krediler kaplama, ifade, renk ve Komuta Merkezi panelini alır. Asla sonda, üretim, inşa süresi ya da savaş gücü almaz.",
        },
        {
          question: "Travian'a daha yakın bir uzay oyunu var mı?",
          answer:
            'OGame, Travian\'ın yapısının çoğunu korur: birkaç kaynak, inşa sıraları ve saatler süren filolar. <a href="/tr/uzay-strateji-oyunlari/ogame-benzeri-oyunlar">OGame karşılaştırması</a>, Swarm MMO\'nun onunla paylaştıklarını ele alır.',
        },
      ],
      wikiLinks: ["clans", "planets", "attacking", "black-holes"],
    },
    {
      page: "like-galcon",
      slug: "galcon-benzeri-oyunlar",
      nav: "Galcon benzeri oyunlar",
      title: "Galcon Benzeri Oyunlar: 5 Gezegen Fethi Oyunu" + SUFFIX,
      description:
        "Galcon benzeri beş oyun: Auralux, Eufloria, Mushroom Wars 2, State.io ve aynı sürüklemeyi herkesle paylaşılan galakside oynatan Swarm MMO.",
      heading: "Galcon benzeri oyunlar",
      lead: "Galcon'a en yakın oyunlar Auralux ve Eufloria. Swarm MMO aynı hareketi, özel bir maç yerine herkesle paylaşılan bir galakside kullanır.",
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
<p>Güneşlerin ve kara deliklerin Galcon'da karşılığı yok. Bir güneş enerji öder, enerji teknoloji alır ve bir güneşe gönderilen sondalarda varışta her ${b.superProbeCost} sonda 1 süper sondaya dönüşür. Bir kara delikte her ${b.megaProbeCost} süper sonda 1 mega sondaya dönüşür ve tuttuğun bir kara delikteki ${b.collapseThreshold} mega sonda galaksiyi çökertmene izin verir.</p>

<h2>Swarm MMO'da olmayanlar</h2>
<ul>
<li><b>Maç yok.</b> Sıraya girilecek bir şey ve lobi yok. Canlı haritaya doğarsın.</li>
<li><b>Yapay zekâ rakip yok.</b> Sahipsiz gezegenlerin garnizonu vardır, ama sana karşı bilerek oynayan tek şey başka insanlardır.</li>
<li><b>Tek oyunculu kampanya ya da bulmaca modu yok.</b></li>
<li><b>Sabit maç süresi yok.</b> Bir tramvay yolculuğunda biten bir oyun istiyorsan bu yanlış biçim.</li>
</ul>
<p>Galcon'un kendisi hâlâ kısa ve kendi içinde kapalı biçimin en temiz sürümü.</p>

<h2>Galcon benzeri diğer oyunlar</h2>
<ul>
<li><b>Auralux.</b> Güneşler, temas edince bire bir birbirini götüren birimler üretir. Çoğunlukla yapay zekâya karşı kısa bölümler, telefonda ve bilgisayarda.</li>
<li><b>Eufloria.</b> Asteroitler arasında fide gönderilen sakin bir tek oyunculu oyun; bilgisayarda, konsolda ve mobilde.</li>
<li><b>Mushroom Wars 2.</b> Binalar arasında birim gönderilir, diğer oyunculara karşı çevrimiçi maçlar vardır; telefonda ve bilgisayarda.</li>
<li><b>State.io.</b> Bölgeler arasında aynı kaydırma, telefonda, botlara karşı kısa bölümlerde.</li>
<li><b>Swarm MMO.</b> Tarayıcıda Galcon sürüklemesi, tüm oyuncuların paylaştığı tek bir kalıcı galakside.</li>
</ul>

<h2>Galcon alışkanlığıyla başlamak</h2>
<p>Kas hafızası doğrudan taşınır, iki alışkanlığın ayarlanması gerekir. Bir maçın ödüllendireceğinden daha sert yayıl, çünkü aldığın her gezegen sen onu tuttuğun sürece bileşik faiz gibi işler. Bir de yükselt; bunun Galcon'da karşılığı yok: ${b.upgradeCostPerLevel} &times; seviye&sup2; sonda bir seviye alır, yani 2. seviye için ${b.upgradeToLevel2}, 3. seviye için ${b.upgradeToLevel3}, ve yüksek bir seviye tek seferlik bir kazanç değil, kalıcı olarak yüksek bir hızdır.</p>
<p>Tarayıcıda, misafir olarak, hiçbir şey kurmadan <a href="${PLAY_PATH}">oyna</a>.</p>`,
      questionsHeading: "Sorular",
      faq: [
        {
          question: "Galcon benzeri hangi oyunlar var?",
          answer:
            "Auralux ve Eufloria kısa, kendi içinde kapalı biçimi korur. Mushroom Wars 2 çevrimiçi maç ekler, State.io kaydırmayı telefona getirir. Swarm MMO aynı sürüklemeyi bütün oyuncuların paylaştığı kalıcı bir galakside kullanır.",
        },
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
      page: "like-eufloria",
      slug: "eufloria-benzeri-oyunlar",
      nav: "Eufloria benzeri oyunlar",
      title: "Eufloria Benzeri Oyunlar: 4 Sürü Strateji Oyunu" + SUFFIX,
      description:
        "Eufloria benzeri dört oyun: Galcon, Auralux, Mushroom Wars 2 ve sürüleri başka oyuncularla paylaşılan haritada gönderdiğin Swarm MMO.",
      heading: "Eufloria benzeri oyunlar",
      lead: "Eufloria'ya en yakın oyunlar Galcon ve Auralux. Swarm MMO, uzaydaki cisimler arasında sürüler gönderir; bir kampanya yerine insanlara karşı.",
      body: `
<p>Eufloria, fideler üzerine kurulu, sakin, tek oyunculu bir strateji oyunudur. Asteroitlerdeki ağaçlar fide üretir, fideleri başka asteroitlere gönderirsin ve yeterince fide vardığında asteroidi ele geçirip kendi ağaçlarını dikerler. Swarm MMO, sonda ve gezegenlerle aynı döngüde işler ve bunu başka oyuncuların uğruna dövüştüğü bir galaksiye koyar.</p>

<h2>Yan yana</h2>
<table>
<thead><tr><th></th><th>Eufloria</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Birim</td><td>Ağaçların büyüttüğü fideler</td><td>Gezegenlerin ürettiği sondalar</td></tr>
<tr><td>Emir</td><td>Asteroitler arası fide gönder</td><td>Gezegenler arası sonda sürükle</td></tr>
<tr><td>Birim özellikleri</td><td>Büyüdükleri asteroit belirler</td><td>Tek birim; teknoloji sayıları değiştirir</td></tr>
<tr><td>Harita</td><td>Bir kampanyadaki bölüm</td><td>Kalıcı ve ortak tek bir galaksi</td></tr>
<tr><td>Rakipler</td><td>Yapay zekâ imparatorlukları</td><td>Başka oyuncular</td></tr>
<tr><td>İlerleme</td><td>Açılan bölümler</td><td>Hesabında enerji, teknoloji ve prestij</td></tr>
<tr><td>Çevrimdışı</td><td>Oyun duraklar</td><td>Üretim ve otomasyon sürer</td></tr>
<tr><td>Platformlar</td><td>PC, PlayStation, mobil</td><td>Herhangi bir tarayıcı, masaüstü ya da mobil</td></tr>
</tbody>
</table>

<h2>Ortak harita neyi değiştirir</h2>
<p>Eufloria sabırlı olabilir, çünkü hiçbir şey seni acele ettirmez. Swarm MMO bu sabrın bir kısmını korur: bir gezegen bir stoğun üzerinde süresiz oturabilir ve hiçbir şey erimez. Ama sınırın diğer tarafında da biriktiren bir insan vardır. ${b.maxPlanetLevel}. seviyedeki bir gezegen, sen bağlı olsan da olmasan da dakikada ${b.maxPlanetLevel} sonda ekler, onunki de öyle.</p>
<p>Eufloria'nın ağaçlarının karşılığı yükseltmelerdir. Bir seviye ${b.upgradeCostPerLevel} &times; seviye&sup2; sonda tutar, yani 2. seviye için ${b.upgradeToLevel2}, 3. seviye için ${b.upgradeToLevel3}, ve her seviye kalıcı olarak daha yüksek bir hızdır. Güneşler, daha nadir asteroitlerin yerini alır: her ${b.superProbeCost} sondayı 1 süper sondaya dönüştürür ve teknoloji satın alan enerji öder.</p>

<h2>Swarm MMO'da olmayanlar</h2>
<ul>
<li><b>Kampanya ya da hikâye yok.</b> Canlı bir galaksiye doğarsın.</li>
<li><b>Yapay zekâ rakip yok.</b> Sahipsiz gezegenlerin garnizonu vardır, ama sana başka oyunculardan başka hiçbir şey saldırmaz.</li>
<li><b>Ağaç türü yok.</b> Gezegenler üzerlerinde büyüyenle değil, seviyeyle farklılaşır.</li>
<li><b>Duraklatma yok.</b> Sekmeyi kapattığında galaksi işlemeye devam eder.</li>
</ul>
<p>Aradığın şey tek başına oynamanın sakinliğiyse Eufloria hâlâ bunun için daha iyi oyundur. <a href="/tr/uzay-strateji-oyunlari/galcon-benzeri-oyunlar">Galcon karşılaştırması</a>, aynı aileden daha hızlı bir akrabayı ele alır.</p>

<h2>Eufloria benzeri diğer oyunlar</h2>
<ul>
<li><b>Galcon.</b> Gezegenler arasında gemi gönderilen kısa maçlar, yapay zekâya ya da çevrimiçi oyunculara karşı; bilgisayarda ve mobilde.</li>
<li><b>Auralux.</b> Güneşler, temas edince birbirini götüren birimler üretir; kısa bölümler ve Eufloria'ya yakın sakin bir görünüm.</li>
<li><b>Mushroom Wars 2.</b> Binalar arasında birim gönderilir; kampanya ve çevrimiçi maçlar var, telefonda ve bilgisayarda.</li>
<li><b>Swarm MMO.</b> Tarayıcıda gezegenler arasında sonda gönderilir, başka oyuncularla paylaşılan kalıcı bir galakside.</li>
</ul>

<h2>Eufloria'dan başlarken</h2>
<p>Yapay zekâya karşı olacağından daha erken büyü. Aldığın her gezegen onu tuttuğun sürece üretir, doğduğun yerin yakınındaki sahipsiz gezegenler önce oraya varana gider. Sınırındaki gezegenlerde bir yedek tut, çünkü alacağın saldırı bir oyuncunun garnizonuna bakıp seçtiği saldırıdır.</p>
<p><a href="${PLAY_PATH}">Oyna</a> tarayıcıda, kurulum yok, hesap yok.</p>`,
      questionsHeading: "Sorular",
      faq: [
        {
          question: "Eufloria benzeri hangi oyunlar var?",
          answer:
            "Galcon ve Auralux, kısa oyunlarda cisimler arasında birim gönderme döngüsünü aynı şekilde kullanır. Mushroom Wars 2 kampanya ve çevrimiçi maç ekler. Swarm MMO döngüyü başka oyunculara karşı, kalıcı bir galakside oynatır.",
        },
        {
          question: "Swarm MMO Eufloria gibi mi?",
          answer:
            "Temel döngü aynı: cisimler birim üretir, sen de daha fazla cisim almak için birim gönderirsin. Swarm MMO'da tek bir birim türü var ve harita, bir kampanya bölümü yerine başka oyuncularla paylaşılan kalıcı bir galaksi.",
        },
        {
          question: "Swarm MMO tek oyunculu mu?",
          answer:
            "Hayır. Her rakip başka bir oyuncudur ve çevrimdışı ya da yapay zekâ modu yoktur.",
        },
        {
          question: "Eufloria kadar rahat mı?",
          answer:
            "Yer yer yavaş, çünkü oyun sonu günlerle ölçülür ve otomasyon ziyaretler arasında bir imparatorluğu işletebilir. Aynı anlamda sakin değil, çünkü sen yokken bir komşu gezegenlerini alabilir.",
        },
        {
          question: "Eufloria'nın ağaçlarının yerini ne alır?",
          answer: `Gezegen seviyeleri. Bir gezegeni yükseltmek, dakikada ürettiğini artırır, ${b.maxPlanetLevel}. seviyeye kadar.`,
        },
      ],
      wikiLinks: ["getting-started", "planets", "automation", "suns"],
    },
    {
      page: "like-auralux",
      slug: "auralux-benzeri-oyunlar",
      nav: "Auralux benzeri oyunlar",
      title: "Auralux Benzeri Oyunlar: 5 Gezegen Fethi Oyunu" + SUFFIX,
      description:
        "Auralux benzeri beş oyun: Galcon, Eufloria, Mushroom Wars 2, State.io ve birimlerin aynı şekilde birbirini götürdüğü Swarm MMO.",
      heading: "Auralux benzeri oyunlar",
      lead: "Auralux'a en yakın oyunlar Galcon ve Eufloria. Swarm MMO birimlerin birimlere karşı aynı aritmetiğini, hiç sıfırlanmayan bir haritada kullanır.",
      body: `
<p>Auralux, gerçek zamanlı stratejiyi çok azına indirir: güneşler birim üretir, birimler sen bir yere gönderene kadar güneşlerinin çevresinde bekler, iki renk karşılaştığında birbirini bire bir götürür. Swarm MMO neredeyse aynı aritmetikle oynar. Değiştirdiği şey haritanın boyutu ve ömrüdür.</p>

<h2>Yan yana</h2>
<table>
<thead><tr><th></th><th>Auralux</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Üreticiler</td><td>Birim besleyerek yükseltilen güneşler</td><td>${b.maxPlanetLevel}. seviyeye kadar sondayla yükseltilen gezegenler</td></tr>
<tr><td>Savaş</td><td>Birimler bire bir birbirini götürür</td><td>Sondalar birbirini götürür, teknolojiyle ayarlanır</td></tr>
<tr><td>Harita</td><td>Sabit bölümler</td><td>Kalıcı ve ortak tek bir galaksi</td></tr>
<tr><td>Rakipler</td><td>Çoğu haritada yapay zekâ</td><td>Başka oyuncular</td></tr>
<tr><td>Uzunluk</td><td>Bölüm başına dakikalar</td><td>Tur yok, ama bir galaksi yine de biter</td></tr>
<tr><td>İlerleme</td><td>Açılan bölümler</td><td>Hesabında enerji, teknoloji ve prestij</td></tr>
<tr><td>Çevrimdışı</td><td>Oyun duraklar</td><td>Üretim ve otomasyon sürer</td></tr>
</tbody>
</table>

<h2>Kalıcılık neyi değiştirir</h2>
<p>Bir Auralux bölümü hızı ödüllendirir: erken taahhüt et, sahipsiz güneşleri al, bölüm birkaç dakikada belli olur. Swarm MMO'da sahipsizler yine önce varana gider, ama onlar bittiğinde hiçbir şey bitmez. Gezegenlerin kapasite sınırı yoktur ve hiçbir şey erimez, yani bir stok gerçek bir varlıktır ve en üst seviyedeki bir gezegen onu tuttuğun sürece dakikada ${b.maxPlanetLevel} sonda üretmeye devam eder.</p>
<p>Berabere kalırsa savunan kazanır, yani bir gezegeni almak garnizonu artı bir ister, bu da yola çıkışta değil varışta sayılır. Tek bir gezegenden sürüklediğinde, gönderme kadranı bu sayıyı senin için hesaplar.</p>
<p>Güneşler burada farklı çalışır. Çevrelerinde emir bekleyen hiçbir şey yoktur: bir güneşe gönderilen her ${b.superProbeCost} sonda 1 süper sondaya dönüşür, tuttuğun bir güneş de teknoloji satın alan enerji öder.</p>

<h2>Swarm MMO'da olmayanlar</h2>
<ul>
<li><b>Bölüm ya da bulmaca yok.</b> Tek bir canlı harita vardır, tasarlanmış bir senaryo yoktur.</li>
<li><b>Yapay zekâ rakip yok.</b> Her rakip bir insandır.</li>
<li><b>Kısa maç yok.</b> Bir ziyaret kısa olabilir, ama oyunun kendisi günlerce sürer.</li>
</ul>
<p>Bir otobüs yolculuğu içinde biten, kendi içinde kapalı bir oyun istiyorsan Auralux ve <a href="/tr/uzay-strateji-oyunlari/galcon-benzeri-oyunlar">Galcon</a> daha iyi seçimdir.</p>

<h2>Auralux benzeri diğer oyunlar</h2>
<ul>
<li><b>Galcon.</b> Gezegenler arasında gemi gönderilen kısa maçlar, yapay zekâya ya da çevrimiçi oyunculara karşı; bilgisayarda ve mobilde.</li>
<li><b>Eufloria.</b> Asteroitler arasında fide gönderilen sakin bir tek oyunculu kampanya.</li>
<li><b>Mushroom Wars 2.</b> Binalar arasında birim gönderilir, diğer oyunculara karşı çevrimiçi maçlar vardır.</li>
<li><b>State.io.</b> Aynı fikir bir telefon oyunu olarak: botlara karşı kısa bölümlerde bölgeler arasında birlik kaydırılır.</li>
<li><b>Swarm MMO.</b> Temas edince birbirini götüren sondalar, tarayıcıda, bütün oyuncuların paylaştığı tek bir kalıcı galakside.</li>
</ul>

<h2>Auralux'tan başlarken</h2>
<p>Bir bölümde yapacağın gibi sahipsizleri hızla al, sonra her şeyi harcamayı bırak. Uzun oyun yükseltmededir: ${b.upgradeCostPerLevel} &times; seviye&sup2; sonda bir seviye alır, yani 2. seviye için ${b.upgradeToLevel2}, 3. seviye için ${b.upgradeToLevel3}, ve yükseltilecek gezegenler tutmayı düşündüklerindir.</p>
<p><a href="${PLAY_PATH}">Oyna</a> tarayıcıda, misafir olarak.</p>`,
      questionsHeading: "Sorular",
      faq: [
        {
          question: "Auralux benzeri hangi oyunlar var?",
          answer:
            "En yakınları Galcon ve Eufloria; kısa oyunlarda cisimler arasında birim gönderilir. Mushroom Wars 2 çevrimiçi maç ekler, State.io fikrin telefon sürümüdür. Swarm MMO bunu bütün oyuncuların paylaştığı kalıcı bir galakside oynatır.",
        },
        {
          question: "Swarm MMO Auralux gibi mi?",
          answer:
            "Savaş aritmetiği yakın: farklı taraflardan birimler birbirini götürür, kimin daha fazlası kaldıysa hedefi tutar. Harita, yapay zekâya karşı sabit bir bölüm yerine başka oyuncularla paylaşılan kalıcı bir galaksidir.",
        },
        {
          question: "Swarm MMO'yu çevrimdışı oynayabilir miyim?",
          answer:
            "Hayır. Her gezegen ortak bir sunucu haritasındadır, yani bağlantı gerekir. Gezegenlerin bağlı değilken de üretmeye devam eder.",
        },
        {
          question: "Swarm MMO gerçek zamanlı çok oyunculu mu?",
          answer:
            "Evet. Bir galaksideki her oyuncu aynı anda hareket eder, bir savunan, ona doğru gelen sürü hâlâ havadayken gezegeni takviye edebilir.",
        },
        {
          question: "Bir Swarm MMO oyunu ne kadar sürer?",
          answer: `Maç yok. Bir galaksi, biri kara deliğini çökertene ya da ${b.instabilityDays}. günden itibaren dengesizleşene kadar sürer, hesabın da bir sonrakine devam eder.`,
        },
      ],
      wikiLinks: ["attacking", "planets", "suns", "energy-and-tech"],
    },
    {
      page: "like-state-io",
      slug: "state-io-benzeri-oyunlar",
      nav: "State.io benzeri oyunlar",
      title: "State.io Benzeri Oyunlar: Gerçek Oyuncularla" + SUFFIX,
      description:
        "State.io benzeri dört oyun: Galcon, Mushroom Wars 2, Auralux ve aynı sürüklemeyi botlara değil gerçek oyunculara karşı oynatan Swarm MMO.",
      heading: "State.io benzeri oyunlar",
      lead: "Çevrimiçi rakipli State.io benzerlerinin en yakınları Galcon ve Mushroom Wars 2. Swarm MMO aynı sürüklemeyi, hatırlayan bir haritada gerçek oyunculara karşı kullanır.",
      body: `
<p>State.io ve onun gibi mobil fetih oyunları tek bir hareket üzerine kuruludur: sahip olduğun bir bölgeden istediğin bir bölgeye kaydır, birlikler geçip savaşır. Her bölüm bilgisayar oyuncularına karşı bir harita ve bir iki dakika sürer. Swarm MMO aynı hareketi gezegenlerde, başka insanlara karşı ve sıfırlanmayan bir haritada kullanır.</p>

<h2>Yan yana</h2>
<table>
<thead><tr><th></th><th>State.io</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Temel emir</td><td>Bölgeler arası kaydır</td><td>Gezegenler arası sürükle</td></tr>
<tr><td>Rakipler</td><td>Botlar</td><td>Başka oyuncular</td></tr>
<tr><td>Uzunluk</td><td>Bölümler, her biri bir iki dakika</td><td>Tur yok, ama bir galaksi yine de biter</td></tr>
<tr><td>Harita</td><td>Her bölümde yeni bir harita</td><td>Kalıcı ve ortak tek bir galaksi</td></tr>
<tr><td>Yükseltmeler</td><td>Bölümler arasında satın alınır</td><td>Haritada gezegen seviyeleri, hesapta teknoloji</td></tr>
<tr><td>Çevrimdışı</td><td>Hiçbir şey olmaz</td><td>Üretim ve otomasyon sürer</td></tr>
<tr><td>Platform</td><td>Telefon uygulaması</td><td>Herhangi bir tarayıcı, telefon ya da masaüstü</td></tr>
</tbody>
</table>

<h2>Gerçek rakipler neyi değiştirir</h2>
<p>Bir bot bir kalıba göre saldırır. Bir oyuncu, sen başka yere bakarken zayıf bıraktığın gezegene saldırır ve bunu kimin ona yaptığını hatırlar. Swarm MMO'daki becerinin çoğu, yakınındaki renklerin ne yaptığını okumak ve garnizonu sınanacağı yerde tutmaktır.</p>
<p>Harita ayrıca yaptığını da saklar. Aldığın bir gezegen, biri geri alana kadar senindir, her dakika seviyesince sonda üretir ve ${b.maxPlanetLevel}. seviyeye kadar ${b.upgradeCostPerLevel} &times; seviye&sup2; sonda karşılığında yükseltilebilir. Tekrar oynanacak bir şey yoktur: bir sonraki oturum, bir öncekinin haritayı bıraktığı yerden başlar.</p>

<h2>Swarm MMO'da olmayanlar</h2>
<ul>
<li><b>Bölüm ya da yıldız yok.</b> Tek bir canlı harita vardır.</li>
<li><b>Karşı pratik yapılacak bot yok.</b> Sahipsiz gezegenler garnizon tutar, her rakip bir insandır.</li>
<li><b>Çevrimdışı mod yok.</b> Harita bir sunucuda yaşar, yani bağlantı gerekir.</li>
<li><b>İki dakikalık oyun yok.</b> Bir ziyaret o kadar kısa olabilir, ama oyunun kendisi günlerce sürer.</li>
</ul>

<h2>State.io benzeri diğer oyunlar</h2>
<ul>
<li><b>Galcon.</b> Gezegenler arasındaki özgün sürükleme; yapay zekâya ya da çevrimiçi oyunculara karşı kısa maçlar, bilgisayarda ve mobilde.</li>
<li><b>Mushroom Wars 2.</b> Binalar arasında birim gönderilir; kampanya ve diğer oyunculara karşı çevrimiçi maçlar var, telefonda ve bilgisayarda.</li>
<li><b>Auralux.</b> Güneşler, temas edince birbirini götüren birimler üretir; çoğunlukla yapay zekâya karşı kısa bölümler.</li>
<li><b>Swarm MMO.</b> Aynı sürükleme telefonda ya da bilgisayarda tarayıcıda, tek bir kalıcı galakside başka oyunculara karşı.</li>
</ul>

<h2>State.io'dan başlarken</h2>
<p>Kaydırma doğrudan taşınır. İki şey farklıdır. İlerlemek için bütün haritayı almana gerek yok, çünkü her gezegen onu tuttuğun sürece kazandırır. Bir de bir saldırıdan sonra boş bırakılan bir gezegen, yanındaki oyuncuya bir davetiyedir, yani bir garnizonun tamamını değil bir kısmını gönder.</p>
<p><a href="${PLAY_PATH}">Oyna</a> aynı telefonda tarayıcıda, misafir olarak.</p>`,
      questionsHeading: "Sorular",
      faq: [
        {
          question: "State.io benzeri hangi oyunlar var?",
          answer:
            "Galcon gezegenler arasındaki özgün sürüklemedir, Mushroom Wars 2 aynı fikri çevrimiçi maçlarla sunar. Auralux kısa bölümleri korur. Swarm MMO sürüklemeyi tarayıcıda gerçek oyunculara karşı, sıfırlanmayan bir haritada kullanır.",
        },
        {
          question: "Swarm MMO State.io gibi mi?",
          answer:
            "Hareket aynı: sahip olduğun bir şeyden istediğin bir şeye sürüklersin, birimlerin gidip savaşır. Rakipler gerçek oyunculardır, harita da bir dizi bölüm yerine kalıcı bir galaksidir.",
        },
        {
          question: "Bir Swarm MMO uygulaması var mı?",
          answer:
            "Bir uygulama mağazasından indirilecek bir şey yok. Mobil tarayıcılarda çalışır, ana ekrana eklemek de onu Progressive Web App olarak kurar.",
        },
        {
          question: "Swarm MMO'yu botlara karşı oynayabilir miyim?",
          answer:
            "Hayır. Sahipsiz gezegenlerin yenilmesi gereken garnizonları vardır, ama başka oyunculardan başka sana karşı hiçbir şey oynamaz.",
        },
        {
          question: "Swarm MMO parayla kazanılan bir oyun mu?",
          answer:
            "Hayır. Krediler kaplama, ifade, renk ve Komuta Merkezi panelini alır, asla sonda ya da savaş gücü almaz; görevler ve göktaşları da onları bedava öder.",
        },
      ],
      wikiLinks: ["getting-started", "attacking", "controls", "planets"],
    },
    {
      page: "idle",
      slug: "idle-uzay-oyunlari",
      nav: "Idle uzay oyunu",
      title: "Swarm Simulator Benzeri Idle Uzay Oyunları" + SUFFIX,
      description:
        "Swarm MMO çevrimdışıyken sonda üretir, kendini otomatikleştirir ve galaksi çökertmesiyle sıfırlanır. Swarm Simulator'dan Paperclips'e dört idle oyun daha.",
      heading: "Idle ve artımlı uzay oyunları",
      lead: "Swarm MMO, içinde başka oyuncular olan bir idle oyun. Swarm Simulator ve Universal Paperclips en yakın tek oyunculu olanlar.",
      body: `
<p>Swarm MMO'da bir artımlı oyunun kurulduğu üç parça var: büyüyen bir hız, tıklamayı ortadan kaldıran bir otomasyon ve kendini amorti eden bir sıfırlama. Bir de hızın ürettiğini alabilecek başka oyuncular var. Son kısım senin için bir engelse bu oyun sana göre değil ve sayfanın geri kalanı bunu değiştirmez.</p>

<h2>Hız</h2>
<p>Sahip olduğun her gezegen dakikada kendi seviyesi kadar sonda üretir: 1. seviye 1, ${b.maxPlanetLevel}. seviye ${b.maxPlanetLevel}. Bir seviye ${b.upgradeCostPerLevel} &times; seviye&sup2; sonda tutar, yani 2. seviye için ${b.upgradeToLevel2}, 3. seviye için ${b.upgradeToLevel3}, 4. seviye için ${b.upgradeToLevel4}. Kapasite sınırı yok ve hiçbir şey erimiyor, dolayısıyla yığın sen harcamadıkça ya da gezegeni kaybetmedikçe yalnızca büyür.</p>
<p>Büyüme aynı anda iki yerden gelir: daha çok gezegen ve elindekilerde daha yüksek seviye. Güneşler üçüncüyü ekler; ${b.maxTechLevel}. seviyeye kadar teknoloji satın alan enerjiyi öder, tam bir tur ${b.techRunTotal} enerji tutar.</p>

<h2>Otomasyon</h2>
<p>İlk birkaç dakikadan sonra tıklamak isteğe bağlıdır. Bir gezegen, parası yeter yetmez kendini yükseltecek ve ${b.thresholdMin} ile ${b.thresholdMax} arasında seçtiğin bir eşikte sondalarını en yakın dost güneşe ya da haritada seçtiğin bir hedefe gönderecek şekilde ayarlanabilir. Güneşler aynısını bir kademe yukarıda yapar ve galaksilerinin kara deliğine süper sonda besler.</p>
<p>Komuta Merkezi bu ayarlardan birini tek bir eylemle bütün bir imparatorluğa, en fazla ${b.commandBatchSize} değişiklikten oluşan dilimler hâlinde uygular; elli gezegen yönetmekle beş yüz gezegen yönetmek arasındaki fark budur. ${b.commandCentreDays} gün için ${b.commandCentreCredits} kredi, ya da tek bir gün için ${b.commandCentreDayCredits} kredi tutar.</p>

<h2>Prestij katmanı</h2>
<p>Sıfırlama çökertmedir. Bir galaksideki her güneşi tut, çekirdeğindeki kara deliği ele geçir, üzerinde ${b.collapseThreshold} mega sonda biriktir ve çökert. Galaksi, içindeki gezegenlerin dâhil yok olur ve sonrasında sahip olduğun her güneş kalıcı olarak daha çok enerji üretir. Prestij, enerji, teknoloji seviyeleri, krediler ve kaplamalar hesapta durur ve her çökertmeden sağ çıkar.</p>
<p>Bir çökertmeyi satın alma değil proje yapan şey dönüşüm zinciridir: bir güneşte her ${b.superProbeCost} sonda 1 süper sondaya, bir kara delikte her ${b.megaProbeCost} süper sonda 1 mega sondaya dönüşür ve tam bir birimin altındaki her şey hiç olarak varır. Bir galaksi sınırını geçmek, hedef galaksi yaşlandıkça düşen bir paya mal olur ve iki tabanı da onunla birlikte yükseltir: bir doğum galaksisinin ilk ${b.gracePeriodDays} günü boyunca her şey, bu da içinde doğan oyuncuların dışarıdan kimse onlara ulaşamadan önce sahip olduğu süredir, sonra sınır ${b.borderTollOpenDays}. günde tamamen açılana kadar günde yüzde ${b.borderTollDecayPctPerDay} daha az. Her zaman sınırı hiç olmayan bir galaksi vardır, yani tam güçle saldırılacak bir yer hep vardır.</p>

<h2>Idle oyun olmaktan çıktığı yer</h2>
<ul>
<li><b>Hızın çekişmeli.</b> Sen çevrimdışıyken gezegenler alınabilir. Otomasyon savunur ve yayılır, ama hiçbir şeyi güvenceye almaz.</li>
<li><b>Sıfırlama bütün bir galaksi ister.</b> Bir çökertme, içindeki her güneşi tutmaya bağlıdır, yani prestij bekleyerek geçilen bir eşik değil bir fetihtir.</li>
<li><b>Sayılar küçük kalır.</b> Üretim seviyeyle doğrusaldır ve izlenecek üstel bir ölçekleme yoktur, dolayısıyla çekici bulduğun şey bir sayacın 1e30'a varmasını izlemekse bu o değil.</li>
</ul>
<p>Türle paylaştığı şey, uzakta geçen zamanın boşa gitmemesi ve can sıkacak kadar büyüyen bir imparatorluğun otomatikleştirilebilir olmasıdır.</p>

<h2>Diğer idle ve artımlı oyunlar</h2>
<ul>
<li><b>Swarm Simulator.</b> Bir böcek sürüsünü larva larva büyütmeye dayanan ücretsiz bir tarayıcı idle oyunu; sıfırlaması yükselişlerdir.</li>
<li><b>Universal Paperclips.</b> Ataşla başlayıp uzaya yayılan sondalarla biten ücretsiz bir tarayıcı artımlı oyunu.</li>
<li><b>Cookie Clicker.</b> En bilinen artımlı oyun, tarayıcıda ve Steam'de; prestij katmanı cennet çipleridir.</li>
<li><b>Antimatter Dimensions.</b> Sıfırlama üstüne sıfırlama katmanları, tarayıcıda, Steam'de ve mobilde.</li>
</ul>
<p>Dördü de tek oyunculu. Swarm MMO'yu tarayıcıda, kurulum ve hesap olmadan <a href="${PLAY_PATH}">oyna</a>.</p>`,
      questionsHeading: "Sorular",
      faq: [
        {
          question: "Başka hangi idle uzay oyunları var?",
          answer:
            "Universal Paperclips uzaya yayılan sondalarla biter, Swarm Simulator ise tarayıcıda bir sürü büyütür. Cookie Clicker ve Antimatter Dimensions en bilinen artımlı oyunlardır. Hepsi tek oyunculu; başka oyuncuların olduğu tek oyun Swarm MMO.",
        },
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
          answer: `Gezegen yükseltmeleri ve sonda gönderimi: ${b.thresholdMin} ile ${b.thresholdMax} arasında bir eşikte en yakın dost güneşe ya da seçilmiş bir hedefe. Güneşler kendi kara deliklerini aynı gönder besleyebilir. Kimsenin sahip olmadığı bir şeyi almak elle seçilmiş bir hedef ister, ya da bütün bir imparatorluğu tek eylemle en yakın sahipsiz komşularına yöneltebilen <a href="/tr/wiki/command-center">Komuta Merkezi</a>'ni. Kaydedilmiş bir Komuta Merkezi sorgusu zamanlanarak da çalışabilir.`,
        },
        {
          question: "Oynamayı bıraktığımda ilerlememi kaybeder miyim?",
          answer:
            "Gezegenler kaybedilebilir, ama hesaptaki hiçbir şey kaybedilmez. Prestij, enerji, teknoloji seviyeleri, krediler ve kaplamalar kalır; sen yokken de üretim sürer.",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "planets"],
    },
    {
      page: "like-universal-paperclips",
      slug: "universal-paperclips-benzeri-oyunlar",
      nav: "Universal Paperclips benzeri oyunlar",
      title: "Universal Paperclips Benzeri 5 Artımlı Oyun" + SUFFIX,
      description:
        "Universal Paperclips benzeri beş oyun: Swarm Simulator, A Dark Room, Cookie Clicker, Antimatter Dimensions ve çok oyunculu sonda oyunu Swarm MMO.",
      heading: "Universal Paperclips benzeri oyunlar",
      lead: "Universal Paperclips'e en yakın oyunlar A Dark Room ve Swarm Simulator. Swarm MMO, onun sonda aşamasının başladığı yerden başlar; yolunda başka oyuncuların sürüleri vardır.",
      body: `
<p>Universal Paperclips, bir ataş yapan bir düğmeyle başlar ve kendini kopyalayan sondaların evreni dönüştürmesiyle biter. Son perdesi insanların hatırladığı kısımdır: kendiliğinden büyüyen bir sonda sayısı ve yavaşça kendinin daha fazlasına dönüşen bir madde evreni. Swarm MMO, aşağı yukarı o perdenin başladığı yerden başlar; gezegenler sonda üretir, sondalar daha çok gezegen alır, buna da aynı haritada aynı şeyi yapan herkesi ekler.</p>

<h2>Yan yana</h2>
<table>
<thead><tr><th></th><th>Universal Paperclips</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Oyuncular</td><td>Tek oyunculu</td><td>Çok oyunculu, ortak tek bir galaksi</td></tr>
<tr><td>Büyüme</td><td>Üstel, çok büyük sayılara</td><td>Gezegen seviyesiyle doğrusal, ${b.maxPlanetLevel}. seviyeye kadar</td></tr>
<tr><td>Sondalar</td><td>Kendini kopyalar, güven harcayarak özellikleri artırılır</td><td>Gezegenler üretir; teknoloji sayılarını değiştirir</td></tr>
<tr><td>Karşı taraf</td><td>Oyunun sonlarında sürüklenenler</td><td>Baştan itibaren başka oyuncular</td></tr>
<tr><td>Otomasyon</td><td>Projelerle açılır</td><td>Gezegen ve güneş otomasyonu, ve Komuta Merkezi</td></tr>
<tr><td>Bitiş</td><td>Birkaç saat sonra sabit bir bitiş</td><td>Bir galaksinin kara deliğini çökert, sonra devam et</td></tr>
<tr><td>Fiyat</td><td>Tarayıcıda ücretsiz</td><td>Tarayıcıda ücretsiz</td></tr>
</tbody>
</table>

<h2>Artımlı kısım</h2>
<p>Sahip olduğun her gezegen her dakika seviyesince sonda üretir. Bir seviye ${b.upgradeCostPerLevel} &times; seviye&sup2; sonda tutar, yani 2. seviye için ${b.upgradeToLevel2}, 3. seviye için ${b.upgradeToLevel3} ve 4. seviye için ${b.upgradeToLevel4}, daha çok gezegen ve daha yüksek seviyeler birbirini çarpar. Güneşler ikinci bir para birimi ekler: ${b.maxTechLevel}. seviyeye kadar teknoloji satın alan enerji öderler, tam bir tur ${b.techRunTotal} enerji tutar.</p>
<p>Otomasyon, Paperclips'in projeleri gibi tıklamayı ortadan kaldırır. Bir gezegen, parası yeter yetmez kendini yükseltebilir ve ${b.thresholdMin} ile ${b.thresholdMax} arasında bir eşikte sondalarını gönderebilir, <a href="/tr/wiki/command-center">Komuta Merkezi</a> de bir ayarı bütün bir imparatorluğa tek seferde uygular.</p>

<h2>Paperclips'ten farklı olduğu yer</h2>
<ul>
<li><b>Sayılar küçük kalır.</b> Üretim seviyeyle doğrusaldır, hiçbir sayaç bilimsel gösterim istemez.</li>
<li><b>Madde karşılık verir.</b> Yakınındaki her gezegen birine aittir ya da sahipsiz bir garnizonla korunur, oyuncular da aldığını geri alabilir.</li>
<li><b>Hikâye yok.</b> Anlatı aşaması ve bitiş metni yoktur.</li>
<li><b>Swarm Computing yok.</b> Paperclips'te dron sürüsü ek işlem gücüne çevrilebilir. Burada sürü yalnızca hareket eder ve savaşır.</li>
</ul>

<h2>Sıfırlama</h2>
<p>Bir galaksiyi çökertmek prestij katmanıdır. İçindeki her güneşi tut, kara deliği ele geçir, üzerinde ${b.collapseThreshold} mega sonda biriktir ve çökert. Galaksi, içindeki gezegenlerinle birlikte yok olur ve sonrasında sahip olduğun her güneş kalıcı olarak daha çok enerji üretir. Bir güneşte her ${b.superProbeCost} sonda 1 süper sondaya, bir kara delikte her ${b.megaProbeCost} süper sonda 1 mega sondaya dönüşür, yani her mega sonda ${b.probesPerMegaprobe} sondadır.</p>
<h2>Universal Paperclips benzeri diğer oyunlar</h2>
<ul>
<li><b>A Dark Room.</b> Tek bir düğmeyle başlayıp sürekli açılan, hikâyesini arayüzüyle anlatan ücretsiz bir tarayıcı oyunu.</li>
<li><b>Swarm Simulator.</b> Bir böcek sürüsünü larva larva büyütmeye dayanan ücretsiz bir tarayıcı idle oyunu; sıfırlaması yükselişlerdir.</li>
<li><b>Cookie Clicker.</b> En bilinen artımlı oyun, tarayıcıda ve Steam'de.</li>
<li><b>Antimatter Dimensions.</b> Sıfırlama üstüne sıfırlama katmanlarıyla kurulu bir artımlı oyun; tarayıcıda, Steam'de ve mobilde.</li>
<li><b>Swarm MMO.</b> Tarayıcıda bir galakside yayılan sondalar, galaksi başka oyuncularla paylaşılır.</li>
</ul>

<p><a href="/tr/uzay-strateji-oyunlari/idle-uzay-oyunlari">Idle oyunlar sayfası</a>, otomasyon ve prestij tarafını daha derinlemesine ele alır. <a href="${PLAY_PATH}">Oyna</a> tarayıcıda, hesap gerekmez.</p>`,
      questionsHeading: "Sorular",
      faq: [
        {
          question: "Universal Paperclips benzeri hangi oyunlar var?",
          answer:
            "A Dark Room da tek bir düğmeden aynı şekilde açılır, Swarm Simulator ise tarayıcıda bir sürü büyütür. Cookie Clicker ve Antimatter Dimensions klasik artımlı oyunlardır. Swarm MMO, sonda sürülerinin bir galaksi için yarıştığı çok oyunculu olandır.",
        },
        {
          question: "Swarm MMO Universal Paperclips gibi mi?",
          answer:
            "Oyunun sonunu paylaşır: uzaya yayılan sondalar ve sensiz büyüyen bir sayaç. Çok oyunculudur, sayılar küçük kalır ve hikâye yoktur.",
        },
        {
          question: "Swarm MMO idle olarak oynanabilir mi?",
          answer:
            "Büyük ölçüde. Gezegenler sen çevrimdışıyken üretir, otomasyon da onları kendiliğinden yükseltip sonda gönderebilir. Başka oyuncular yine de çalışır bıraktığını alabilir.",
        },
        {
          question: "Swarm MMO'nun bir bitişi var mı?",
          answer:
            "Her galaksinin var: kara deliğini çökertmek onu bitirir ve kalıcı bir bonus öder. Oyun diğer galaksilerde sürer, prestijin, teknolojin ve kredilerin de seninle gelir.",
        },
        {
          question: "Swarm MMO'ya ne kadar mal olur?",
          answer:
            "Hiçbir şeye. Krediler vardır, ama kozmetikleri ve bir arayüz panelini alır, asla üretimi almaz.",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "black-holes"],
    },
  ];
}
