// Türkçe wiki. İçerik en/wiki.ts'teki İngilizce sürümün karşılığıdır; sayfa kimlikleri ve
// slug'lar İngilizcedeki gibi kalır, çünkü hreflang eşleşmesi bunlar üzerinden yapılır.
//
// Oyun açıkken sorusu olan bir oyuncu için yazılmıştır, kaynak kodu okuyan biri için değil.
// Bir sayfa ne yapıldığını, neye mal olduğunu ve ne olacağını söyler; ekranın nasıl
// çizildiğini ve sunucunun hangi uç durumu önce denetlediğini dışarıda bırakır.
//
// Gövdeler elle yazılmış, güvenilen HTML'dir (<b>/<table> bilerek kullanılır) ve sayfa
// bileşeni tarafından ham olarak basılır. Sayfadaki diğer her şey (menü etiketi, başlık,
// açıklama, üst başlık, giriş cümlesi) metin olarak basılıp kaçışlanır, yani o alanlarda
// "&amp;" değil düz "&" bulunur.
//
// Terimler oyun içi katalogla (src/i18n/tr.ts) aynıdır: meteorite "göktaşı", skin
// "kaplama", probe "sonda".
//
// Sayılar yalnızca `b` üzerinden gelir, böylece bir sabit değiştiğinde bütün diller aynı
// anda güncellenir. Elle yazılmış binlik ayraçlı sayıları numbers.test.ts yakalar.
//
// Bilerek JSX içermez: Playwright testleri bu modülü doğrudan içe aktarır.
import { PLAY_PATH } from "../../site.js";
import type { Balance } from "../numbers.js";
import type { WikiPage } from "../../types.js";

const SUFFIX = " — Swarm MMO Wiki";

export function wikiPages(b: Balance): WikiPage[] {
  return [
    {
      page: "getting-started",
      slug: "getting-started",
      nav: "Başlangıç",
      title: "Swarm MMO Nasıl Oynanır: İlk Adımlar" + SUFFIX,
      description:
        "Swarm MMO nasıl oynanır: sondaları sürükleyerek sahipsiz gezegenleri al, tutacaklarını yükselt ve kazanmak için bir galaksinin kara deliğini çökert.",
      heading: "Başlangıç",
      lead: "Yeni oyuncular için oyunun kısa bir özeti.",
      body: `
<p><a href="${PLAY_PATH}">Oyna</a>'ya bas, sahipsiz gezegenlerle çevrili bir ana gezegenle doğarsın. Sahip olduğun her gezegen zamanla sonda üretir ve daha fazla gezegeni sondalarla alırsın. Üretim sunucuda çalışır, yani devam eder; gezegenlerin, tarayıcın bağlı olsun ya da olmasın saldırıya açık kalır.</p>
<p>OGame, Galcon ya da başka bir uzay strateji oyunundan geliyorsan, <a href="/tr/uzay-strateji-oyunlari">karşılaştırma sayfaları</a> neyin taşındığını, neyin taşınmadığını anlatır.</p>
<h2>İlk hamlelerin</h2>
<ol>
<li><b>Sahipsizleri al.</b> Ana gezegeninden yakındaki sahipsiz bir gezegene sürükle ve sonda gönder. Aldığın her gezegen üretimine eklenir, o yüzden erken büyü. Dokunmatik ekranda gezegenine dokun, <b>Gönder</b>'i seç, sonra sahipsiz gezegene dokun.</li>
<li><b>Sınırlarını izle.</b> Diğer oyuncular senin yakınında doğar. Çevrende renk değiştiren gezegenler, birinin senin yönüne doğru büyüdüğü anlamına gelir. İçine doğduğun galaksi ilk ${b.gracePeriodDays} günü boyunca diğer galaksilerden gelen saldırılara kapalıdır, ama içinde seninle birlikte doğan oyuncular değildir.</li>
<li><b>Yükselt.</b> 10. seviyedeki bir gezegen, 1. seviyedekinin on katını üretir. Elinde tutmayı düşündüğün gezegenleri yükselt.</li>
</ol>
<h2>Görevler</h2>
<p>Beş tek seferlik görev aynı ilk hamleleri kapsar. Geçerli olan, sol üstte kaynaklarının yanındaki <b>sıradaki hedef</b> kutucuğunda yazar; Genişle ve Bir gezegeni yükselt görevlerinde kutucukta bir ilerleme göstergesi de görünür. Tam görev listesini açmak için kutucuğa dokun. Her görev bir kez <b>${b.questReward} kredi</b> öder; ödülü ve sıradaki görevi üstte beliren bir kart duyurur. Harita geçerli görevin hedefini işaretler, telefonda ise hedef ekran dışındayken ekran kenarındaki bir ok ona işaret eder; sonraki bir görevi bitirmek öncekileri de tamamlar. Görev listesindeki <b>Eğitimi atla</b> düğmesi kalan tüm görevleri bitmiş sayar ve Klan, Teknoloji, Komuta Merkezi ile Özelleştir'i hemen açar; atlanan görevler ne şimdi ne sonra kredi öder.</p>
<p>İlk görev sırasında gezegenin <b>Sen</b>, hedef ise <b>Hedef</b> etiketini taşır ve gezegeninin yanındaki bir kart ilk gönderimi adım adım anlatır. İlk görev bitince dört adımlı bir tur kaynak çubuğunu, sıradaki hedef kutucuğunu, Topraklar'ı ve Yardım'ı gösterir. Yardım turu yeniden oynatabilir.</p>
<ol>
<li><b>Bir gezegen ele geçir.</b> Ana gezegeninin yanında ikinci bir gezegene sahip ol.</li>
<li><b>Genişle.</b> ${b.questExpandPlanets} gezegene sahip ol.</li>
<li><b>Sonda topla.</b> Gezegenlerinden birinden başka bir gezegenine sonda gönder.</li>
<li><b>Bir gezegeni yükselt.</b> Herhangi bir gezegeni 2. seviyeye çıkar.</li>
<li><b>Bir güneş ele geçir.</b> Bir güneşe sonda gönder; varışta her ${b.superProbeCost} sonda 1 süper sondaya dönüşür, kalanı kaybolur. Güneşin üzerindeki sayıdan daha fazla süper sondaya ihtiyacın var (bkz. <a href="/tr/wiki/suns">Güneşler</a>).</li>
</ol>
<p>Görev kredileri misafir hesapta da çalışır. Kredi harcamak için doğrulanmış bir e-posta gerekir (bkz. <a href="/tr/wiki/cosmetics">Krediler &amp; Kozmetikler</a>).</p>
<p>Her ağ günde en fazla <b>${b.guestCreationsPerIpPerDay}</b> yeni misafir hesabı oluşturabilir. Doğrulanmış bir e-posta ile bu sınır uygulanmaz.</p>
<h2>Geri dönünce</h2>
<p>Beş dakika ya da daha uzun süre uzakta kaldıktan sonra bir kart, ne kadar uzakta olduğunu, gezegenlerinin yaklaşık kaç sonda ürettiğini, neler aldığını ve kaybettiğini, ve sıradaki hedefin ne olduğunu söyler.</p>
<h2>İpuçları</h2>
<p>Görevler bitince, oyun her yüklendiğinde rastgele bir ipucu seçilip ekranın ortasında gösterilir; ilk ipucu yeni başlayanlara yöneliktir. <b>Sıradaki ipucu</b> kalanları gezdirir, <b>Kapat</b> onu bir sonraki yüklemeye kadar kaldırır, <b>Bir daha gösterme</b> ise tamamen kapatır. <b>Hesap</b> panelindeki kutu yeniden açar.</p>
<h2>Her şeyi kaybetmek</h2>
<p>Bütün gezegenlerini kaybetmek oyunu bitirmez. Elinde hiçbir şey kalmadığı anda bir pencere <b>Baştan başla</b> seçeneğini sunar; aynı düğme <b>Hesap</b> panelinde ondan önce de her zaman durur. Her iki durumda da kullanıcı adın, rengin, kredin, teknolojin ve prestijin korunur.</p>
<h2>Nasıl kazanılır</h2>
<p>Her galaksinin çekirdeğinde bir <b>kara delik</b> vardır. Galaksideki güneşlerin %${b.collapseSunControlPct} kadarını tut, tek başına ya da klan müttefikleriyle, kara deliği ele geçir, orada <b>${b.collapseThreshold} mega sonda</b> biriktir ve çökert.</p>
<p>Çökertme, kendi mülklerin dâhil bütün galaksiyi yok eder ve sahip olduğun her güneşin ürettiği enerjiyi kalıcı olarak artırır. Yol için <a href="/tr/wiki/black-holes">Kara Delikler</a>, ödül için <a href="/tr/wiki/prestige">Prestij</a> sayfasına bak.</p>`,
      related: ["planets", "attacking", "black-holes", "prestige", "cosmetics"],
    },
    {
      page: "planets",
      slug: "planets",
      nav: "Gezegenler",
      title: "Gezegenler, Üretim ve Yükseltmeler" + SUFFIX,
      description:
        "Swarm MMO'da gezegenler nasıl işler: dakikadaki sonda üretimi, gezegen seviyeleri, yükseltme maliyetleri ve neden bir kapasite sınırı olmadığı.",
      heading: "Gezegenler",
      body: `
<p>Sahip olduğun her gezegen dakikada seviye başına bir sonda üretir: <b>1. seviye</b> bir gezegen 1, <b>10. seviye</b> bir gezegen 10. <b>Kapasite sınırı yoktur</b> ve sondalar erimez, yani bir gezegen elini sürmediğin sürece stoğunun üzerinde oturabilir.</p>
<p>Bir gezegenin üzerindeki büyük sayı sondalarıdır. Seviyesi, kenarın hemen dışındaki ${b.maxPlanetLevel} bölmeli halkadır; yukarıdan başlayarak saat yönünde dolar, bir yükseltme karşılanabilir olunca sıradaki bölme nabız gibi atar. <b>Oto-yükselt</b> açık bir gezegenin halkasında küçük bir ok başı rozeti durur. Rölesi olmayan ve Oto-yükselt'i kapalı ya da zaten en üst seviyede olan senin bir gezegenin küçük bir duraklatma rozeti taşır.</p>
<h2>Yükseltme</h2>
<p>Bilgisine bakmak ya da yükseltmek için gezegenlerinden birine tıkla. Bir yükseltme, ayrıldığın seviyeden sayılarak <b>${b.upgradeCostPerLevel} &times; seviye&sup2; sonda</b> tutar:</p>
<ul>
<li>2. seviye için ${b.upgradeToLevel2} sonda</li>
<li>3. seviye için ${b.upgradeToLevel3} sonda</li>
<li>4. seviye için ${b.upgradeToLevel4} sonda, ve bu böyle ${b.maxPlanetLevel}. seviyeye kadar gider</li>
</ul>
<p>Bir yükseltme dakikada 1 sonda ekler, yani kendini kaç sondaya mal olduysa o kadar dakikada amorti eder: 2. seviye için ${b.upgradeToLevel2} dakika, 4. seviye için ${b.upgradeToLevel4}. Elinde tutmayı beklediğin gezegenleri yükselt, kalanı büyümeye harca.</p>
<p>Gezegen menüsünde <b>Oto-yükselt</b>'i aç, gezegen parası yeter yetmez kendini yükseltsin (bkz. <a href="/tr/wiki/automation">Otomasyon</a>). Başka bir gezegeninden <b>C</b> tuşunu basılı tutarak sürüklemek, bunun bir sonraki seviyesi için hâlâ ihtiyaç duyduğu sondaları tam olarak gönderir; Oto-yükselt açıkken yükseltme, sürü varır varmaz gerçekleşir.</p>
<p>Yükseltme fiyatının altında gezegen menüsü, gezegenin güncel hızıyla bunu kaç dakikada ödeyebileceğini yaklaşık olarak gösterir.</p>
<p>İstisna <a href="/tr/wiki/meteorites">göktaşıdır</a>. Hiç üretmez ve yükseltilemez.</p>`,
      related: ["getting-started", "attacking", "meteorites", "automation", "notifications"],
    },
    {
      page: "meteorites",
      slug: "meteorites",
      nav: "Göktaşları",
      title: "Göktaşları & Bedava Kredi" + SUFFIX,
      description:
        "Göktaşları Swarm MMO'daki geçici gök cisimleridir. Bir saatlik ömrü boyunca elinde tutarsan 1 kredi öder; kredi kazanmanın üç satın almasız yolundan biri.",
      heading: "Göktaşları",
      lead: "Süresi dolduğunda kimin elindeyse ona bir kredi ödeyen geçici gök cisimleri.",
      body: `
<p>Her galakside <b>${b.meteoriteSpawnMinutes} dakikada</b> bir boş bir kareye göktaşı düşer ve <b>1 saat</b> kalır. Saat dolduğunda senin elindeyse <b>${b.meteoriteReward} kredi</b> alırsın.</p>
<p>Düzensiz, kehribar renginde bir kaya olarak çizilir. Saati, çevresindeki on iki beş dakikalık bölmeyle gösterilir; süre ilerledikçe bölmeler boşalır, altında kalan süre yazar.</p>
<h2>Bir göktaşını almak</h2>
<p>Göktaşı sahipsiz başlar ve herhangi bir gezegen gibi ele geçirilir (bkz. <a href="/tr/wiki/attacking">Saldırı &amp; Ele Geçirme</a>). Neye mal olacağı nereye düştüğüne bağlıdır: galaksinin dış yarısındakiler <b>${b.neutralProbeRimMin} ila ${b.neutralProbeRimMax} sonda</b> tutar, çekirdeğe yaklaştıkça garnizon büyür ve merkezde <b>${b.neutralProbeCoreMin} ila ${b.neutralProbeCoreMax} sonda</b> olur. Çoğu dış yarıya düşer.</p>
<p>Bir saati boyunca hiçbir seviyesi yoktur ve <b>hiç sonda üretmez</b>, yani garnizonu yalnızca sürüler geldikçe ya da ayrıldıkça değişir. Yükseltilemez ve bir <a href="/tr/wiki/automation">otomasyon</a> onu hedefleyemez, çünkü bir saat dolmadan yok olur. Göktaşını elle al.</p>
<h2>Ödeme</h2>
<p>Saat dolduğunda göktaşı kimin elindeyse krediyi o alır ve göktaşı kaybolur. Kimsenin almadığı ya da tekrar sahipsize düşen bir göktaşı hiçbir şey ödemez. Üzerindeki sondalar onunla birlikte gider, yolda olan sürüler de.</p>
<p>Göktaşları, satın almadan kredi kazanmanın istikrarlı yoludur ve misafir hesapta da çalışır. Diğer ücretsiz kaynaklar <a href="/tr/wiki/cosmetics">Krediler &amp; Kozmetikler</a> sayfasındadır.</p>`,
      related: ["planets", "attacking", "cosmetics"],
    },
    {
      page: "attacking",
      slug: "attacking",
      nav: "Saldırı & Ele Geçirme",
      title: "Saldırı, Ele Geçirme ve Sürü Hızı" + SUFFIX,
      description:
        "Swarm MMO'da savaş: sürü gönder, düşman ve sahipsiz gezegenleri ele geçir, sürü hızını denetlemek için fırlatma konumunu kullan.",
      heading: "Saldırı & Ele Geçirme",
      body: `
<p>Gezegeninden hedefe sürükle, sonra bırakınca açılan gönderme kadranında kaç sonda göndereceğini seç. Sürüklerken imleç <b>yolculuk süresini</b> gösterir. Kendi galaksinde her sonda varır, yani <b>yolda kayıp yoktur</b>.</p>
<h2>Ele geçirme</h2>
<p>Sondaların varışta savunanlarla çarpışır. Sonunda daha çok sondan kalırsa gezegen senindir. Beraberlik savunanın lehinedir, yani bir gezegeni almak garnizon artı bir ister. Kendi gezegenlerine ya da bir müttefikinkine gönderilen sondalar onları <b>takviye eder</b>.</p>
<p>Aşman gereken garnizon <b>varış anındaki</b> garnizondur, fırlattığın andaki değil. ${b.maxPlanetLevel}. seviyedeki bir savunan, sürün havadayken dakikada ${b.maxPlanetOutput} sonda ekler ve <a href="/tr/wiki/energy-and-tech">Savunma</a> bir garnizonu en çok &times;${b.techMaxMult.defence} saydırabilir.</p>
<p>Gönderma kadranı bu hesabı senin yerine yapar. Tek bir gezegenden hedefe sürükleyip bırakınca kadran, garnizon artışı, Savunma ve kendi Saldırın hesaba katılmış olarak gezegeni <b>ele geçirmek</b> için gereken sayıyla açılır, yani bir gezegeni almak hedefe sürükleyip sonra <b>Gönder</b>'e basmaktan ibarettir. Halkanın ortası kaç sondanın yola çıkacağını gösterir. Bir çubuk, gönderimin ne yapacağını sözcüklerle söyler, örneğin "Alır, 3 tanesi 0:15 içinde ulaşır" ya da "Yetmez, en az 12 gönder"; çubuk <b>Vazgeç</b>, <b>Tekrarla</b> ve <b>Gönder</b> düğmelerinin üstündedir. Halkada sürüklemek yalnızca nişanı değiştirir; bırakmak yola çıkarmaz, sen Gönder'e ya da Enter'a basana kadar hiçbir şey yola çıkmaz. Bunun yerine sürüklerken <b>C</b> tuşunu basılı tutarsan kadran hiç açılmadan aynı miktar hemen yola çıkar. Kendi gezegeninde, ya da bir müttefikinkinde, ele geçirilecek bir şey yoktur; kadran aynı türde bir işaretle açılır ve C de aynı şekilde çalışır, bu kez tam olarak bir sonraki seviyesi için gerekeni göndermek üzere.</p>
<p>İşaret yalnızca tek kaynak için çizilir. Birkaç sürü ayrı ayrı savaşlar olarak varır ve <a href="/tr/wiki/energy-and-tech">Dayanıklılık</a> her savaştan sonra savunana kaybının bir kısmını geri verir, bu yüzden toplu bir saldırının nişan alınacak tek bir sayısı yoktur.</p>
<p>Bir isabet, cisimden saldıranın renginde dışa doğru bir halka gönderir; gelen takviye içe doğru bir halka gönderir. İki durumda da gelen sayı kısa süre yukarı doğru süzülür. Ele geçirilen cismin dış çizgisi yeni sahibinin renginde yeniden çizilir, sürünün girdiği taraftan başlayarak çevreyi dolaşır.</p>
<p>Düşman bir sürü senin ya da bir klan üyesinin gezegenine, güneşine, üssüne veya kara deliğine uçarken o cisim, saldıranın renginde, sürü varana kadar boşalan bir geri sayım halkası taşır; yanında kalan süre yazar. Her yakınlıkta görünür ve <b>Çizgiler</b> <b>Gizli</b>'ya ayarlıyken de kalır.</p>
<h2>Hız nereden fırlattığına bağlıdır</h2>
<p>Sürü hızı, sürünün <b>nereden fırlatıldığına</b> bağlıdır, kaç sonda taşıdığına değil. Bir galaksinin kenarına yakın fırlatılan sürüler taban hızın <b>4 katına</b> kadar çıkar, çekirdeğin derinlerinden çıkanlar ise <b>&frac14;&times;</b> kadar yavaş gider. Yavaş bir sürü savunana tepki vermek için daha çok zaman tanır.</p>
<p>Bir gezegenden aynı hedefe, önceki bir sürüden birkaç saniye sonra fırlatılan sondalar, o sürü hâlâ yoldayken ona katılır ve yeni bir sürü oluşturmak yerine onunla birlikte varır.</p>
<h2>Başka bir galaksiye saldırmak</h2>
<p>Normalde yeni bir galaksi ilk ${b.gracePeriodDays} günü boyunca <b>ulaşılamazdır</b>. Dışarıdan içeriye yapılan her fırlatma reddedilir, ve yeni oyuncular tam olarak bu galaksilere doğar. Kara deliği kalan zamanı sayar ve galaksi haritada çerçeveli görünür. Bundan sonra aynı yer, galaksi yaşlandıkça %0'a doğru düşen güncel sınır bedelini gösterir. Bir galaksi, sınırı açılır açılmaz yeni oyuncu almayı bırakır.</p>
<p>Saldıracak bir yer her zaman vardır. İçinde hâlâ yer olan bütün galaksiler kalkanlıyken, hiç sınırı olmayan bir galaksi oluşturulur: hiç kalkanı yoktur ve hiçbir yaşta sınır bedeli almaz, yani herhangi bir yerden gelen bir sürü tam güçle varır. Kimse orada doğmaz. Kara deliğini almak başka bir yerde yeni bir açık galaksi doğurur, ve aldığın galaksi açık sınırını kalıcı olarak korur.</p>
<p>Ondan sonra galaksi sınırını geçerken sürünün bir kısmı yok olur. Bedel %100'den başlar ve galaksi yaşlandıkça günde %${b.borderTollDecayPctPerDay} düşer, ${b.borderTollOpenDays}. günde %0'a ulaşır.</p>
<table>
<thead><tr><th>Galaksi yaşı</th><th>Sınırda kaybolan sürü</th></tr></thead>
<tbody>
${b.borderToll.map((row) => `<tr><td>${row.age} gün</td><td>%${row.loss}</td></tr>`).join("\n")}
</tbody>
</table>
<p>Bedel sondalar, süper sondalar ve mega sondalar için aynı şekilde geçerlidir, otomasyonlar için de her tetiklemede. Saldırı kadranı göndermeden önce güncel rakamı gösterir.</p>
<p>Sınır bedeli varıştaki dönüşümden önce alındığı için, hedefe ulaşabilen en küçük saldırı da bedelle birlikte yükselir. Sınırın açıldığı ilk günde, %90 kayıpla, bir süper sonda <b>${b.superProbeCostFirstDayOpen} sondaya</b>, bir mega sonda <b>${b.megaProbeCostFirstDayOpen} süper sondaya</b> mal olur. Daha küçük fırlatmalar kabul edilip yolda kaybedilmek yerine reddedilir.</p>
<p>Bu tabanın üzerinde hiçbir şey boşa gitmez: bir gönderim dönüşen kadarına kırpılır, yani kendi galaksindeki bir güneşe gönderilen ${b.trimExampleSend} sonda ${b.trimExampleDelivered} olarak yola çıkar ve gezegende ${b.trimExampleKept} kalır.</p>`,
      related: ["planets", "meteorites", "suns", "strategy", "notifications"],
    },
    {
      page: "bases",
      slug: "bases",
      nav: "Üsler",
      title: "Üsler: Modüller, Enerji ve Savunma" + SUFFIX,
      description:
        "Swarm MMO'da bir üs, gezegenden boş bir hücreye sürükleyerek kurulur ve seviye başına bir modül yuvası verir. Galaksi çöküşünden sağ çıkar.",
      heading: "Üsler",
      lead: "Üs, bulmak yerine inşa ettiğin tek gök cismidir. Her seviyede bir modül yuvası vardır; yuvaları bir enerji kaynağı, alan etkileri için bir yarıçap, fırlatmalar ya da daha sağlam bir garnizonla doldurursun. Hiçbir galaksiye ait değildir ve çevresindeki galaksi yok edildiğinde ayakta kalmaya devam eder.",
      body: `
<h2>Kurmak</h2>
<p>Gezegenlerinden birinden boş bir kareye sürükle. Bu, baştan itibaren senin olan, hiç süper sonda tutmayan 1. seviye bir üs kurar. Kurmak hiçbir şeye mal olmaz ve hiçbir şey göndermez.</p>
<p>Hâlâ koruma süresindeki bir galaksiye, ancak orada bir gezegenin varsa üs kurabilirsin.</p>
<p>Boş bir üs <b>uykudadır</b>: hiçbir şey yakmaz, hiçbir şey ödemez ve alan etkileri hiçbir işe yaramaz. Ona süper sonda gönderene kadar uykuda kalır. Boşken, ona ulaşan her düşman saldırısı onu ele geçirir, bu yüzden bir düşmanın erişimindeki bir yerde kurulan bir üsü hemen beslemek işine gelir.</p>
<p>Aynı anda yalnızca bir uykudaki üssün olabilir. Yuva; üssü beslediğinde, biri onu ele geçirdiğinde, halka menüssünden terk ettiğinde ya da süresi dolduğunda boşalır: ${b.baseDormantExpiryHours} saat boyunca boş kalan üs kaldırılır.</p>
<p>O ayakta olduğu sürece, karesine başka hiçbir şey yerleştirilmez: galaksinin oluşturduğu bir gezegen ya da güneş de, bir göktaşı da.</p>
<h2>Bakım</h2>
<p>Beslenen bir üs, üzerine ne inşa edilmiş olursa olsun <b>dakikada seviyesi kadar süper sonda</b> yakar: ${b.maxPlanetLevel}. seviyede dakikada ${b.baseMaxUpkeep}. Sonda teknolojileri üsse uygulanmaz; dört <a href="/tr/wiki/energy-and-tech">üs teknolojisi</a> uygulanır.</p>
<h2>Yuvalar ve modüller</h2>
<p>Bir üssün <b>her seviyede bir modül yuvası</b> vardır, yani en fazla ${b.maxPlanetLevel}. Üzerinde hiçbir şey inşa edilmemiş olarak kurulur. Modüller her biri üç basamaklı dört hatta ayrılır ve her hat boyunca her seferinde bir basamak inşa edersin. Bir basamağın yuva sayısı toplamdır: Rafineriden Jeneratöre geçmek iki değil, bir yuva daha kullanır. Her basamak, bir önceki basamağın yaptığı her şeyi korur.</p>
<table>
<thead><tr><th>Hat</th><th>Basamak</th><th>Yuvalar</th><th>Açıldığı yer</th><th>Etki</th></tr></thead>
<tbody>
<tr><td rowspan="3">Enerji</td><td>Rafineri</td><td>${b.energyStepSlots[0]}</td><td>Dönüşüm ${b.techNeedStart}</td><td>Dakikada ${b.energyStepPerMin[0]} enerji</td></tr>
<tr><td>Jeneratör</td><td>${b.energyStepSlots[1]}</td><td>Terraform ${b.techNeedStep}</td><td>Dakikada ${b.energyStepPerMin[1]} enerji</td></tr>
<tr><td>Reaktör</td><td>${b.energyStepSlots[2]}</td><td>Arıtma ${b.techNeedThird}</td><td>Dakikada ${b.energyStepPerMin[2]} enerji</td></tr>
<tr><td rowspan="3">Yarıçap</td><td>Fener</td><td>${b.radiusStepSlots[0]}</td><td>Saldırı ${b.techNeedStart}</td><td>Alan etkileri ${b.radiusStepRadius[0]} kadar uzanır</td></tr>
<tr><td>Dizi</td><td>${b.radiusStepSlots[1]}</td><td>Kurtarma ${b.techNeedStep}</td><td>Erişim ${b.radiusStepRadius[1]}</td></tr>
<tr><td>Projektör</td><td>${b.radiusStepSlots[2]}</td><td>Bombardıman ${b.techNeedThird}</td><td>Erişim ${b.radiusStepRadius[2]}</td></tr>
<tr><td rowspan="3">Fırlatma</td><td>Tersane</td><td>${b.launchStepSlots[0]}</td><td>Hız ${b.techNeedStart}</td><td>Süper sondaları güneşlere ve kara deliklere fırlatır</td></tr>
<tr><td>Sıçrama Kapısı</td><td>${b.launchStepSlots[1]}</td><td>Seyrüsefer ${b.techNeedStep}</td><td>Fırlatmalar herhangi bir dost Sıçrama Kapısından sıçrayabilir</td></tr>
<tr><td>Çapa</td><td>${b.launchStepSlots[2]}</td><td>Ekspres ${b.techNeedThird}</td><td>Bir Sıçrama Kapısı; buradan çıkan sıçramalar %${b.warpGateLossPct} yerine %${b.anchorLossPct} kaybeder</td></tr>
<tr><td rowspan="3">Savunma</td><td>Tabya</td><td>${b.defenceStepSlots[0]}</td><td>Savunma ${b.techNeedStart}</td><td>Garnizon saldırganlara karşı &times;${b.defenceStepMult[0]} sayılır</td></tr>
<tr><td>Hisar</td><td>${b.defenceStepSlots[1]}</td><td>Dayanıklılık ${b.techNeedStep}</td><td>Garnizon saldırganlara karşı &times;${b.defenceStepMult[1]} sayılır</td></tr>
<tr><td>Kale</td><td>${b.defenceStepSlots[2]}</td><td>Surlar ${b.techNeedThird}</td><td>Garnizon saldırganlara karşı &times;${b.defenceStepMult[2]} sayılır</td></tr>
</tbody>
</table>
<p>Enerji her dakika ödenir, yalnızca üs beslenirken. Bir Reaktör ${b.energyStepSlots[2]}. seviye bir üse sığar. Yarıçap hattı, üssün <a href="/tr/wiki/energy-and-tech">alan etkilerinin</a> ne kadar uzağa ulaştığını belirler: Projektörle ${b.baseRadiusMax} birime kadar. Yarıçap hattında hiçbir şeyi olmayan bir üs hiçbir alan etkisi taşıyamaz. Bir alan etkisi, hatların üstüne, size yarıyorsa ${b.fieldHelperSlots}, düşmanı engelliyorsa ${b.fieldHinderSlots} yuva tutar. Fırlatma hattı yalnızca beslenen bir üste inşa edilebilir.</p>
<p>Bir basamak ancak teknoloji ağacın onu açtıktan sonra, yukarıdaki sütunda yazan seviyede inşa edilebilir. Bir hattın ilk basamağını inşa etmek ya da sonrakine yükseltmek bir şeye mal olmaz, ama kalıcıdır: bir modül asla kaldırılamaz ya da düşürülemez. İnşa edilmiş bir modül, sahibi onu açan seviyeye ulaşmamış olsa da yerinde kalır, ama o seviyeye ulaşana kadar hiçbir şey yapmaz. Bu, ele geçirilen ya da hediye edilen bir üs için de, teknoloji sıfırlamasından sonra kendi üssün için de geçerlidir. Sahipsiz bir üssün sahibi yoktur, o yüzden hiçbir modülü çalışmaz. Baştan başlamak için üsü terk edip yeni bir üs kurarsın.</p>
<p><b>Tersane.</b> Tersaneli bir üs, süper sondaları güneşlere ve kara deliklere bir güneş gibi fırlatır: üssten hedefe sürükleyerek ya da üssü seçip hedefe tıklayarak gönderme kadranını aç. Galaksiler arasındaki boşlukta sürüleri kenar hızıyla ilerler ve hedef galaksinin sınır bedelini öder. <b>Ekspres</b> onları hızlandırır.</p>
<p><b>Sıçrama Kapısı.</b> Sana ya da bir klan müttefikine ait, beslenen her Sıçrama Kapısı tek bir ağın parçasıdır. Kendi kapından fırlattığında gönderme kadranında, beslenen dost kapıları sıralayan bir <b>Şu kapıdan sıçra</b> seçici bulunur. Seçici hedefe en yakın kapıyla başlar; kendi kapın daha yakınsa hiçbiriyle. Bir sıçrama yükün %${b.warpGateLossPct} kadarını, çıkış kapısında bir Çapa varsa %${b.anchorLossPct} kadarını yok eder, ardından çıkış kapısının galaksisine girmek için kaynak kapının galaksisinden olağan sınır bedelini öder. Kalanı çıkış kapısından hemen ayrılır ve o kapının hızıyla uçmaya devam eder, çıkış kapısının galaksisinden hedefe kadar sınır bedelini öder; bu yolla iki sınırı geçen bir fırlatma iki bedel öder. Derin uzaydaki bir kaynak kapı çıkış galaksisinin tam bedelini öder; derin uzaydaki bir çıkış kapısı hiçbir sınırı geçmez. Bedeli %100 olan bir galaksiye, örneğin hâlâ koruma süresindeki birine, sıçranamaz ve kapıları listelenmez. Aynı galaksideki kapılar arasındaki sıçramalar yalnızca kaybı öder. Sürü senin kalır, çıkış kapısının garnizonuna hiçbir zaman katılmaz ve bir müttefikin kapısını kullanmak ona bir şeye mal olmaz. Doğrudan dost bir kapının üzerine inersen kayıptan ve bedelden sonra kalan onun garnizonuna teslim edilir; süper sondalar kendi kapıların arasında ya da bir müttefike böyle taşınır. Bir Sıçrama Kapısı en az ${b.launchStepSlots[1]}. seviye, bir Çapa ${b.launchStepSlots[2]}. seviye bir üs ister.</p>
<p>Yeni bir galaksinin oluştuğu yerde zaten duran bir üs, o galaksinin içinde sayılmaz. Böyle bir üsten o galaksiye yapılan fırlatmalar, Tersane ya da Sıçrama Kapısı sıçramasıyla olsun, dışarıdan yapılan her fırlatma gibi galaksinin sınır bedelini öder; bu yüzden galaksi koruma süresindeyken reddedilir. Zaten var olan bir galaksinin içinde kurulan üs, o galaksinin içinde sayılır.</p>
<p>Modüllerden önce kurulan üsler, sahibi ilk modülü inşa edene kadar eski kuralları korur: enerji seviyeye göre, yarıçap seviyeye eşit. İlk modül üssü modül kurallarına geçirir ve tüm yuvalar boşalır; İnşa paneli bunu söyler.</p>
<h2>Haritada</h2>
<p>Her modül hattı üssün altıgeninin kendi kenarına basit bloklar olarak çizilir, inşa edilen her basamak için bir blok: enerji sol ve sağ köşelerde, yarıçap üstte, fırlatma altta (Sıçrama Kapısı altına bir halka ekler) ve savunma dört eğik kenarda. Hiçbir şey inşa edilmemiş veya hâlâ önceki kurallarda olan bir üs yalın bir altıgendir. Süper sonda sayısının altındaki on küçük karelik sıra yuvaları gösterir: dolu kareler kullanılmış yuvalar, çerçeveli kareler boş yuvalar, soluk olanlar ise mevcut seviyenin üstündeki yuvalardır. Uykudaki veya sahipsiz bir üs kesik çizgili dış çizgisini ve kısık modüllerini korur.</p>
<p>Uzaklaştırılmış haritada üs dolu bir altıgendir; uykudaki veya sahipsiz üs içi boş bir altıgen olarak çizilir.</p>
<h2>Yükseltme</h2>
<p>Bir seviye, üssün kendi garnizonundan alınan <b>100 &times; seviye&sup2; süper sonda</b> tutar: ilki ${b.baseUpgradeFirstStep}, sonuncusu ${b.baseUpgradeLastStep}, tüm tırmanış ${b.baseUpgradeTotal}, yani yaklaşık <b>${b.baseFinishedProbes} sonda</b>. Her seviye bir modül yuvası ekler. Modülleri inşa etmek bir şeye mal olmaz.</p>
<h2>Tükenme</h2>
<p>Bir üssün süper sondaları tükendiğinde yeniden uykuya döner. Seviyesini ve üzerinde inşa edilen her şeyi korur ve ona doğru zaten yolda olan takviye yine de ulaşır. Boş bir üssü ele geçirmek kolaydır, o yüzden beslemeye devam et. <b>${b.baseDormantExpiryHours} saat</b> boyunca boş kalan üs kaldırılır ve kayda bir giriş düşer; beslemek sayacı sıfırlar.</p>
<p>Üssün halka menüsündeki <b>Terk et</b> onay ister. Boş bir üs, uykudaki üs yuvanı hemen boşaltır ve kaldırılır; karesi yeniden boşalır. Beslenen bir üs sahipsiz olur: süper sondalarını kaybedersin, kimseye ödeme yapmaz ve tükendiğinde kaldırılır. Kendisine sürüler uçan bir üs, onlar varana kadar karesinde boş ve sahipsiz kalır; hedefe ilk varan sürü onu süper sondalarıyla ele geçirir, ona doğru uçan hiçbir şey kalmayınca da kaldırılır.</p>
<p>Yeniden başlarsan üslerin serbest bırakılır. Kimsenin sahip olmadığı bir üs azalır ve boşaldığında yok olur.</p>
<h2>Beslemek</h2>
<p>Başka her şeyi takviye ettiğin gibi bir gezegenden sonda gönder; varışta her ${b.superProbeCost} sonda 1 süper sondaya dönüşür. Bir gezegenin otomasyonunu ona yönelt, o gezegen onu beslemeye devam eder.</p>
<h2>Üs aktarmaları</h2>
<p>Beslenen her üs, süper sondalarını senin bir üssüne ya da bir klan müttefikinin üssüne, elle ya da bir aktarmayla gönderebilir. Üssten hedef üsse sürükle; gönderme kadranı açılır ve <b>Tekrarla</b> düğmesi, garnizon seçtiğin eşiğe ulaştıkça tetiklenen bir aktarma kurar. Tersane gerekmez. Sürü bir Tersane fırlatması gibi yolculuk eder, boşlukta kenar hızıyla uçar ve sınır bedellerini öder; Ekspres de uygulanır. Üs ele geçirildiğinde ya da hediye edildiğinde aktarma temizlenir. Bir güneşe ya da kara deliğe ulaşmak hâlâ Tersane ister.</p>`,
      related: ["planets", "suns", "attacking", "energy-and-tech", "automation"],
    },
    {
      page: "suns",
      slug: "suns",
      nav: "Güneşler",
      title: "Güneşler & Süper Sondalar" + SUFFIX,
      description:
        "Güneşler Swarm MMO'da enerji üreten hedeflerdir. Süper sondalarla ele geçir, savun ve aralarında takviye aktar.",
      heading: "Güneşler",
      lead: "Güneşler teknolojiyi ödeyen enerjiyi üretir. Sahibinin renginde çevresinde ışınlar olan dolu bir disk olarak çizilir; çevresindeki kesik çizgili kenarlı soluk renkli çember onun yarıçapıdır; bu yarıçapı yalnızca Komuta Merkezi'nin konum filtreleri kullanır.",
      body: `
<h2>Bir güneşi almak</h2>
<p>Gezegenlerinden birinden bir güneşe sürükle ve kaç sonda göndereceğini seç. Varışta her <b>${b.superProbeCost} sonda 1 süper sondaya dönüşür</b> ve gönderim bunların tam sayısına kırpılır, yani bir saldırı en az ${b.superProbeCost} sonda ister. Süper sondalar güneşin garnizonuyla çarpışır; kazanırsan güneş, enerji geliriyle birlikte senindir.</p>
<p>Bu fiyatı iki şey değiştirir. <a href="/tr/wiki/energy-and-tech">Dönüşüm</a> teknolojisi süper sondayı ucuzlatır. Galaksi sınırını aşarak saldırmak ise pahalılaştırır, sınırın açıldığı ilk günde ${b.superProbeCostFirstDayOpen} sondaya kadar (bkz. <a href="/tr/wiki/attacking">Saldırı &amp; Ele Geçirme</a>).</p>
<h2>Bir güneşi elde tutmak</h2>
<p>Güneşler kendi başlarına süper sonda üretmez, yani bir güneşin garnizonu yalnızca ona gönderdiğin kadardır. Her saldırı onu aşındırır ve çekişmeli bir güneş tekrarlanan saldırılardan sonra el değiştirir. Onu almak, <a href="/tr/wiki/energy-and-tech">Saldırı</a> seviyen ne olursa olsun, her zaman tuttuğundan daha fazla süper sonda ister: bir güneş hiçbir tarafta teknoloji olmadan çarpışır.</p>
<h2>Güneş sürüleri</h2>
<p>Aralarında süper sonda aktarmak için sahip olduğun bir güneşten diğerine sürükle; cepheyi böyle beslersin. Normal sürüler gibi giderler, hızları kaynak güneşin galaksisinde nerede olduğuna bağlıdır ve varışta savaşırlar. Sınır aşarken diğer her şeyle aynı bedeli öderler.</p>`,
      related: ["energy-and-tech", "black-holes", "prestige", "attacking", "notifications"],
    },
    {
      page: "black-holes",
      slug: "black-holes",
      nav: "Kara Delikler",
      title: "Kara Delikler & Prestij" + SUFFIX,
      description:
        "Bir galaksinin çekirdeğindeki kara delik Swarm MMO'nun oyun sonudur. Galaksideki bütün güneşleri fethet, mega sonda biriktir ve kalıcı prestij için çökert.",
      heading: "Kara Delikler & Prestij",
      lead: "Her galaksinin merkezinde bir kara delik durur. Birini çökertmek oyun sonudur ve ona ulaşmak için fethettiğin galaksiyi yok eder.",
      body: `
<p>Kara delik, renkli bir halkası olan, çevresinde içe doğru düşen kesik çizgili halkalar bulunan siyah bir disk olarak çizilir ve ne kadar uzaklaştırırsan uzaklaştır görünür kalır. Sahipsiz başlar ve <b>mega sondalardan</b> oluşan bir garnizon tutar. Sahibiysen onu adlandırmak (bkz. <a href="/tr/wiki/cosmetics">Krediler &amp; Kozmetikler</a>) galaksisini de adlandırır ve bu isim en uzak yakınlaştırmada galaksinin diskinde görünür.</p>
<p>Galaksisine dışarıdan hiçbir şey fırlatılamadığı sürece kalan zaman garnizon sayısının altında görünür ve tek tek gök cisimlerinin çizilmeyi bıraktığı kadar uzaklaştırsan bile galaksi çerçeveli kalır. Kalkanla başlayan bir galakside bu ${b.gracePeriodDays} gün sürer; bundan sonra aynı yer, galaksi yaşlandıkça %0'a düşen güncel sınır bedelini gösterir (bkz. <a href="/tr/wiki/attacking">Saldırı &amp; Ele Geçirme</a>). Sınırsız oluşturulan bir galakside ne çerçeve ne de geri sayım vardır; etiketi baştan dengesizlik beklentisini gösterir. Korumalı bir galaksinin kara deliğinin etrafında ayrıca biraz uzakta kesik çizgili camgöbeği bir halka bulunur.</p>
<p>Bedel %0'a indiğinde etiket bu kez dengesizliğe kalan süreyi, ardından garnizonun tükeneceği ana kalan süreyi saymaya başlar. Bu son sayaç kehribar rengindedir, ve en uzak yakınlaştırmada dengesiz bir galaksi de kehribar rengiyle çerçevelenir. Etiket üçünden hangisini gösteriyorsa, o yakınlaştırmada aynı bilgi galaksinin diskinin ortasında da durur; kara deliğin kendisi orada artık çizilmez. Dengesiz bir kara delik kehribar rengine döner, halkaları daha hızlı düşer ve dış halkası parçalara ayrılır. Bir galaksi çöktüğünde halkalar içeri hücum eder ve kara delik kapanır; kazanan bir çöküş dışa doğru tek bir beyaz halka gönderir.</p>
<h2>Saldırı</h2>
<p>Kara deliğe yalnızca güneşler ve <a href="/tr/wiki/bases">Tersaneli</a> üsler saldırabilir. <b>Güneşlerinden</b> ya da tersanelerinden birinden sürükle; varışta her <b>${b.megaProbeCost} süper sonda 1 mega sondaya dönüşür</b>, yani bir saldırı en az ${b.megaProbeCost} süper sonda ister. Garnizonu aşarsan kara delik senindir.</p>
<p>Herhangi bir galaksideki kara deliğe, başka bir galaksiden de saldırabilirsin; orada sınır bedeli alt sınırı, sınırın açıldığı ilk günde <b>${b.megaProbeCostFirstDayOpen} süper sondaya</b> kadar çıkarır.</p>
<h2>Çökertme</h2>
<p>Bir çökertme için üç şeyin aynı anda sağlanması gerekir:</p>
<ul>
<li>Kara delik sana ait.</li>
<li>Kara delikte <b>${b.collapseThreshold} mega sonda</b> garnizonda, yani ${b.collapseThresholdSuperProbes} süper sonda ya da ${b.collapseThresholdProbes} sonda. Mega sondalar yalnızca bir güneşten ya da Tersaneden gönderilen süper sondalardan olur ve varışta ${b.megaProbeCost} süper sonda 1 mega sondaya çevrilir. Her düşman saldırısı garnizonu aşındırır.</li>
<li>Sen ve klan müttefiklerin galaksideki güneşlerin <b>%${b.collapseSunControlPct} kadarını</b> tutuyorsunuz. Başka oyuncuların güneşleri de sahipsiz güneşler de aleyhine sayılır.</li>
</ul>
<p>Kara deliğin menüsü bu koşulları ve her birine ne kadar yaklaştığını listeler. Menüyü açan her oyuncu bunları görür, yalnızca sahibi değil. Üçü de sağlandığında <b>Çökert</b>'i seç; onaylamak <b>Bunun geri alınamayacağını anlıyorum</b> kutusunun işaretlenmesini gerektirir.</p>
<h2>Çökertme ne öder</h2>
<p>Bir <a href="/tr/wiki/prestige">prestij</a> seviyesi, başka hiçbir şey yok: ne enerji ne kredi. Her seviye, evrenin neresinde olursa olsun sahip olduğun her güneşe kalıcı olarak dakikada 1 enerji ekler. Galakside en az bir güneş tutan her klan müttefiki de bir seviye kazanır, kaç güneş tuttuğuna bakılmaksızın kişi başı bir. Prestij, yeniden başlamayı ya da elenmeyi atlatır.</p>
<h2>Çökertme neyi yok eder</h2>
<p>Bütün galaksiyi: adı ve otomasyonlarıyla her gezegeni, göktaşlarını, her güneşi ve kara deliğin kendisini, ${b.collapseThreshold} ya da daha fazla mega sondalık garnizonuyla birlikte. Başka yerlerde galaksideki bir cismi hedefleyen otomasyonlar da kaldırılır. Hak kazanmak için galaksiyi fethetmen gerektiğinden yok olanın çoğu kendi malındır ve yeniden kurana kadar gelirin düşer. Teknoloji, enerji, kredi, klanlar ve prestij olduğu gibi kalır.</p>
<h2>Dengesizlik</h2>
<p>Bir galaksi oluşturulduktan ${b.instabilityDays} gün sonra kara deliği <b>dengesizleşir</b> ve kendi garnizonunu yemeye başlar: başlangıçta günde ${b.consumptionStartPerDay} mega sonda, sonra her gün ikiye katlanan bir hızla.</p>
<table>
<thead><tr><th>Dengesiz olduğu gün</th><th>Günde mega sonda</th><th>Günde sonda</th><th>Şimdiye dek yenen</th></tr></thead>
<tbody>
${b.blackHoleConsumption.map((row) => `<tr><td>${row.days}</td><td>${row.ratePerDay}</td><td>${row.rateProbes}</td><td>${row.total}</td></tr>`).join("\n")}
</tbody>
</table>
<p>Bir mega sonda ${b.probesPerMegaprobe} sondadır, iki dönüşüm derinliğinde, bu yüzden günde sonda sütunu gezegenlerinin ürettiğiyle karşılaştırılan sütundur.</p>
<p>Garnizon 0'a inerse galaksi, bir oyuncunun tetiklediği çökertmedeki gibi çöker, içindeki her gezegen ve güneş yok olur; tek fark kimsenin prestij seviyesi kazanmamasıdır.</p>
<p>Kara deliği beslemek için onun sana ait olması gerekir: düşman bir varış garnizona eklemek yerine ondan düşer. Bir galaksiyi elinde tutmak, onun kara deliğini elinde tutmak demektir.</p>
<p>Sana ait bir kara deliğe tıkladığında menü, garnizonun kalan süresini, sıradaki ne kadar mega sondanın ne zaman düşeceğini ve gelecek günün ne kadar götüreceğini yazar; son sayı, garnizonu yerinde tutmak için beslemenin karşılaması gereken miktardır.</p>
<p>Kimsenin garnizon koymadığı bir galaksi ${b.instabilityDays}. günde yok olur. Aktif olarak tutulan biri yaklaşık bir ay dayanır, ve daha fazlasını tutmak neredeyse hiçbir şey katmaz: hız her gün ikiye katlandığından üretimini dört katına çıkarmak çöküş gününü yalnızca yaklaşık iki gün geciktirir. Diskteki her gezegen en yüksek seviyedeyken çöküş ${b.fullDiskLifetimeDays}. günde gerçekleşir.</p>
<p>Ödüllü bir çökertmenin istediği ${b.collapseThreshold} mega sondalık bir stok, başka hiçbir şey beslemese bile tek başına yaklaşık ${b.collapseThresholdDaysAtOnset} gün dayanır.</p>
<p>Mevcut galaksiler doldukça yenileri doğar, ve hangi şekilde sona ererse ersin bir galaksi kendi yerini boşaltır.</p>
<p>Sınırsız oluşturulan bir galaksi de aynı saatle yaşlanır, yani o da ${b.instabilityDays}. günde dengesizleşir. O galaksi bittiğinde yerine başka bir açık galaksi gelir.</p>`,
      related: ["prestige", "suns", "energy-and-tech", "clans", "notifications"],
    },
    {
      page: "prestige",
      slug: "prestige",
      nav: "Prestij",
      title: "Prestij: Çöküşlerden Kalıcı Enerji" + SUFFIX,
      description:
        `Swarm MMO'da prestij nasıl işler: klanının çökerttiği her galaksi, sahip olduğun her güneşe kalıcı olarak dakikada 1 enerji ekler.`,
      heading: "Prestij",
      lead: "Prestij, bir galaksi çökertmesinin ödediği her şeydir. Sahip olduğun her güneşin ürettiği enerjiyi kalıcı olarak ve her yerde yükseltir.",
      body: `
<p>Bir <a href="/tr/wiki/black-holes">kara deliği</a> her çökerttiğinde, ya da bir klan müttefikin senin de bir güneş tuttuğun bir galakside kara delik çökerttiğinde, bir prestij seviyesi kazanırsın. Bir güneş bundan sonra senin için dakikada <b>1 + prestij seviyen</b> enerji üretir: ilk çökertmeden önce 1, sonra 2, ikincisinden sonra 3. Seviye sayısında bir üst sınır yoktur ve bonus yalnızca çöken galaksideki güneşlere değil, elindeki her güneşe uygulanır.</p>
<table>
<thead><tr><th>Prestij</th><th>Güneş başına dakikada enerji</th><th>${b.prestigeSampleSuns} güneşten gelir</th></tr></thead>
<tbody>
${b.prestigeIncome.map((row) => `<tr><td>${row.level}</td><td>${row.perSun}</td><td>${row.income} / dk</td></tr>`).join("\n")}
</tbody>
</table>
<h2>Bir seviye kazanmak</h2>
<p>Çökertme, kara deliğin sende ve orada <b>${b.collapseThreshold} mega sonda</b> garnizonda olmasını, galaksideki güneşlerin %${b.collapseSunControlPct} kadarının da sende ya da bir klan müttefikinde olmasını ister. Üç koşul <a href="/tr/wiki/black-holes">Kara Delikler</a> sayfasında listelenir. Kara delik sana ait olduğu için, orada kendi güneşin olsun ya da olmasın seviyeyi kazanırsın.</p>
<h2>Bir çökertme neye mal olur</h2>
<p>Çökertme galaksiyi siler: içindeki her gezegen ve güneş, seninkiler dâhil, otomasyonlarıyla birlikte, kara delik de garnizonuyla gider. Diğer galaksilerdeki mülklerine dokunulmaz ve kimse oyundan çıkarılmaz. Seni tamamen boşta bırakırsa bir pencere yeni bir ana sistem için <b>Baştan başla</b> seçeneğini sunar. Bunun yerine başka yerde tuttuklarından yeniden kurabilir ya da hesap panelindeki <b>Baştan başla</b>'yı istediğin zaman kullanabilirsin.</p>
<p>Bir galaksi kendiliğinden de çökebilir: oluşturulduktan ${b.instabilityDays} gün sonra kara deliği dengesizleşir ve kendi garnizonunu yemeye başlar. Bu garnizon biterse galaksi aynı şekilde çöker, ama kimseye ödeme yapılmaz. Bir galaksiyi ${b.instabilityDays}. günden sonra da tutmak, kara deliğini beslemek demektir (bkz. <a href="/tr/wiki/black-holes">Kara Delikler</a>).</p>
<p>Prestij, enerji bakiyen, teknoloji seviyelerin, kredilerin ve kaplamaların hesabında durur ve çökertmeden her hâlükârda sağ çıkar.</p>
<p>Kârlı çıkıp çıkmadığın, güneş sayının ne kadarının o galakside olduğuna bağlıdır. Prestij 0'da hız 1'den 2'ye çıkar, yani güneşlerinin <b>yarısına</b> kadarını kaybetsen bile öncekinden fazla kazanırsın. Prestij 1'de başabaş noktası üçte bir, prestij 2'de dörtte birdir ve giderek daralır. Sonda üretimi daha ağır darbe alır, çünkü gezegenleri ancak yeniden yayılmak geri getirir.</p>
<h2>Sonraki seviyeler neden yine de değer</h2>
<p>Her seviye güneş başına aynı sabit 1 enerjiyi ekler, yani ilk çökertme hızını ikiye katlar, onuncusu %10 ekler. Sonrakileri almaya değer kılan şey teknoloji ağacıdır: tek bir sonda teknolojisini ${b.maxTechLevel}. seviyeye çıkarmak ${b.techRunTotal} enerji tutar (bkz. <a href="/tr/wiki/energy-and-tech">Enerji &amp; Teknoloji</a>).</p>
<h2>Klanda prestij</h2>
<p>Müttefik güneşler güneş koşuluna sayılır, yani bir <a href="/tr/wiki/clans">klan</a> bir galaksiyi birlikte fethedebilir; seviye de aynı şekilde dağıtılır: galaksi çöktüğünde orada bir güneş tutan herkes bir seviye kazanır, kara deliği elinde tutan da kazanır. Orada hiçbir şeyi olmayan bir üye hiçbir şey kazanmaz. Bu yüzden klanın güneşlerini galaksiye yaymak, tek elde toplamaktan daha değerlidir.</p>
<h2>Nerede görünür</h2>
<p>Kendi seviyen ve ondan çıkan hız, <b>Teknoloji</b> panelinde enerji bakiyenin yanındadır. Başka bir oyuncunun kartında bir tane olduğunda <b>Çökertilen galaksiler</b> yazar. Çökertme onayı, önceki ve sonraki hızı açıkça yazar.</p>`,
      related: ["black-holes", "energy-and-tech", "clans", "suns"],
    },
    {
      page: "energy-and-tech",
      slug: "energy-and-tech",
      nav: "Enerji & Teknoloji",
      title: "Enerji & Teknoloji Ağacı" + SUFFIX,
      description:
        "Enerji, Swarm MMO'nun güneşlerden ve üslerden kazanılan araştırma parasıdır. Tek bir ağaçta sonda teknolojilerine, üs teknolojilerine ve alan etkilerine harca.",
      heading: "Enerji & Teknoloji Ağacı",
      body: `
<h2>Enerji</h2>
<p>Enerjinin başlıca kaynağı güneşlerdir: sahip olduğun her güneş bakiyene <b>dakikada 1 enerji</b> ekler, bakiye <b>Teknoloji</b> panelinde görünür. Bir galaksinin <a href="/tr/wiki/black-holes">kara deliğini</a> çökertmek doğrudan enerji ödemez; bunun yerine o hızı güneş başına kalıcı olarak bir artırır (bkz. <a href="/tr/wiki/prestige">Prestij</a>). Enerji klan içinde hiç paylaşılmaz.</p>
<p>Enerji modülü olan bir <a href="/tr/wiki/bases">üs</a> enerjinin diğer kaynağıdır: beslendiği sürece prestij oranı yerine dakikada sabit bir oran öder. <b>Arıtma</b> üslerinin ödediğini artırır.</p>
<h2>Ağaç</h2>
<p><b>Teknoloji</b> paneli, İnşa'dan başlayan tek bir ağaçtır. Ondan dört zincir ayrılır; her zincir iki sonda teknolojisi ve ardından bir üs teknolojisi içerir. Ağacın derininde her üs teknolojisi sekiz <b>alan etkisi</b> ve üs modül hatlarının sonraki basamaklarını açar. Her teknoloji <b>${b.maxTechLevel}. seviyeye</b> kadar çıkar ve hepsine sahip olabilirsin: hiçbiri bir diğerini dışlamaz. Ağacı taşımak için sürükle; sıkıştırma, Ctrl + tekerlek veya - ve + düğmeleri yakınlaştırır. Tekerlek tek başına sayfayı kaydırır.</p>
<table>
<thead><tr><th>İlk sonda teknolojisi</th><th>İkinci sonda teknolojisi</th><th>Üs teknolojisi</th></tr></thead>
<tbody>
<tr><td>Dönüşüm</td><td>Terraform</td><td>Arıtma</td></tr>
<tr><td>Saldırı</td><td>Kurtarma</td><td>Bombardıman</td></tr>
<tr><td>Savunma</td><td>Dayanıklılık</td><td>Surlar</td></tr>
<tr><td>Hız</td><td>Seyrüsefer</td><td>Ekspres</td></tr>
</tbody>
</table>
<p>Bir teknolojinin ilk seviyesi, üst teknolojisinin belirli bir en düşük seviyesini ister. Her zincirin ilk teknolojisi <b>İnşa ${b.techNeedStart}</b> ister, zincirdeki her sonraki teknoloji bir öncekinde <b>${b.techNeedStep}. seviye</b> ister, bir alan etkisi ise bağlı olduğu teknolojide <b>${b.techNeedField}. seviye</b> ister: yardımcı etkide zincirin ikinci sonda teknolojisi, engelleyici etkide üs teknolojisi. Bir seviyeye sahip olduktan sonra, başka ne harcarsan harca teknoloji açık kalır.</p>
<h2>Sonda teknolojileri</h2>
<p>Sonda teknolojileri, nerede olurlarsa olsunlar tüm gezegenlerin ve sürülerin üzerinde işler. Bir güneşin ya da üssün yarıçapının rolü yoktur ve bir müttefikin güneşi ya da üssü sana hiçbir şey vermez. Değerler küçüktür: Hız, İnşa, Savunma ve Saldırı ${b.maxTechLevel}. seviyede &times;${b.techMaxMult.velocity} değerine ulaşır, diğerleri %${b.techMaxPct.toughness}. Üsler ve güneşler, iki tarafta da, sonda teknolojisi olmadan savaşır.</p>
<h2>Teknoloji yükseltmeleri</h2>
<p>Dokuz sonda teknolojisi, her biri <b>${b.maxTechLevel}. seviyeye</b> kadar. Haritanın her yerinde tüm gezegenlerine ve sürülerine işler; bir güneşin ya da üssün yarıçapına gerek yoktur.</p>
<ul>
<li><b>Hız (+%${b.techVelocityPct}/sv):</b> sürülerin, gezegenden ya da güneşten fırlatılmış olsun, daha hızlı gider.</li>
<li><b>İnşa (+%${b.techConstructionPct}/sv):</b> gezegenlerin daha hızlı sonda üretir.</li>
<li><b>Savunma (+%${b.techDefencePct}/sv):</b> gezegenin saldırıya uğradığında garnizonu daha fazla sayılır. Saldıranın <a href="/tr/wiki/attacking">gönderme kadranı</a> senin seviyeni okuyup yükselen eşiği işaretler, yani bu sana sürpriz değil sonda kazandırır.</li>
<li><b>Saldırı (+%${b.techAssaultPct}/sv):</b> sürün bir gezegene ya da göktaşına saldırdığında sondalar daha fazla sayılır. Aynı <a href="/tr/wiki/attacking">gönderme kadranı</a> senin seviyeni okuyup düşen eşiği işaretler. Aynı seviyedeki Saldırı ve Savunma birbirini tam olarak götürür. Bir güneşin garnizonu hiçbir teknoloji okumadan çarpışır, ne seninki ne onunki, bu yüzden onu almak her zaman tam garnizonundan daha fazlasını ister.</li>
<li><b>Dayanıklılık (%${b.techToughnessPct}/sv):</b> gezegenin bir saldırıyı püskürttüğünde kaybedeceği sondaların o kadarı sağ kalır. Ayrı ayrı gelen bir sürü dalgasına karşı bu birikir.</li>
<li><b>Kurtarma (%${b.techSalvagePct}/sv):</b> sürün bir gezegeni aldığında, garnizonu kırmak için harcadığı sondaların o kadarı yeni garnizona katılır. Saldıranın Dayanıklılığı; sen saldırıya uğradığında değil, her ele geçirmede işler.</li>
<li><b>Seyrüsefer (%${b.techNavigationPct}/sv):</b> sürülerin başka bir galaksiye geçerken o kadar az kaybeder. Koruma süresindeki bir galaksi pahalı değil kapalıdır, hiçbir seviye onu açmaz.</li>
<li><b>Terraform (%${b.techTerraformingPct}/sv):</b> gezegenlerin bir sonraki seviyesi için o kadar az öder, yani ${b.maxTechLevel}. seviyede 1. seviye bir gezegen ${b.upgradeToLevel2} yerine ${b.upgradeToLevel2AtMaxTerraforming} sondaya gelir. Otomasyonlar da indirimli fiyatı bekler.</li>
<li><b>Dönüşüm (%${b.techConversionPct}/sv):</b> süper sondaların dönüşüm maliyeti düşer, yani ${b.maxTechLevel}. seviyede bir tanesi ${b.superProbeCost} yerine ${b.superProbeCostAtMaxConversion} sondaya gelir. Otomasyonlar tam fiyatı öder.</li>
</ul>
<h2>Üs teknolojileri</h2>
<p>Her zincirin son teknolojisi yalnızca üslerinde işler ve her seviyede %${b.techRefiningPct} ekler, ${b.maxTechLevel}. seviyede &times;${b.techMaxMult.refining}.</p>
<ul>
<li><b>Arıtma:</b> üslerin o kadar daha fazla enerji öder.</li>
<li><b>Bombardıman:</b> üslerinden fırlatılan sürüler savaşta daha fazla sayılır.</li>
<li><b>Surlar:</b> üs garnizonların savunurken, Savunma hattının çarpanının üstüne, daha fazla sayılır.</li>
<li><b>Ekspres:</b> üslerinden fırlatılan sürüler daha hızlı uçar.</li>
</ul>
<h2>Alan etkileri</h2>
<p>Bir alan etkisi senin bir <a href="/tr/wiki/bases">üssünde</a> kurulur ve onun yarıçapı içinde işler. Beslenen, Yarıçap basamağı olan bir üs, yeterli boş yuva (yardımcı için ${b.fieldHelperSlots}, engelleyici için ${b.fieldHinderSlots}) ve o alan etkisinin en az 1. seviyesi gerekir. Kalıcıdır. Yarıçap, Yarıçap basamağının ulaştığı kadardır: ${b.radiusStepRadius[0]}, ${b.radiusStepRadius[1]} ya da ${b.radiusStepRadius[2]} ızgara birimi.</p>
<p>Yardımcı, kendi gezegenlerin ve sürülerin üzerinde işler. Engelleyici, sen ya da klan müttefiklerin olmayan oyuncuların üzerinde işler; sahipsiz cisimler hiçbir zaman etkilenmez. Habitat, Hazırlık, Sığınak ve Hızlandırıcı yardımcılardır; Sifon, Gedik, Kalkan ve Engelleyici bunlara karşılık gelen engelleyicilerdir.</p>
<table>
<thead><tr><th>Alan etkisi</th><th>Gerekir</th><th>Yarıçap içinde</th></tr></thead>
<tbody>
<tr><td>Habitat</td><td>Terraform ${b.techNeedField}</td><td>Gezegenlerin daha çok üretir</td></tr>
<tr><td>Sifon</td><td>Arıtma ${b.techNeedField}</td><td>Düşman gezegenleri daha az üretir</td></tr>
<tr><td>Hazırlık</td><td>Kurtarma ${b.techNeedField}</td><td>Oradan fırlattığın sürüler daha sert saldırır</td></tr>
<tr><td>Gedik</td><td>Bombardıman ${b.techNeedField}</td><td>Sen ya da klan müttefiklerin saldırdığında düşman garnizonları daha az savunur</td></tr>
<tr><td>Sığınak</td><td>Dayanıklılık ${b.techNeedField}</td><td>Gezegenlerin daha iyi savunur</td></tr>
<tr><td>Kalkan</td><td>Surlar ${b.techNeedField}</td><td>Oraya inen düşman sürüleri daha az saldırır</td></tr>
<tr><td>Hızlandırıcı</td><td>Seyrüsefer ${b.techNeedField}</td><td>Oradan fırlattığın sürüler daha hızlı uçar</td></tr>
<tr><td>Engelleyici</td><td>Ekspres ${b.techNeedField}</td><td>Orada bir cismi hedefleyen düşman sürüleri daha yavaş uçar</td></tr>
</tbody>
</table>
<p>Tek bir üs, alan etkisinin her seviyesi için +%${b.fieldEffectPct} verir, yani ${b.maxTechLevel}. seviyede &times;${b.fieldEffectMax}; bir engelleyici aynı değere böler. Seviye, sahibinin seviyesidir. Uykudaki ya da sahipsiz bir üs hiçbir şey yapmaz.</p>
<p>Birkaç üsünün yarıçapı örtüştüğünde en güçlüsü tam sayılır ve her sonraki üs bir öncekinin %${b.fieldStackNextPct}'ini ekler: ikincisi bonusunun %${b.fieldStackNextPct}'ini, üçüncüsü %${b.fieldStackThirdPct}'ini ve böyle devam eder. Bir yığın hiçbir zaman en iyi üssünün ${b.fieldStackLimit} katından fazlasına çıkmaz. Aynı noktadaki eşit güçte bir yardımcı ile bir engelleyici birbirini götürür.</p>
<h2>Birleşik sınır</h2>
<p>Üretim, saldırı, savunma ve sürü hızı, sonda teknolojilerinden ve alan etkilerinden birlikte bir çarpan alır. Bu çarpım <b>&times;${b.techCapLo} ile &times;${b.techCapHi}</b> arasında tutulur. Savunma hattının garnizon çarpanı ve üs teknolojileri bunun dışında kalır.</p>
<h2>Bir seviye ne tutar</h2>
<p>Bir teknoloji seviyesi, satın aldığın <b>seviyenin karesinin ${b.techCostPerLevel} katı</b> enerji tutar, bunun da ağaçtaki yerine göre belirlenen bir çarpanla çarpılmış hali ödenir. &times;1 için bu, 1. seviyeye ${b.techCostLevel1}, 2. seviyeye ${b.techCostLevel2}, 3. seviyeye ${b.techCostLevel3}, 5. seviyeye ${b.techCostLevel5} ve ${b.maxTechLevel}. seviyeye ${b.techCostMaxLevel} eder.</p>
<table>
<thead><tr><th>Teknoloji</th><th>Çarpan</th><th>1. seviye</th></tr></thead>
<tbody>
<tr><td>İnşa</td><td>&times;${b.techTierCost[0].mult}</td><td>${b.techTierCost[0].level1}</td></tr>
<tr><td>Dönüşüm, Saldırı, Savunma, Hız</td><td>&times;${b.techTierCost[1].mult}</td><td>${b.techTierCost[1].level1}</td></tr>
<tr><td>Terraform, Kurtarma, Dayanıklılık, Seyrüsefer</td><td>&times;${b.techTierCost[2].mult}</td><td>${b.techTierCost[2].level1}</td></tr>
<tr><td>Arıtma, Bombardıman, Surlar, Ekspres</td><td>&times;${b.techTierCost[3].mult}</td><td>${b.techTierCost[3].level1}</td></tr>
<tr><td>Habitat, Hazırlık, Sığınak, Hızlandırıcı</td><td>&times;${b.techTierCost[4].mult}</td><td>${b.techTierCost[4].level1}</td></tr>
<tr><td>Sifon, Gedik, Kalkan, Engelleyici</td><td>&times;${b.techTierCost[5].mult}</td><td>${b.techTierCost[5].level1}</td></tr>
</tbody>
</table>
<p>İnşa teknolojisini ${b.techNeedStart}. seviyeye çıkarmak toplam ${b.techCostConstructionToStart} enerji tutar, Rafineri'yi açan Dönüşüm ${b.techNeedStart} de eklenince toplam ${b.techCostRefineryPath} olur. &times;1 çarpanlı bir teknolojiyi ${b.maxTechLevel}. seviyeye çıkarmak ${b.techRunTotal}, bütün ağaç ise ${b.techTreeTotal} tutar; yani ağacın derin ucu birkaç çökertmesi olan oyuncular için uzun vadeli bir hedeftir. Bu, sondayla ödenen <a href="/tr/wiki/planets">gezegen</a> yükseltme maliyetinden ayrıdır.</p>
<h2>Araştırma sırası</h2>
<p><a href="/tr/wiki/command-center">Komuta Merkezi</a> kiralıkken <b>Teknoloji</b> paneli senin yerine seviye satın alabilir. Bir teknolojinin ayrıntılarındaki <b>Sıraya ekle</b>, onun sonraki seviyesini sıranın sonuna koyar. Her kayıt bir seviyedir, aynı teknoloji birkaç kez sıraya alınabilir ve sıra en fazla <b>${b.researchQueueMax}</b> seviye alır. Hâlâ kilitli bir teknoloji, daha önceki bir kayıt onu açıyorsa sıraya alınabilir.</p>
<p>Kayıtlar kesinlikle sırayla, seviyenin normal fiyatından satın alınır. İlk kayıt, onun için enerjin olana kadar bekler ve arkasındaki hiçbir kayıt onu geçemez. Satın alma dakikada bir, güneşler enerjilerini ödediğinde olur; sırayı değiştirdiğinde ilk kayıt karşılanabiliyorsa hemen olur. Kayıtlar yukarı ya da aşağı taşınabilir, kaldırılabilir veya hepsi birden temizlenebilir. Sıranın satın aldığı her seviye, Kayıtlar paneline Komuta Merkezi türüyle bir satır yazar.</p>
<p>Komuta Merkezi kirası bittiği sürece sıra duraklar ve kayıtlarını korur; yeniden kiraladığında devam eder, temizlemek için kira gerekmez. Teknoloji ağacını sıfırlamak ya da bir teknolojiyi iade etmek sırayı temizler.</p>
<h2>Ağaçtaki üs modülleri</h2>
<p>Üs modül hatlarının basamakları aynı ağaçta, ücretsiz olarak, teknoloji seviyelerine ulaşıldıkça açılır: bir hattın ilk basamağı zincirinin ilk teknolojisinin ${b.techNeedStart}. seviyesinde, ikincisi ikinci teknolojinin ${b.techNeedStep}. seviyesinde, üçüncüsü üs teknolojisinin ${b.techNeedThird}. seviyesinde. Tam liste <a href="/tr/wiki/bases">Üsler</a> sayfasındadır. Bir modül, yalnızca sahibi onu açan seviyeye ulaşmışken çalışır.</p>`,
      related: ["suns", "prestige", "black-holes", "cosmetics"],
    },
    {
      page: "clans",
      slug: "clans",
      nav: "Klanlar",
      title: "Klanlar & İttifaklar" + SUFFIX,
      description:
        "Swarm MMO'da bir klan kur ya da katıl. Üyeler müttefiktir: gezegenlerine saldırmaz, takviye edersin. Güneşleri galaksi çökertmesine sayılır.",
      heading: "Klanlar",
      body: `
<p>Klan panelinden bir klan kur ya da başka bir oyuncunun davetini kabul et. Klan kurmak ya da bir klana katılmak doğrulanmış bir e-posta gerektirir; misafir hesabı yetmez. Klan üyeleri <b>müttefik</b> sayılır, yani gezegenlerine gönderilen sürüler saldırmak yerine takviye eder. Aynı anda yalnızca tek bir klanda olabilirsin. Bir klan kurucu dâhil en fazla <b>${b.clanMaxMembers} üye</b> alır, adı en fazla ${b.clanNameMax} karakter olabilir; iki klan, büyük küçük harf fark etmeksizin aynı adı taşıyamaz. Davetler sınıra sayılmaz, ama klan dolunca birini kabul etmek başarısız olur. Kurucu ve atadığı liderler davet gönderebilir ve geri çekebilir; üyeleri atmak, rolleri değiştirmek ve klanı feshetmek yalnızca kurucunun elindedir, kurucu da klanı feshetmeden ayrılamaz. Bir klandan ayrılmak, bir üyeyi atmak ve klanı feshetmek artık önce onay ister; feshetmek ayrıca <b>Bunun geri alınamayacağını anlıyorum</b> kutusunun işaretlenmesini de gerektirir. Klan sohbeti klan panelinde, klanın adının altında yer alır ve yalnızca bir klandayken görünür.</p>
<p>Enerji ortak havuzda toplanmaz. Bakiyen, <a href="/tr/wiki/energy-and-tech">teknoloji seviyelerin</a> ve prestijin katılırken ya da ayrılırken kendi hesabında kalır; katılmak sana enerji kazandırmaz. Bir müttefikin seviyeleri sana asla uygulanmaz. Klanın değiştirdiği şey üslerinin nereye gönderebileceğidir: bir üs aktarması bir klan müttefikinin üssünü hedefleyebilir ve engelleyici alan etkilerin müttefik gezegenlere ve sürülere dokunmaz.</p>
<p>Bir galaksinin <a href="/tr/wiki/black-holes">kara deliğini</a> çökertmek içindeki güneşlerin <b>%${b.collapseSunControlPct} kadarını</b> tutmayı gerektirir ve klan arkadaşlarının tuttuğu güneşler de buna sayılır. Bir klan bir galaksiyi tek oyuncudan çok daha hızlı alabilir; çekişmeli bir galaksiyi başka türlü almak zordur.</p>
<p>Bir çökertmenin verdiği <a href="/tr/wiki/prestige">prestij</a> seviyesi, o galakside güneşi olan her üyeye gider, ayrıca kara deliği elinde tutan üyeye de gider. Orada hiçbir şeyi olmayan bir üye hiçbir şey kazanmaz, bu yüzden hepsinin güneşlerini tek bir üyede toplamak yerine kendi güneşini almaya değer.</p>
<p>Bir klan üyesi, kendisinin olsun olmasın, herhangi bir gezegene, güneşe, üsse ya da kara deliğe bir <b>işaret</b> koyabilir: Saldır, Savun ya da Besle. İşaret, o cisim üzerinde etiketiyle renkli bir bayrak olarak klanın her üyesine, her yakınlaştırma düzeyinde görünür ve ${b.clanMarkerMinutes} dakika durur. Bir cisim klan başına bir işaret taşır, yenisi eskisinin yerini alır. Her üyenin aynı anda ${b.clanMarkerMax} işareti olabilir; kendi işaretini değiştirmek bu sayıya girmez. Kendi işaretlerini kendin kaldırırsın, klan lideri ise herhangi birini kaldırabilir. Diğer üyeler bir işaret konunca günlük kaydı ve bildirim alır, klan paneli etkin işaretleri listeler. Klan dışındaki oyuncular hiçbir şey görmez.</p>
<p>Bir gezegenin aktarma otomasyonu herhangi bir üsse, bir klan müttefikininkine de, yönlendirilebilir.</p>
<p>Klanlar <b>saldırmazlık paktları</b> imzalayabilir; bunlar klan panelindeki <b>Saldırmazlık paktları</b> bölümünden yönetilir. Kurucu ve liderler adını yazarak başka bir klana pakt önerebilir, kendi klanına yapılan bir teklifi kabul edebilir, bir teklifi reddedebilir ya da geri çekebilir ve bir paktı iptal edebilir. Bir pakt yürürlükteyken iki klanın üyeleri birbirlerinin gezegenlerine, güneşlerine, üslerine, göktaşlarına ya da kara deliklerine sonda gönderemez; ne saldırmak için ne takviye için. Harita böyle bir gönderimi bir bildirimle reddeder, pakt ortağının bir cismini hedefleyen aktarmalar kaldırılır. Pakt ortağının elindeki bir cisme ulaşan bir sürü, örneğin sürü uçarken hedef el değiştirdiği için, kaybolur ve iki oyuncu da bir kayıt girdisi alır. Klanlardan birinin diğerinin bir cismine giden bir sürüsü varken pakt önerilemez ya da kabul edilemez. Pakta hâlâ bağlı olan eski üyelerin gönderdiği ve onlara giden sürüler de buna dahildir; böylece yeni bir pakt uçuştaki bir sürüyü asla yok etmez. Komuta Merkezi de bu hedefleri atlar. Teklifler yalnızca teklifi alan klanın günlüğüne yazılır.</p>
<p>İki klandan biri paktı istediği zaman iptal edebilir, ama pakt iptalden sonra ${b.clanNapNoticeHours} saat boyunca iki klanı da bağlamaya devam eder. Bu saatlerde klanlardan biri paktı yenilemeyi önerebilir, diğeri kabul ederse pakt geri gelir. Bir klana katıldığında paktlarının kapsamına hemen girersin. Seninle bu paktların kapsadığı biri arasında herhangi bir yönde sürü uçarken klana katılamazsın; iptal süreci süren paktlar ve ayrıldıktan sonra hâlâ bağlı olan eski üyeler de buna dahildir. Diğer saldırılar engel olmaz ve katılım reddedilirse davet geçerli kalır. Bir klandan ayrılan, atılan ya da klanı dağıtılan oyuncu o klanın paktlarına iki yönde de ${b.clanNapNoticeHours} saat boyunca, pakt daha önce biterse o zamana kadar, bağlı kalır. Klana yeniden katılmak bunu silmez. Pakt klanları müttefik yapmaz: alan etkileri, çöküşte güneş denetimi ve Warp Kapıları değişmez, yalnızca saldırmak ve takviye etmek engellenir. Bir klan dağıtılırsa diğer klanın günlüğüne hemen kayıt düşer.</p>`,
      related: ["black-holes", "prestige", "strategy", "energy-and-tech", "notifications"],
    },
    {
      page: "strategy",
      slug: "strategy",
      nav: "Strateji & Haritalar",
      title: "Çoklu Seçim & Haritayı Okuma" + SUFFIX,
      description:
        "Çoklu seçimle çok sayıda gezegeni tek seferde yönet; Swarm MMO'da tehditleri görmek için haritanın renklerini, çizgilerini ve sayaçlarını oku.",
      heading: "Strateji & Haritalar",
      body: `
<h2>Çoklu seçim</h2>
<p>Gezegenlerinden birkaçını aynı anda yönetebilirsin. Seçim kurmanın iki yolu var:</p>
<ul>
<li>Gezegenlerinden, güneşlerinden, kara deliklerinden ya da üslerinden birine tıkla ve <b>Seç</b>'i kullan, sonra başkalarında tekrarla.</li>
<li>Sağ alt köşedeki <b>Seç</b>'i aç (ya da <b>B</b>'ye bas) ve gezegenlerinin üzerinden sürükle. Bir çubukta "Seçmek için gezegenlerinin üzerinden sürükle" yazar; kutu seçimi değiştirir, çubuktaki <b>Seçime ekle</b> anahtarı ya da klavyede Shift ise seçimi genişletir. <b>Tamam</b> ya da Seç düğmesi modu kapatır. <b>Ctrl ile sürüklemek</b> modu açmadan kutu çizer. Kutu önce kendi gezegenlerini seçer; içlerinde hiç yoksa güneşlerini, onlardan da yoksa kara deliklerini seçer. Üsleri hiçbir zaman seçmez.</li>
</ul>
<p>Haritanın altındaki gösterge kaç tanesinin seçili olduğunu gösterir; <b>Temizle</b> seçimi boşaltır, boş alana çift tıklamak ya da <b>Escape</b>'e basmak da aynısını yapar. Seçim aktifken bir cismin üzerine gelmek, seçili her kaynaktan ona bir çizgi çizer ve neyin varacağını, ne kadar süreceğini yazar.</p>
<p><b>Bütün</b> seçili gezegenlerden ya da güneşlerden aynı anda saldırmak için bir gezegene ya da bir güneşe tıkla. Seçtiğin yüzde her birinden gönderilir. Bunun yerine bütün grup için <b>saldırı otomasyonu</b> kurmak istersen kadranda <b>Tekrarla</b>'ya bas. Üsler seçiliyken bir güneşe, kara deliğe ya da müttefik bir kapıya tıklamak onlar için gönderme kadranını açar. Seçim gönderdikten sonra da kalır, böylece hemen bir sonraki hedefi seçip yeniden saldırabilirsin. Bir gezegenden ${b.attackThresholdMin} sondadan, bir güneşten kara deliğe ${b.thresholdMin} süper sondadan ya da başka bir güneşe ${b.sunSmallSendThreshold} süper sondadan az olan bir gönderim küçük sürüdür. Çarktan, aynı anda birkaç cisimden ya da Komuta Merkezi'nden gönderdiğin her küçük sürü, ${b.smallSwarmAllowance} büyüklüğündeki bir hakkın bir puanını kullanır; bu hak saniyede ${b.smallSwarmRegenPerSec} yenilenir. Hak bitince kalan küçük sürüler oldukları yerde kalır, gönderimin geri kalanı yola çıkar. Daha büyük sürüler ve zaten yoldaki bir sürüye katılmak bu hakkı hiç kullanmaz. Hakkın tek başına bitmesi hesabını duraklatmaz, ama küçük sürüler geri tutulurken tekrar tekrar göndermek duraklatır. Elle yapılan ve küçük sürüsü geri tutulan her saniye (Komuta Merkezi sayılmaz) ${b.heldSendBurst} büyüklüğündeki ikinci hakkın bir puanını kullanır; bu hak ${b.heldSendRegenSec} saniyede bir puan yenilenir. Aynı saniyedeki birkaç gönderim bir kez sayılır, bu yüzden geri tutulan gönderimler arasında birkaç saniye beklemek hiç duraklama doğurmaz.</p>
<p>Göstergenin düğmeleri seçimin tamamı için işler. Gezegenler için: <b>Yükselt</b> parası yeten her birinin seviyesini artırır ve <b>Oto-yükselt</b> yükseltme otomasyonunu açıp kapatır. <b>OtoKapat</b> seçili gezegenlerin saldırı otomasyonlarını ya da seçili güneşlerin aktarmalarını temizler. Aynı anda yalnızca bir tür seçilidir: bir gezegen, güneş ya da kara delik seçmek diğer ikisini seçimden çıkarır.</p>
<h2>Yakınlaştırma kademeleri</h2>
<p>Uzaklaştırmak ayrıntıyı üç adımda azaltır. Önce her cisim şeklini koruyan bir işarete küçülür: gezegen için bir nokta, güneş için bir eşkenar dörtgen, üs için bir altıgen, göktaşı için küçük bir üçgen, kara delik için renkli halkalı siyah bir disk. Boşta duran gezegenlerin içi boş çizilir. Daha uzakta yalnızca güneşler, kara delikler ve göktaşları çizilir, böylece bir galaksi nokta kümesi gibi okunur. En uzakta bir galaksi, kara deliğini kim tutuyorsa onun renginde tek bir disktir, kara delik hâlâ sahipsizse gri. Çökertilmiş bir galaksi geriye boş bir ızgara parçası bırakır. Kara deliğin geri sayımı diskin ortasına geçer. Aralarında uçan bir sürü olduğu sürece, bir ok bir galaksiden başka bir galaksiyi ya da bir galaksiden herhangi bir galaksinin dışındaki bir üssü gösterir. Gönderenin renginde çizilir ve aşağıdaki sürü çizgileri gibi katmanlanır: sana ya da klanına yönelik saldırılar en güçlüsüdür, diğer oyuncular arasındaki savaşlar soluk. Aynı yol üzerinden sürü gönderen iki oyuncunun her birinin kendi oku olur. Sürüler iki yönde de uçuyorsa yan yana iki ok bulunur, her yön için bir tane. Sürülerin ne taşıdığını ya da kaç tane olduğunu göstermez; sürüler kalkıp indikten kısa bir süre sonra belirir ve kaybolur.</p>
<h2>Bir galaksiyi elde tutmak</h2>
<p>Elde tutmayı düşündüğün bir galaksi, ${b.instabilityDays}. günden itibaren kara deliğinde bir garnizon ister; bu, ödüllü bir çökertmenin istediği aynı stoktur (bkz. <a href="/tr/wiki/black-holes">Kara Delikler</a>).</p>
<p>Dışarıdan ulaşabileceğin, içinde hâlâ yer olan en az bir galaksi her zaman vardır, yani yerleşik bir oyuncunun hedef bulmak için bir sınırın açılmasını beklemesi gerekmez (bkz. <a href="/tr/wiki/attacking">Saldırı &amp; Ele Geçirme</a>).</p>
<h2>Harita</h2>
<p>Tek bir harita vardır. Cisimler sahibinin rengine boyanır. <b>Hesap</b> panelinde <b>Renk görüşü</b> ayarının yanındaki <b>Haritayı ilişkiye göre renklendir</b> seçeneği bunları ilişkiye göre yeniden renklendirir: sen mavi, klanın yeşil, diğer herkes kırmızı. Her yakınlıkta geçerlidir. <b>Renk görüşü</b> ayarı bu renkleri kırmızı-yeşil ya da mavi-sarı renk körlüğü için bir paletle, ya da yüksek kontrastla değiştirir.</p>
<p>Uzaklaştırılmışken sürü çizgileri, <b>Çizgiler</b> <b>Gizli</b>'ye ayarlı değilse çizilir ve seni ne kadar ilgilendirdiklerine göre katmanlanır: sana ya da klanına yönelik saldırılar en güçlüsüdür ve ok başıyla biter, sonra kendi saldırıların ok başıyla, sonra ikmalin, sonra otomasyonlar (soluk, ortasında yön oku, yalnızca <b>Çizgiler</b> onları gösteriyorsa) ve diğer oyuncular arasındaki savaşlar soluk, ince çizgiler olarak gelir.</p>
<p>Sağ alt köşedeki iki düğme, gösterecek bir şeyleri olduğunda belirir. Sayıyla birlikte <b>Saldırı</b>, kamerayı senin ya da klanının saldırı altındaki bir sonraki cismine götürür, en yakın olan önce; üzerine gelince ilk saldırının ne zaman vardığını gösterir. Sayıyla birlikte <b>Boşta</b>, kamerayı yapacak işi olmayan bir sonraki gezegenine götürür. Her tıklama listedeki bir sonrakine geçer, sayı sıfırken düğme gizlenir.</p>
<p>Sağ alt köşedeki, her yakınlıkta görünen <b>Çizgiler</b> düğmesi <b>Çizgiler</b>, <b>Sürüler</b> ve <b>Gizli</b> arasında döner. <b>Sürüler</b> otomasyon çizgilerini (kalıcı saldırılar ve güneş aktarmaları) gizler, ama yoldaki sürülerin çizgilerini bırakır. <b>Gizli</b> sana yönelik saldırıların çizgileri dahil bütün çizgileri kaldırır; yoldaki bir sürü bunun dışında yalnızca hareket eden noktalar ve sonda sayısı olarak görünür. Saldırı altındaki cisimlerin geri sayım halkaları her modda kalır. Seçim tarayıcında saklanır.</p>
<h2>Odak paneli</h2>
<p>Navigasyonda Topraklar altındaki Odak, kamerayı doğrudan ortalamak yerine bir panel açar. <b>Hızlı odak</b>, düğmenin eskiden yaptığını yapar: en büyük varlığına ortala, en ağırı kara delik, ardından güneş ya da üs (ikisi de süper sonda tutar), ardından gezegen ya da göktaşı, aksi hâlde en çok sondası olan.</p>
<p>Kendi giden saldırıların kırmızı değil, senin renginle çizilir.</p>
<p>Altında, sekmeler sahip olduğun her gezegeni, güneşi, kara deliği ve üsü, elinde tuttuğun her göktaşını, ve içinde bulunduğun her sonda hareketini listeler: gönderdiğin saldırılar ve takviyeler, kendi gezegenlerin arasında hareket eden sondalar, ve başkasından gelen destek ya da saldırılar. Bir cisme tıklamak kamerayı onun üzerine ortalar; bir harekete tıklamak, sondaları yol üzerinde nerede olurlarsa olsunlar, o anki konumlarına ortalar.</p>
<p>Her cisim sekmesi id'ye ya da ada göre, seviye aralığına göre (gezegenler ve üsler), en az sonda sayısına göre, birden fazla galakside cismin olduğunda galaksiye göre, ve otomasyona göre süzülebilir: bir gezegen için otomatik yükseltme ya da otomatik saldırı, bir güneş için aktarma. <b>Filtreleri temizle</b> hepsini sıfırlar. Sütun başlıkları (id, seviye, sonda ve görünümün ortasına uzaklık) listeyi sıralar; sıralı olana yeniden basmak sırayı ters çevirir. Listenin üstündeki bir satır kaç cismin eşleştiğini bildirir, örneğin "40 gezegenden 12'si". Filtre ve sıralama, paneli bir daha açtığında yerinde kalır. Her satırda, o cisimyi çoklu seçimine ekleyen bir <b>Seç</b> kutusu vardır; bir türü seçmek başka türden bir seçimi bırakır. Başlık satırındaki kutu, geçerli filtrelere uyan tüm cisimleri her sayfada seçer; yeniden basınca hepsinin seçimini kaldırır, yalnızca bazıları seçiliyse kısmi bir işaret gösterir.</p>
<p>Her gezegen, güneş, kara delik ve üs satırında id'nin solunda bir yıldız düğmesi var. Basınca cisim yıldızlanır, tekrar basınca yıldız kalkar; filtrelerdeki <b>Yalnızca yıldızlılar</b> yalnızca yıldızlı olanları bırakır. Yıldızlar hesabında saklanır ve yalnızca sen görürsün. Meteorlar yıldızlanamaz.</p>`,
      related: ["controls", "automation", "attacking"],
    },
    {
      page: "automation",
      slug: "automation",
      nav: "Otomasyon",
      title: "Otomasyon: Saldırı ve Yükseltmeler" + SUFFIX,
      description:
        "Swarm MMO'da neler otomatikleştirilir: saldırılar, güneş ve üs takviyeleri ve gezegen yükseltmeleri. Oyun kapalıyken bile sunucuda çalışır.",
      heading: "Otomasyon",
      body: `
<p>Otomasyonlar sunucuda çalışır, yani oyun kapalıyken de iş görürler.</p>
<p>Kaydedilmiş bir <a href="/tr/wiki/command-center">Komuta Merkezi</a> sorgusu da zamanlanarak ya da bir olay üzerine kendi kendine çalışabilir.</p>
<h2>Saldırı otomasyonu</h2>
<p>Bir gezegen, seçtiğin bir eşiğe her ulaştığında stoğunu bir hedefe gönderir; eşik <b>${b.thresholdMin} ila ${b.thresholdMax} sonda</b> arasındadır. Belirleyebileceğin en düşük eşik, gezegenin kendi seviyesiyle yükselir ve ${b.maxPlanetLevel}. seviyede <b>${b.thresholdMinAtMaxLevel}</b> değerine ulaşır. Sürüklerken BOŞLUK tuşunu basılı tutarak ya da halka menüden kur: <b>Tekrarla</b>'ya bas, kadranın gönder düğmesi <b>Ayarla</b>'ya döner. Eşiği nişanlamak için çentiği sürükle, sonra uygulamak için Ayarla'ya bas; kadranın seni açtığı varsayılan eşik de dâhil.</p>
<p>Bir güneşe yöneltildiğinde sondalar, her gönderimde olduğu gibi varışta süper sondaya dönüşür. Galaksi sınırını geçtiğinde aktarım her tetiklemede bedeli öder; bu, tabanı sınırın açıldığı ilk günde <b>${b.thresholdMinFirstDayOpen}</b> değerine kadar çıkarır.</p>
<p>Bir <a href="/tr/wiki/meteorites">göktaşı</a> otomasyon hedefi olamaz, çünkü bir saat içinde süresi dolar.</p>
<p>Bir <a href="/tr/wiki/bases">üs</a> geçerli bir otomasyon hedefidir, bir müttefikinki de; onu beslemenin yolu budur.</p>
<p>Bir otomasyonu kapatmak onay ister; bu, zaten otomasyonu olan bir hedefte kadranın <b>Tekrarla</b> düğmesinden de, seçim araç çubuğunun <b>OtoKapat</b>'ından da geçerlidir.</p>
<h2>Güneş otomasyonu</h2>
<p>Bir güneş, seçtiğin bir eşiğe ulaştığında garnizonunu başka bir güneşe ya da bir kara deliğe iletir. Bir güneşe yöneltildiğinde kadran <b>${b.sunRelayThresholdMin} ila ${b.thresholdMax} süper sonda</b> arasında çalışır. Kadranın altında güneş, eline bir şey geçer geçmez iletir; takviyeyi cepheye böyle akıtırsın. Yukarısında ise garnizonu biriktirir ve tek seferde gönderir. Bir kara deliğe yöneltildiğinde kadran bunun yerine ${b.thresholdMin} değerinden başlar, çünkü süper sondalar varışta mega sondaya dönüşür.</p>
<p>Bir güneşten başka bir güneşe sürüklerken Boşluk tuşunu basılı tutmak, alabileceği en düşük eşiği ayarlar. Daha yükseğini seçmek için kadranın <b>Tekrarla</b>'sını ve <b>Ayarla</b>'sını kullan.</p>
<p>Bir aktarma en son tetiklemesinden <b>${b.automationMinFireIntervalSeconds} saniye</b> geçmeden yeniden tetiklenemez. Bir aktarmayı silip yeniden kurmak beklemeyi sıfırlamaz: bu süreden daha kısa süre önce tetiklenmiş olan, kalan süreyi yine bekler.</p>
<h2>Üs otomasyonu</h2>
<p>Beslenen her üs, garnizonunu bir eşiğe ulaştığında senin bir üssüne ya da bir klan müttefikinin üssüne iletebilir. Tersane gerekmez. Üssten hedef üsse sürükle, gönderme kadranında <b>Tekrarla</b>'ya, sonra <b>Ayarla</b>'ya bas. Ekspres bu sürülere uygulanır ve üs ele geçirildiğinde ya da hediye edildiğinde aktarma temizlenir. Bir üs aktarması bir güneşe ya da kara deliğe yöneltilemez.</p>
<h2>Yükseltme otomasyonu</h2>
<p>Bir gezegen yeterli sondası olur olmaz kendini yükseltir, böylece sen yokken de imparatorluğun büyümeye devam eder. Hiçbir zaman yükseltilemeyen bir göktaşında ayarlanamaz. Oto-yükselt açık bir gezegen, <b>C</b> tuşu basılı tek bir sürüklemeyle bir sonraki seviyesine tamamlanabilir; yükseltme, gezegenin kalanını üretmesini beklemek yerine varışta gerçekleşir.</p>
<p>Savunma yollaması (<b>G</b>), Oto-yükselt açık olan ya da ondan çıkan bir rölesi olan gezegene hiçbir şey yollamaz, çünkü ikisi de sondaları savunma yapamadan harcar. Önce bunu kapat.</p>
<p>Bir gezegen ${b.maxPlanetLevel}. seviyeye ulaştığında Oto-yükselt kendini kapatır: satın alınacak bir şey kalmaz.</p>
<p>Bir cisim ele geçirildiğinde üzerindeki otomasyon temizlenir. Yeni sahip kendi otomasyonunu kurar.</p>
<p>Bir pakt ortağının cismini hedefleyen aktarma, bir sonraki tetiklenişinde kaldırılır (bkz. <a href="/tr/wiki/clans">Klanlar</a>). Bir pakt ortağının cismine aktarma kurulamaz.</p>
<p>Bir moderatör bir oyuncunun tüm otomasyonlarını sıfırlayabilir (bkz. <a href="/tr/wiki/moderation">Moderasyon</a>).</p>
<h2>Araştırma sırası</h2>
<p><a href="/tr/wiki/command-center">Komuta Merkezi</a> kiralıkken teknoloji seviyeleri de otomatikleştirilebilir: en fazla <b>${b.researchQueueMax}</b> seviyelik bir sıra, oyun açık olsun olmasın sunucuda sırayla satın alınır. Bkz. <a href="/tr/wiki/energy-and-tech">Enerji ve teknoloji ağacı</a>.</p>
<h2>Eylem patlamaları kısıtlanır</h2>
<p>Sunucu, bir hesabın kısa aralıkla kaç eylem gönderebileceğini sınırlar. Normal oynayış sınıra hiç ulaşmaz, betikle üretilen trafik ulaşır. Sınırı aşarsan eylemler birkaç saniye reddedilir ve haritanın altında bir geri sayım belirir. Geri tutulan gönderimler için hak biterse tüm eylemler ayrı bir basamak dizisiyle duraklar: ${b.heldSendLockout1Secs} saniye, ${b.heldSendLockout2Minutes} dakika, ${b.heldSendLockout3Hours} saat, sonrasında her yenisi için ${b.heldSendLockout4Hours} saat. Bu ${b.heldSendDecayHours} saat içinde ${b.heldSendReportTrips} kez olursa hesap otomatik olarak moderatörlere bildirilir ve tarayıcı denetimini yeniden geçmesi istenir.</p>
<p>Bir grubu seçip üzerinde işlem yapmak tek bir eylem sayılır, cisim başına bir değil; Seç modunda yüz gezegen seçmek tek tıklama kadar tutar. Otomasyonlar hiçbir şeye mal olmaz.</p>
<h2>Tarayıcı denetimi</h2>
<p>Hesap açmak ve oyunda işlem yapmak, bunu bir tarayıcının yaptığına dair yakın zamanlı bir denetim gerektirir. Denetim arka planda çalışır ve normalde onu hiç görmezsin.</p>
<p>Arada bir tıklama ister. Ekranın ortasında bir kutu çıkar; onayla, oyun kaldığı yerden sürer.</p>
<p>Otomasyonlar ve üretim hiç denetlenmez. Bunlar sunucuda çalışır; son denetimin ne kadar eski olursa olsun, sen yokken bir gezegen kendini yükseltmeye ve bir aktarma ateşlemeye devam eder.</p>
<p>Bir betik engelleyici denetimin tamamlanmasını engelliyorsa işlemlerin reddedilir. challenges.cloudflare.com adresine izin ver ve sayfayı yenile.</p>`,
      related: ["planets", "strategy", "controls", "meteorites"],
    },
    {
      page: "controls",
      slug: "controls",
      nav: "Kontroller",
      title: "Kontroller, Klavye Kısayolları, Dokunma" + SUFFIX,
      description:
        "Swarm MMO kontrolleri: sondaları sürükleyerek gönder, 1-9 tuşuyla hızlı gönder, C ile tam yeterince gönder, G ile savun, B ile Seç modu, dokunma hareketleri.",
      heading: "Kontroller & Kısayollar",
      body: `
<p>Bir metin alanının dışındayken <b>?</b> tuşuna bas; oyun içinde başlığı <b>Klavye ve fare</b> olan aynı liste açılır. Oyun içindeki <b>Yardım</b> panelinin Klavye sekmesi de aynı listedir. İpucu kartı da ona bağlantı verir.</p>
<h2>Navigasyon ve Yardım</h2>
<p>Sol üstteki bir kaynak çubuğu kredilerini, tüm gezegenlerindeki sondaları ve bunların ürettiği <b>+N/dk</b>'yı, bir de sahip olduğun gezegenleri gösterir. Navigasyonda beş giriş vardır: <b>Topraklar</b> (Odak; eğitim bitince ayrıca Komuta Merkezi ve Teknoloji), <b>Kayıtlar</b>, <b>Sosyal</b> (Sohbet; eğitim bitince ayrıca Klan), <b>Sıralama</b> ve <b>Yardım</b>. Hesap ve eğitimden sonra Özelleştir avatarının arkasındadır. Bir panel, grubundaki diğer üyeleri üstte sekme olarak gösterir.</p>
<p>Dik tutulan bir telefonda kaynaklar ve sıradaki hedef üstte durur, navigasyon ise altta bir çubuktur; paneller alttan bir sayfa olarak açılır. Tutamacı ya da başlığı yukarı sürüklemek sayfayı tam boya genişletir, aşağı sürüklemek normal boya döndürür, daha aşağı sürüklemek kapatır. Tutamaca dokunmak tam boyu açıp kapatır. Yan tutulan bir telefonda navigasyon sağ kenar boyunca bir şerittir. Tablet ya da masaüstünde her şey üstte tek bir sırada durur ve paneller sağda bir sütunda açılır.</p>
<p><b>Yardım</b> Temeller, Dokunma ve Klavye sekmeli bir oyun içi panel açar; ayrıca bir <b>Turu tekrarla</b> düğmesi ve bu wiki'yi açan bir <b>Tam rehber</b> bağlantısı vardır.</p>
<h2>Fare ve klavye</h2>
<table>
<thead><tr><th>Girdi</th><th>Eylem</th></tr></thead>
<tbody>
<tr><td>Gezegeni sürükle</td><td>Bir hedefte bırakmak, onun üzerinde <a href="/tr/wiki/attacking">gönderme kadranını</a> açar. Gönder ya da Enter'a basana kadar hiçbir şey gönderilmez</td></tr>
<tr><td>Gönderme kadranı</td><td>Çentikte sürüklemek yalnızca nişan alır; kadran hedefi alan gönderimle açılır ve %25, %50, %75, %100'de ve tek bir gezegenden <a href="/tr/wiki/attacking">hedefi alan</a> gönderimde, ya da kendi gezegeninde bir sonraki seviyesi için gereken gönderimde kilitlenir. Çentiğin dışında bırakmak nişanı eski yerine döndürür</td></tr>
<tr><td>Gezegeni güneşe sürükle</td><td>Güneşe saldır (${b.superProbeCost} sonda = 1 süper sonda)</td></tr>
<tr><td>Gezegeni boş bir kareye sürükle</td><td><a href="/tr/wiki/bases">Üs</a> kur</td></tr>
<tr><td>Tersaneli üssü güneşe ya da kara deliğe sürükle</td><td>Bir güneşten olduğu gibi gönderme kadranını açar</td></tr>
<tr><td>Üssü dost bir üsse sürükle</td><td>Gönderma kadranını açar; <b>Tekrarla</b> düğmesi bir üs aktarması kurar. Tersane gerekmez</td></tr>
<tr><td>Üssü seç, güneşe, kara deliğe ya da dost üsse tıkla</td><td>Sürüklemeden gönderme kadranını açar</td></tr>
<tr><td>Teknoloji panelinde sürükle</td><td><a href="/tr/wiki/energy-and-tech">Teknoloji ağacını</a> taşır</td></tr>
<tr><td>Teknoloji panelinde Ctrl + tekerlek ya da yakınlaştırma düğmeleri</td><td>Teknoloji ağacını yakınlaştırır; <b>Sığdır</b> hepsini gösterir</td></tr>
<tr><td>1-9 basılı + sürükle</td><td>%10-%90 hızlı gönderim</td></tr>
<tr><td>0 basılı + sürükle</td><td>%100 hızlı gönderim</td></tr>
<tr><td>C basılı + sürükle</td><td>Kadranı açmadan, <a href="/tr/wiki/attacking">hedefi almaya</a> tam yetecek kadar, ya da kendi gezegeninde bir sonraki seviyesine tam yetecek kadar gönder</td></tr>
<tr><td>G basılı + sürükle</td><td>Saldırı altındaki kendi gezegenine, kadranı açmadan, ona gelen tüm düşman sürülerine karşı tutmaya tam yetecek kadar gönder</td></tr>
<tr><td>BOŞLUK basılı + sürükle</td><td>Saldırı otomasyonu kur</td></tr>
<tr><td>Kadranda: 1-9, 0</td><td>%10-%90 gönder, ya da hepsini</td></tr>
<tr><td>Kadranda: C</td><td><a href="/tr/wiki/attacking">Hedefi almaya</a> tam yetecek kadar, ya da kendi gezegeninde bir sonraki seviyesine tam yetecek kadar gönder</td></tr>
<tr><td>Kadranda: G</td><td>Kendi gezegenine gelen sürülere karşı onu tutmaya tam yetecek kadar gönder</td></tr>
<tr><td>Kadranda: Enter</td><td>Kadranda ayarlı miktarı gönder</td></tr>
<tr><td>Kadranda: Gönder düğmesi</td><td>Nişanlı miktarı yola çıkarır</td></tr>
<tr><td>Kadranda: Tekrarla düğmesi</td><td>Kadranı saldırı otomasyonu kurmaya çevirir; gönder düğmesi <b>Ayarla</b>'ya döner</td></tr>
<tr><td>Kadranda: Vazgeç düğmesi</td><td>Kadranı hiçbir şey göndermeden kapatır</td></tr>
<tr><td>Kadranda: Ayarla düğmesi</td><td>Nişanlı eşiği otomasyon olarak uygular; kadranın açıldığı varsayılan eşik dâhil</td></tr>
<tr><td>Kadranda: Yön tuşları</td><td>Nişanı %1 oynatır (bir otomasyon eşiği ayarlarken daha büyük bir adımla)</td></tr>
<tr><td>Kadranda: Page Up / Page Down</td><td>Nişanı %10 oynatır</td></tr>
<tr><td>Kadranda: Home / End</td><td>Nişanı %0'a ya da %100'e taşır</td></tr>
<tr><td>Gönderme kadranı: Şu kapıdan sıçra</td><td>Kendi <a href="/tr/wiki/bases">Sıçrama Kapısından</a> fırlatırken sürünün hangi beslenen dost kapıdan sıçrayacağını seçer; hedefe en yakın kapıyla başlar</td></tr>
<tr><td>Kendi gezegenine tıkla</td><td>Gezegen menüsü (yükselt / oto-yükselt / ifade / adlandır / seç), ya da seçimin varsa grup gönderiminin hedefi</td></tr>
<tr><td>Kendi üssüne tıkla</td><td>Üs menüsü (inşa et / yükselt / ifade / adlandır / seç / terk et)</td></tr>
<tr><td>Senin olmayan bir cisme tıkla, klan üyesi olarak</td><td><b>İşaretle</b> ve <b>Sahip</b> düğmeli küçük bir halka. Sahip, sahibinin oyuncu kartını açar</td></tr>
<tr><td>İşaretle (bir cismin halkasında)</td><td>İşaret seçiciyi açar: <b>Saldırı</b>, <b>Savunma</b> ya da <b>İkmal</b>, ayrıca senin bir işaretin duruyorsa <b>Temizle</b> (klan lideri klanın herhangi bir işaretini kaldırabilir)</td></tr>
<tr><td>Menüden Seç</td><td>Gezegeni, güneşi ya da kara deliği seçime ekle</td></tr>
<tr><td>Çizgiler düğmesi</td><td>Çizgiler (hepsi), Sürüler (otomasyon çizgileri gizli) ve Gizli (hiç çizgi yok) arasında döner</td></tr>
<tr><td>Seç düğmesi ya da B</td><td>Seç modu: seçmek için gezegenlerinin üzerinden sürükle. İkisi de modu açıp kapatır; çubuktaki <b>Seçime ekle</b> anahtarı mevcut seçimi korur</td></tr>
<tr><td>Shift + kutu sürükle</td><td>Kutuyu seçimin yerine koymak yerine ona ekle</td></tr>
<tr><td>Ctrl / Cmd + sürükle</td><td>Seç modunu açmadan seç</td></tr>
<tr><td>Güneşi sürükle</td><td>Güneş sürüsü fırlat</td></tr>
<tr><td>Güneşi kara deliğe sürükle</td><td>Kara deliğe saldır (${b.megaProbeCost} süper sonda = 1 mega sonda)</td></tr>
<tr><td>Kendi güneşine tıkla</td><td>Güneş menüsü (ifade / adlandır / seç), ya da seçimin varsa grup gönderiminin hedefi</td></tr>
<tr><td>Kendi kara deliğine tıkla</td><td>Kara delik menüsü (seç, ifade, adlandır, ya da galaksideki güneşlerin %${b.collapseSunControlPct} kadarı sende ya da bir müttefikteyken ${b.collapseThreshold} mega sondada çökert)</td></tr>
<tr><td>Başka bir oyuncunun kara deliğine tıkla</td><td>Çökertme koşullarını gösterir; yalnızca sahibi çökertebilir</td></tr>
<tr><td>Kendi göktaşına tıkla</td><td>İfade çarkı</td></tr>
<tr><td>Escape</td><td>En üstteki iletişim kutusunu, paneli veya menüyü kapat; sonra seçimi temizle; sonra Seç modunu kapat; sonra harita imleci modunu kapat</td></tr>
<tr><td>Boş alana çift tıklama</td><td>Seçimi temizle</td></tr>
<tr><td>WASD, ya da harita imleci modu dışında yön tuşları</td><td>Kamerayı kaydır</td></tr>
<tr><td>Kaydırma / + / -</td><td>Yakınlaştır / uzaklaştır</td></tr>
<tr><td>Boş alanı sürükle</td><td>Kamerayı kaydır</td></tr>
<tr><td>Ekranın kenarı</td><td>Sürü sürüklerken kaydır</td></tr>
<tr><td>Navigasyonda Odak</td><td><a href="/tr/wiki/strategy">Odak panelini</a> açar: en büyük varlığına hızlı sıçra, ya da gezegenlerinden, güneşlerinden, kara deliklerinden, üslerinden, göktaşlarından ve uçuştaki sonda hareketlerinden herhangi birine göz at ve sıçra</td></tr>
<tr><td>F (bir metin alanının dışında)</td><td><a href="/tr/wiki/strategy">Odak panelini</a> aç ya da kapat</td></tr>
<tr><td>Kaydet düğmesi ya da V (bir metin alanının dışında)</td><td>Kayıt panelini aç</td></tr>
</tbody>
</table>

<p>Haritadaki ve <a href="/tr/wiki/strategy"><b>Odak</b> paneli</a> ile <a href="/tr/wiki/command-center">Komuta Merkezi</a> listelerindeki büyük sayılar kısaltılır, örneğin 12,4 B ya da 3,1 Mn. Daha küçük sayılar tam gösterilir; bir cisme tıklayınca açılan menülerde de öyledir, gönderme kadranı dahil.</p>
<h2>Dokunma</h2>
<p>Her eylem parmakla yapılabilir. Değiştirici tuşlar yapılamaz, bu yüzden onların işini gönderme
kadranı üstlenir: gezegeninden hedefe sürükle ve bırak; kadran hedefin üzerinde açılır,
onu almaya yeten sayıya ayarlı, <b>Vazgeç</b>, <b>Tekrarla</b> ve <b>Gönder</b> düğmeleriyle. Çentikte sürüklemek
yalnızca nişan alır; yola çıkarmak için <b>Gönder</b>'e bas. Telefonda sonucu söyleyen çubuk ekranın altına yerleşir. Henüz hiç göndermediysen ve sürükleme sahibi olmadığın bir gezegende başlarsa "Gönderim gezegenlerinden birinden, Sen yazanından başlar." görünür.</p>
<table>
<thead><tr><th>Hareket</th><th>Eylem</th></tr></thead>
<tbody>
<tr><td>Bir cisme dokun</td><td>Kendininkiyse menüsünü açar. Başkasınınsa sahibinin oyuncu kartını açar, klan üyesi içinse <b>İşaretle</b> ve <b>Sahip</b> düğmeli bir halka</td></tr>
<tr><td>Aynı türden bir seçim açıkken kendi cisimlerinden birine dokun</td><td>Seçime ekler, zaten seçiliyse çıkarır (farede Ctrl ile tıklamanın yaptığı)</td></tr>
<tr><td>Seçim açıkken başka bir şeye dokun</td><td>Seçimi oraya gönderir</td></tr>
<tr><td>Fırlatamayacak kadar uzaklaştırılmışken kendi gezegenine ya da güneşine dokun</td><td>Fırlatabilmen için üzerine yakınlaştırır (fare tıklaması da aynısını yapar)</td></tr>
<tr><td>Bir cismin üzerinde parmağını yaklaşık yarım saniye basılı tut</td><td>Seninse menüssünü, değilse sahibinin oyuncu kartını açar; seçim açıkken bile. Kendi gezegeninin ya da güneşinin menüssünde bu durumda seçimi ona gönderyan bir <b>Destekle</b> düğmesi olur</td></tr>
<tr><td>Kendi gezegeninden, güneşinden ya da üssünden sürükle</td><td>Bir sürü fırlatır; hedefte bırakmak gönderme kadranını açar, bir gezegen sürüklemesini boş bir karede bırakmak <a href="/tr/wiki/bases">üs kurar</a>. Yeterince yakınlaştırılmış olman gerekir; uzaklaştırılmışken aynı sürükleme bunun yerine haritayı kaydırır ve yakınlaştırman gerektiğini bildirir</td></tr>
<tr><td>Kendi gezegenine dokun, <b>Gönder</b>'yı seç, sonra bir hedefe dokun</td><td>Sürüklemeden o gezegenden gönderir. Hedef düşman ya da sahipsiz bir gezegen, bir güneş veya kendi başka bir gezegenin olabilir; hedefe dokunmak gönderme kadranını açar. Kaynak gezegene yeniden dokunmak ya da boş alana çift dokunmak iptal eder</td></tr>
<tr><td>Sürüklemeyi bir cismin hemen yanında bırak</td><td>Cismin üzerinde bırakılmış sayılır. Açıkça boş yerde bırakılan bir sürükleme yine <a href="/tr/wiki/bases">üs kurmayı</a> önerir. Sürükleme yine kendi gezegeninde başlamalıdır</td></tr>
<tr><td>Bir sürüklemeyi iptal et</td><td>Başladığı cismin üzerine geri bırak; kadrandaysa çentiğin dışına sürükle ya da <b>Vazgeç</b>'e bas</td></tr>
<tr><td>Boş alanı sürükle</td><td>Kamerayı kaydır</td></tr>
<tr><td>Boş alana çift dokunma</td><td>Seçimi temizle ve bekleyen <b>Gönder</b> işlemini iptal et</td></tr>
<tr><td>İki parmakla sıkıştır</td><td>Yakınlaştırma, parmakların arasına sabitli. Sıkıştırmadan sonra ekranda kalan parmak kaydırmaya devam eder. Ne kadar uzaklaşırsan cisimlere dokunmak o kadar kolaylaşır. Teknoloji panelinde sürüklemek <a href="/tr/wiki/energy-and-tech">teknoloji ağacını</a> taşır, sıkıştırmak yakınlaştırır</td></tr>
<tr><td>Kendi üssünden dost bir üsse sürükle</td><td>Gönderma kadranını açar; <b>Tekrarla</b> bir üs aktarması kurar</td></tr>
<tr><td>Kadranın <b>ele geçirir</b> / <b>seviye atlatır</b> işareti</td><td>Göndermayı hedefi almaya tam yetecek kadara, ya da kendi gezegeninde bir sonraki seviyesine tam yetecek kadara nişanlar (C basılı tutmanın yaptığı); yola çıkarmak için <b>Gönder</b>'e bas</td></tr>
<tr><td>Kadranın <b>Tekrarla</b> düğmesi</td><td>Kadranı saldırı otomasyonu kurmaya çevirir; gönder düğmesi <b>Ayarla</b>'ya döner (BOŞLUK basılı tutmanın yaptığı). Kadranda ya da seçim araç çubuğunun <b>OtoKapat</b>'ında soluk görünen bir Tekrarla, dokunulduğunda nedenini açıklar</td></tr>
<tr><td>Seç düğmesi</td><td>Dokunarak Seç modunu aç ya da kapat. Çubuktaki <b>Seçime ekle</b> anahtarı klavyede Shift'in işidir</td></tr>
</tbody>
</table>
<p>Bir fırlatma sürüklenirken gösterge parmağının altında değil üstünde çizilir, ve sürükleme
ekranın kenarına yaklaşırsa harita kayar; harita düğmelerinin üzerinde bu
olmaz. Android'de kısa bir titreşim; bir sürüklemenin başlangıcını, geçerli bir bırakma hedefinin
parmağının altına gelmesini, kadranın bir işarete kilitlenmesini ve bir gönderimi işaretler.</p>

<h2>Klip kaydetme</h2>
<p>Haritanın araç düğmeleri arasındaki <b>Kaydet</b> düğmesi ya da bir metin alanının dışında <b>V</b>, kayıt panelini açar. Orada kadrajı (dikey 9:16, yatay 16:9 ya da kare), süreyi (15, 30 veya 60 saniye), bir kamera modunu ve <b>Altyazıların</b> açık olup olmadığını seçersin. <b>Kaydet</b> klibi başlatır ve paneli kapatır. Kayıt sırasında kadrajın dışındaki her şey karartılır, üstteki bir çip geçen süreyi ve bir <b>Durdur</b> düğmesini gösterir. Klip seçilen sürede kendiliğinden biter ve panel onun üzerinde yeniden açılır.</p>
<p>Klipte harita var, rotalar ve seçim halkaları gibi kendi işaretleri de dahil. Oyunun arayüzü, çip dahil, klipte yok. Sitenin adı, swarm-mmo.com, bir köşede durur. Altyazılar açıkken bir satır kameranın neyi gösterdiğini söyler: takip ettiği sürünün sonda sayısı ya da "Kara delik", "Meteor" veya "Tarafsız üs".</p>
<p>Kamera modları:</p>
<ul>
<li><b>Elle</b>: kamerayı sen hareket ettirirsin.</li>
<li><b>Yönetmen</b>: kamera anları kendisi seçer. İnmek üzere olan saldırılara gider, büyükler önce, seninkiler ve klanınınkiler başkalarınınkinden önce; alınabilecek ya da kararsız kara deliklere, meteorlara ve tarafsız üslere de gider. Yalnızca oyunun yüklediği şeyleri bilir: görünümün yakınındakileri, tüm haritadaki kara delikleri, meteorları ve üsleri, bir de senin gönderdiğin ya da sana yönelen sürüleri. <b>Benim tarafım</b> ya da <b>Herkes</b> ile gösterilecek an türleri ayarlanabilir.</li>
<li><b>Seçim</b>: seçili gezegende ya da güneşte kalır.</li>
<li><b>Sonraki fırlatma</b>: bir sonraki sürünü bekler ve fırlatıştan inişe kadar izler.</li>
<li><b>Yakında iniş</b>: uçuştaki saldırıları sonda sayıları ve inişe kalan saniyelerle listeler; birine dokunmak onu izletir.</li>
<li><b>Kamera hareketi</b>: bir başlangıç ve bir bitiş görünümü belirle, 5, 10 ya da 20 saniye seç ve oynat; kamera birinden diğerine yumuşakça kayar.</li>
</ul>
<p>Haritada herhangi bir kaydırma, yakınlaştırma ya da dokunuş, bu modların hepsinde kamerayı sana geri verir. Kayıt sırasında kamera, onu götürdüğün yere sıçramak yerine kayarak gider; yönetmenin kesmeleri de öyle.</p>
<p><b>Son dakikayı tut</b>, arka planda kayıt yapan bir anahtardır. Çipteki <b>Klip</b> düğmesi o zaman gösterilenin son 30 ila 60 saniyesini kaydeder.</p>
<p>Biten klip panelde <b>Paylaş</b>, <b>İndir</b> ve <b>At</b> düğmeleriyle oynatılır. Paylaş, cihazın paylaşım ekranını klip ve davet bağlantınla açar; bağlantı, kostüm panelindekiyle aynıdır. Tarayıcının dosya paylaşamadığı yerde Paylaş klibi indirir ve davet bağlantısını içeren metni panoya kopyalar. Klipler tarayıcı destekliyorsa MP4, yoksa WebM olur. Cihazında oluşturulur, hiçbir şey yüklenmez. Bazı tarayıcılar canvas kaydedemez; panel o zaman tarayıcının haritayı kaydedemediğini söyler.</p>

<h2>Paneller</h2>
<p>Paneller sağda bir sütunda, dik tutulan telefonda ise alttan bir sayfa olarak açılır ve başka bir paneli açmak doğrudan ona geçer. <b>Escape</b> en üstte olanı kapatır: önce bir iletişim kutusu, sonra bir yan panel, sonra açık bir halka menü; hiçbiri açık değilken seçimi temizler, ondan sonra tekrar basmak Seç modunu kapatır.</p>
<p>Kendi üssünün menüsündeki <b>İnşa et</b> girişi İnşa panelini açar. Panel, üssün toplam yuvasından kaçının kullanıldığını, bakımı ve ödenen enerjiyi, ardından her hat için basamaklarını, geçerli basamağın ne yaptığını ve tek bir düğmeyi gösterir: <b>İnşa et</b>, sonraki basamağa <b>Yükselt</b> ya da hat bittiyse <b>Tamamlandı</b>. Soluk bir düğme nedenini söyler: üssün daha fazla yuvaya ve bunun için hangi seviyeye ihtiyacı olduğu, ya da önce beslenmesi gerektiği. İnşa geri alınamadığı için bir kez onay istenir.</p>
<h2>Sohbet ve reddedilenler</h2>
<p>Sohbette bir gönderenin adına tıklamak onun oyuncu kartını açar. Skor tablosundan, klan panelinden ya da sohbetten açılan bir kart, kapatıldığında o panele geri döner. Genel ve klan sohbetindeki aşağılayıcı sözcükler ve ağır hakaretler yıldız işaretleriyle değiştirilir; sıradan küfürler değiştirilmez. Arka arkaya en fazla ${b.chatBurstMax} mesaj gönderebilirsin, sonrasında ${b.chatRegenSeconds} saniyede bir mesaj gönderebilirsin; genel ve klan sohbeti aynı sınırı paylaşır. Önceki mesajını ${b.chatDuplicateSeconds} saniye içinde tekrar göndermek reddedilir.</p>
<p>Genel sohbette ve klan sohbetinde, varsayılan olarak kapalı bir <b>Mesajları çevir</b> anahtarı bulunur; mesaj kutusunun başında, yazdığın yerin solunda bir çeviri simgesi olarak görünür. Açıkken diğer oyuncuların mesajları, tarayıcın tarafından cihazında arayüz diline çevrilir; oyun sunucusuna hiçbir şey gönderilmez. Çevrilen her mesaj hangi dilden geldiğini belirtir ve <b>Orijinali göster</b> o mesajı özgün haline döndürür. Kendi mesajların ve dili tarayıcının güvenle tanıyamadığı mesajlar olduğu gibi kalır. Anahtar yalnızca yerleşik çeviri bulunan tarayıcılarda görünür, şu an masaüstünde Chrome ve Edge. Bir dil ilk kez göründüğünde mesajların üstünde, dilleri belirten bir <b>İndir</b> düğmesi belirir. Tek tıklama hepsini indirir ve indirme bitince o mesajlar çevrilir.</p>
<p>Sunucu denediğin bir şeyi reddettiğinde, örneğin zaten davet edilmiş birine klan daveti, bir satın alma ya da bir mesaj, ekranın altında bir uyarı belirir. Reddedilen bir sohbet mesajı yazı kutusuna geri konur.</p>
<h2>Uygulama olarak kurmak</h2>
<p>Navigasyondaki indirme simgesi, destekleyen bir cihazda SWARM'ı kurar ve tarayıcı adres çubuğu
olmadan tam ekran açılır. Telefonda her yüklemede aynısını sunan bir açılır pencere çıkar;
<b>Kapat</b> o yükleme için kapatır, <b>Bir daha gösterme</b> ise kalıcı olarak kapatır. Eğitim sırasında açılır pencere, eğitim bitene kadar bekler. Tek
dokunuşla kurulumun olmadığı iOS'ta, hem simge hem de açılır pencere bunun yerine Paylaş
menüsünden Ana Ekrana eklemeyi anlatır.</p>

<h2>Renk görüşü</h2>
<p><b>Hesap</b> panelinde, kırmızı-yeşil ya da mavi-sarı renk körlüğü için bir palet ve yüksek kontrastlı bir mod içeren <b>Renk görüşü</b> ayarı vardır. Bu ayar haritanın ilişki renklerini, oyuncu renklerini, göktaşlarının, terk edilmiş üslerin ve göktaşı sayaçlarının ortak uyarı rengini, sahipsiz cisimlerin grisini ve panellerle günlüklerdeki iyi ile kötü renkleri kapsar; renk körlüğü modlarında günlükler artık yalnızca kötü, iyi ya da gelen olarak renklendirilir, cisim türüne göre değil.</p>
<h2>Erişilebilirlik</h2>
<p>Oyun yalnızca klavyeyle oynanabilir ve bir ekran okuyucuyla çalışır; <a href="/tr/wiki/accessibility">Erişilebilirlik</a> ilk turu adım adım anlatır. <a href="/tr/wiki/strategy"><b>Odak</b> paneli</a> girişlerden biridir. Bir metin alanının dışındayken <b>F</b> tuşuna basmak onu açar ya da kapatır. Tab tuşu önce bir <b>Odak paneline git</b> bağlantısına ulaşır, böylece oraya gitmek için bütün haritayı tab ile dolaşman gerekmez.</p>
<p>Paneldeki listede cisimlerinin her birinin üç düğmesi vardır: <b>Eylemler</b> menüsünü açar, haritada dokunmanın açtığı aynı çark (yükselt, otomatik yükselt, hediye et, adlandır, seç ve benzeri); <b>Hedefler</b>, gönderebileceği cisimleri en yakından başlayarak listeler, her birini sahibi, seviyesi, garnizonu ve mesafesiyle, ve onu almaya ya da seviye atlatmaya kaç sonda yettiğiyle; <b>Seç</b> ise onu seçime ekler. Her hedefin kendi <b>Gönder…</b> düğmesi vardır, bu da üzerinde <a href="/tr/wiki/attacking">gönderme kadranını</a> açar; bir seçim açıkken <b>Gönder…</b> bunun yerine seçimin tamamını oraya gönderir. Hedef listesi yalnızca kaynağın yakınında haritada yüklenmiş olanı kapsar, bu yüzden onu açmak kamerayı oraya taşır ve bölge yüklendikçe liste dolar.</p>
<p>Gönderme kadranı ve halka menüler de klavyeyle çalışır. Kadranda yön tuşları nişanı %1 oynatır (bir otomasyon eşiği ayarlarken daha büyük bir adımla), Page Up ve Page Down %10 oynatır, Home ve End uçlara sıçrar, Tab <b>Vazgeç</b>, <b>Tekrarla</b> ve <b>Gönder</b>'e ulaşır, Enter ise ayarlı olanı gönderir; rakamlar ve C hâlâ anında gönderir. Bir ekran okuyucu onu bir kaydırıcı olarak okur: yüzdeyi, kaç sonda gönderdiğini, kaçının vardığını ve yolculuk süresini. Bir halka menüde yön tuşları düğmeler arasında gezdirir, Enter odaktaki düğmeye basar, Escape ise menüyü kapatır; bir düğmenin bedeli ya da koşulu onunla birlikte seslendirilir.</p>
<p>İletişim kutuları ve paneller açıldıklarında seslendirilir, kapandıklarında da klavye odağı önceki yerine döner. Reddedilenler, bağlantı kaybı ve eylem hız sınırı sesli okunur, yeni sohbet mesajları ve <a href="/tr/wiki/notifications">Kayıtlar</a> panelindeki yeni girdilerle birlikte: saldırılar, fetihler, kayıplar, gelen sürüler ve klan olayları. <b>Hesap</b> panelinde varsayılan olarak açık bir <b>Oyun olaylarını ekran okuyucular için sesle oku</b> anahtarı vardır.</p>
<h2>Klavye ve ekran okuyucu</h2>
<p>Harita imleci modu, haritanın kendisini klavyeyle yönetmeyi sağlar; imleç her cisme ulaştığında onu sesle okur. Bir metin alanının dışında <b>M</b> ile, harita denetimlerinde sağ altta bulunan <b>İmleç</b> düğmesiyle ya da haritaya Tab ile açıp kapatırsın; tarayıcı açık olup olmadığını hatırlar. Bu modda yön tuşları kamerayı hareket ettirmek yerine cisimden cisme geçer; WASD kamerayı kaydırmaya devam eder. Her adım yönü, mesafesi ve cismiyle birlikte sesle okunur ve haritanın altında bir altyazı olarak da gösterilir. İmlecin kendisi cismin çevresinde beyaz, nabız gibi atan bir halkadır. Mod açıkken bir cisme tıklamak imleci oraya taşır.</p>
<table>
<thead><tr><th>Tuş</th><th>Eylem</th></tr></thead>
<tbody>
<tr><td>M (bir metin alanının dışında), İmleç düğmesi, ya da haritaya Tab</td><td>Harita imleci modunu açar ya da kapatır</td></tr>
<tr><td>Yön tuşları</td><td>O yöndeki en yakın cisme geçer ve onu yönü ve mesafesiyle okur; bir seçim varken, oradan yapılacak bir gönderimin ne kadar süreceğini ya da hedefin erişilemez olduğunu da okur. O yönde hiçbir şey yüklenmemişse bunu söyler ve görünümü o yöne kaydırır, böylece bir sonraki basış oraya yüklenecek şeyi bulabilir</td></tr>
<tr><td>Shift + yön tuşları</td><td>Yalnızca geçerli cisimle aynı sahiplik ilişkisindeki cisimlere geçer: kendi, müttefik, düşman ya da sahipsiz</td></tr>
<tr><td>Page Up / Page Down</td><td>Kendi cisimlerin arasında geçer</td></tr>
<tr><td>Home</td><td>En güçlü cismine atlar</td></tr>
<tr><td>R</td><td>60 ızgara birimi içinde ne olduğunu yön ve sahip bazında okur, her yöndeki en yakınıyla birlikte</td></tr>
<tr><td>L</td><td>İmlecin nerede olduğunu okur: galaksisini ve içindeki konumunu, ya da boş uzaydaysa en yakın galaksi kenarını, ve en yakın kendi cismini</td></tr>
<tr><td>I</td><td>Yaklaşan düşman sürülerini okur: imlecin altındaki cisim kendininse orada, değilse kendi cisimlerinden herhangi birinde, en yakın zamanlı olan önce</td></tr>
<tr><td>Boşluk</td><td>İmlecin altındaki cismi seçime ekler ya da çıkarır</td></tr>
<tr><td>Enter</td><td>Bir seçim varken onu buradaki cisme gönderir ve gönderme kadranını açar; seçim yoksa cismin menüsünü (kendininse) ya da sahibinin oyuncu kartını açar</td></tr>
</tbody>
</table>`,
      related: ["strategy", "automation", "getting-started", "notifications"],
    },
    {
      page: "accessibility",
      slug: "accessibility",
      nav: "Erişilebilirlik",
      title: "Ekran Okuyucuyla Oynamak" + SUFFIX,
      description:
        "Swarm MMO'yu klavye ve ekran okuyucuyla nasıl oynarsın: harita imleci, sonda gönderme, yükseltme ve saldırıları olurken duymak.",
      heading: "Erişilebilirlik",
      lead: "Klavye ve ekran okuyucuyla nasıl oynanır.",
      body: `
<h2>Oyun kısaca</h2>
<p>Harita, cisimlerden oluşan bir galaksidir: gezegenler, güneşler, üsler, göktaşları ve her galaksinin merkezinde bir kara delik. Bir ana gezegenle başlarsın. Sahip olduğun her gezegen zamanla sonda üretir. Başka bir cisme sonda göndermek ona saldırmaktır, yeterince sonda varırsa onu alırsın. Çevrendeki diğer oyuncular da aynısını yapıyor. Uzun vadeli hedef, bir galaksideki her güneşi, sonra da kara deliğini almaktır (bkz. <a href="/tr/wiki/getting-started">Başlangıç</a>).</p>
<h2>Harita imlecini açmak</h2>
<p>Bir metin alanının dışında herhangi bir yerde <b>M</b> tuşuna bas. "Harita imleci açık" sesini duyarsın, ardından görünümün ortasına en yakın cisim okunur. Kapatmak için <b>M</b>'ye tekrar bas. Oyun ayarı bir sonraki sefer için hatırlar.</p>
<p>İmleç açıkken yön tuşları haritayı kaydırmak yerine cisimden cisme geçer.</p>
<h2>İlk turun</h2>
<ol>
<li><b>Home</b> tuşuna bas. İmleç en güçlü gezegenine atlar; başlangıçta bu ana gezegenindir.</li>
<li>Çevrende ne olduğunu yöne göre sıralı duymak için <b>R</b>'ye bas: cisimlerden kaçı senin, müttefik, düşman ya da sahipsiz, ve en yakınının ne kadar uzakta olduğu.</li>
<li>Ana gezegenini seçmek için <b>Boşluk</b> tuşuna bas. "1 seçili" duyarsın.</li>
<li>Yön tuşlarıyla bir <b>sahipsiz gezegene</b> git. Gezegenin seçili olduğu için her okuma artık bir gönderimin ne kadar süreceğiyle biter ya da hedefin erişilemez olduğunu söyler.</li>
<li>Hedefin üzerinde <b>Enter</b>'a bas. <a href="/tr/wiki/attacking">Gönderme kadranı</a> açılır. Yön tuşları miktarı %1, Page Up ve Page Down ise %10 değiştirir. Enter o miktarı gönderir. Kısayollar: <b>0</b> hepsini gönderir, <b>C</b> hedefi almaya yetecek kadarını gönderir.</li>
<li>İşin bitince seçimi temizlemek için <b>Escape</b>'e bas.</li>
</ol>
<h2>Yolunu bulmak</h2>
<table>
<thead><tr><th>Tuş</th><th>Eylem</th></tr></thead>
<tbody>
<tr><td>Yön tuşları</td><td>O yöndeki en yakın cisme gider. Her adım yönü, ızgara hücresi cinsinden mesafeyi ve cismi söyler: sahip, tür, ad, seviye ve garnizon. Örneğin: "kuzeydoğu, 14 hücre: gezegen (düşman) Vega, seviye 12", ardından garnizonu ve sahibi</td></tr>
<tr><td>Shift + yön tuşları</td><td>Yalnızca geçerli cisimle aynı sahiplik ilişkisindeki cisimlere gider. Örneğin düşman bir gezegenden sıradaki düşman cisme</td></tr>
<tr><td>Page Up / Page Down</td><td>Kendi cisimlerin arasında tek tek gezer</td></tr>
<tr><td>Home</td><td>En güçlü cismine döner</td></tr>
<tr><td>L</td><td>Neredesin: hangi galakside, merkezinden ne kadar uzakta ve hangi yönde, kenarından ne kadar uzakta, ve en yakın kendi cisminin nerede olduğu</td></tr>
</tbody>
</table>
<p>Bir yönde yakında hiçbir şey yoksa "... yönünde henüz bir şey yüklenmedi" duyarsın ve görünüm o yöne kayar. Orada ne belirdiğini bulmak için bir an sonra aynı yön tuşuna tekrar bas.</p>
<h2>Yükseltme ve diğer eylemler</h2>
<p>Önce varsa seçimi temizle. Sonra kendi cisimlerinden birine git ve menüsünü açmak için <b>Enter</b>'a bas. Yön tuşları düğmeler arasında gezdirir: Yükselt (bedeli onunla birlikte okunur), Otomatik yükselt, Ver ve Adlandır gibi. <b>Enter</b> düğmeye basar, <b>Escape</b> menüyü kapatır. Bir yükseltmenin ne yaptığı için <a href="/tr/wiki/planets">Gezegenler</a> sayfasına bak.</p>
<h2>Haberdar kalmak</h2>
<ul>
<li><b>I</b>, sana doğru gelen düşman sürülerini, en erken varacak olan önce, geldikleri yön ve varmalarına ne kadar kaldığıyla listeler.</li>
<li>Saldırılar, fetihler, kayıplar ve gelen sürüler olurken sesli okunur. Bunu <b>Hesap</b> panelinden kapatabilirsin.</li>
<li>İmlecin altındaki cismin sahibi değişirse "El değiştirdi" duyarsın.</li>
</ul>
<h2>Diğer girişler</h2>
<ul>
<li><b>F</b>, cisimlerini ve her birinin neye saldırabileceğini listeleyen Odak panelini açar. Haritada gezmek yerine listeler istediğinde işe yarar.</li>
<li><b>?</b> bütün tuşların listesini açar. Tam tablolar <a href="/tr/wiki/controls">Kontroller</a> sayfasındadır.</li>
<li><b>Escape</b> her seferinde bir adım geri gider: açık bir menüyü kapatır, sonra seçimi temizler, sonra harita imlecini kapatır.</li>
</ul>`,
      related: ["controls", "getting-started", "attacking", "notifications"],
    },
    {
      page: "notifications",
      slug: "notifications",
      nav: "Kayıtlar ve bildirimler",
      title: "Kayıtlar ve bildirimler" + SUFFIX,
      description:
        "Swarm MMO'nun kayıt paneli gezegenlerinde, güneşlerinde ve kara deliklerinde olanları tutar. Abonelikleri grupla, istemediğini sustur, anlık bildirimleri aç.",
      heading: "Kayıtlar ve bildirimler",
      lead: "Kayıt paneli sendeki gök cisimlerinde olanları tutar, ve bunların hangisinden haberdar olacağını.",
      body: `
<p>Navigasyondaki <b>Kayıtlar</b> girişi Kayıtlar panelini açar. Sendeki cisimlerde olanları en yeniden başlayarak listeler ve içinde okumadığın bir şey oldukça bir nokta taşır. Son <b>${b.logsKept}</b> girdin tutulur. Yeri olan her girdi onu "x, y konumunda" diye gösterir ve haritayı oraya taşıyan bir <b>Göster</b> düğmesi taşır, her cihazda. Klan ya da Komuta Merkezi girdilerinin gösterilecek bir yeri yoktur.</p>
<h2>Abonelikler</h2>
<p>Panelin üstündeki <b>Abonelikler</b> bölümü hangi olayların tutulacağını beş grup hâlinde seçer:</p>
<ul>
<li><b>Gezegenler:</b> saldırı, fetih, kayıp, takviye ve seninkilerden birine yönelen bir fırlatma.</li>
<li><b>Güneşler:</b> <a href="/tr/wiki/suns">güneşler</a> için aynı beşi.</li>
<li><b>Kara delikler:</b> yine aynı beşi, ayrıca seninki kendi garnizonunu yemeye başladığında kaç saat dayanacağını bildiren <b>Kara delik dengesizleşti</b> ve bu garnizon biterse gelen <b>Galaksi çöktü</b>; ayrı tutulur, çünkü birini kaybetmek galaksiyi kaybettirir.</li>
<li><b>Klan:</b> davetler, katılma, çıkarılma ve bir klan arkadaşına verilen ya da ondan alınan bir cisim ve <b>Saldırmazlık Paktı</b> olayları: önerildi, kabul edildi, iptal edildi, teklif düştü, sona erdi ve bir pakt yüzünden kaybolan sürü (bkz. <a href="/tr/wiki/clans">Klanlar</a>).</li>
<li><b>Diğer:</b> ödeme yapan bir <a href="/tr/wiki/meteorites">göktaşı</a>, ödeme yapan bir davet, her <a href="/tr/wiki/command-center">Komuta Merkezi</a> turu için bir satır ve her izleme uyarısı.</li>
</ul>
<p>Her grubun, içindekilerin tümünü birden susturan ya da geri getiren bir anahtarı var. Girdileri tek tek ayarlamak için grubu aç.</p>
<p>Susturmak olayın hiç kaydedilmemesini sağlar, yani panele hiç ulaşmaz ve bildirim gönderilmez. Zaten kayıtlı girdiler türü tekrar açtığında geri gelir; arada olanlar gitmiştir.</p>
<p>Aynı oyuncu senin gezegenlerine, güneşlerine, üslerine ya da kara deliklerine yine saldırır, destek verir ya da fırlatma yaparsa ve onun bu türdeki önceki girdisi o türden herhangi bir cisimde (herhangi bir gezegenin, herhangi bir güneşin vb.) hâlâ okunmamışsa ve son olayı ${b.logGroupMinutes} dakikadan eskiyse, yeni olay kendi girdisini almak yerine o girdiye eklenir. Girdi toplam sonda, süper sonda ya da mega sonda sayısını ve kaç kez olduğunu gösterir, ve panelin en üstüne çıkar, en son vurulan cismi gösterir. Kayıtlar panelini açmak her şeyi okundu işaretler, yani sonraki olay yeni bir girdi başlatır. Fetihler, kayıplar ile Klan, Üs ve Komuta Merkezi girdileri hiçbir zaman birleştirilmez.</p>
<h2>Anlık bildirimler</h2>
<p>Aboneliklerin altında, destekleyen tarayıcılarda bir <b>anlık bildirim</b> anahtarı var. Açıkken bir grubun ilk olayı o cihaza bildirim olarak gelir; birleştirilen her tekrar yeni bir bildirim göndermek yerine o bildirimi sessizce, sesiz ve titreşimsiz günceller. Cihaz başınadır, yani telefonunda açmak masaüstünü olduğu gibi bırakır; susturulmuş bir tür hiçbir şey göndermez. Aynı anda en çok <b>${b.pushDevices}</b> cihaz kayıtlı olabilir; bunun üstüne bir tane daha açarsan en uzun süredir kayıtlı olan bildirim almayı bırakır.</p>
<p><a href="/tr/wiki/command-center">Komuta Merkezi</a>'ndeki bir izleme, ön ayarında <b>Bana e-postayla da haber ver</b> işaretliyse uyardığında e-posta da gönderebilir.</p>`,
      related: ["controls", "attacking", "black-holes", "clans"],
    },
    {
      page: "rules",
      slug: "rules",
      nav: "Kurallar",
      title: "Kurallar" + SUFFIX,
      description:
        "Swarm MMO kuralları: hile veya bot yok, küfürlü sohbet yok, saldırgan ad yok, rahatsız etme (griefing) yok. Cezalar uyarıdan oyundan kaldırmaya kadar gider.",
      heading: "Kurallar",
      body: `
<ul>
<li><b>Hile veya bot yok:</b> senin yerine oynayan bot, betik, makro, tarayıcı eklentisi ya da değiştirilmiş istemci yok, hataları kötüye kullanmak da yok. Oyun içi otomasyonlar ve <a href="/tr/wiki/command-center">Komuta Merkezi</a> serbesttir.</li>
<li><b>Küfürlü sohbet yok:</b> genel sohbette de klan sohbetinde de taciz, hakaret, tehdit veya nefret söylemi yok.</li>
<li><b>Saldırgan ad yok:</b> bu kullanıcı adın, klanının adı ve haritadaki cisimlere verdiğin adlar için geçerlidir.</li>
<li><b>Rahatsız etme (griefing) yok:</b> diğer oyuncuların oyununu, normal oyunun parçası olmayan yollarla kasıtlı olarak bozmak. Bir oyuncuya saldırmak, güneşlerini almak ve imparatorluğunu yok etmek normal oyunun parçasıdır.</li>
</ul>
<p>Bunlardan birini çiğneyen bir oyuncuyu bildirmek için oyuncu kartındaki ya da genel sohbetteki iletilerinden birindeki <b>Şikâyet et</b> düğmesine tıkla ve neden olarak kuralı seç.</p>
<h2>Cezalar</h2>
<p>Moderatörler cezayı olanlara ve daha önce tekrarlanıp tekrarlanmadığına göre seçer. Her ceza gerekçesiyle birlikte herkese açık moderasyon kaydına yazılır; ayrıntılar <a href="/tr/wiki/moderation">Moderasyon</a> sayfasındadır.</p>
<ul>
<li><b>Uyarı:</b> oyunu bir sonraki açışında gördüğün bir ileti.</li>
<li><b>Susturma:</b> belirlenen bir süre boyunca, en çok <b>${b.modBanDays} gün</b>, genel sohbete ve klan sohbetine yazamazsın.</li>
<li><b>Adı sıfırla:</b> kullanıcı adın üretilmiş bir <b>Guest-...</b> adına dönüşür ve cisimlere verdiğin adlar silinir.</li>
<li><b>Yasak:</b> belirlenen bir süre için, en çok <b>${b.modBanDays} gün</b>, askıya alınma. Saldıramaz, yükseltemez, sohbet edemez, ad değiştiremez ve baştan başlayamazsın. İmparatorluğun sende kalır ve otomasyonların çalışmaya devam eder.</li>
<li><b>Oyundan kaldırma:</b> elindeki her gezegen, güneş, üs ve kara delik sahipsiz olur, klanından ayrılırsın ve hesap kalıcı olarak yasaklanır. E-posta adresi ve cihaz yeni bir hesap açmak için kullanılamaz.</li>
</ul>`,
      related: ["moderation", "automation", "command-center", "clans"],
    },
    {
      page: "moderation",
      slug: "moderation",
      nav: "Moderasyon",
      title: "Moderasyon" + SUFFIX,
      description:
        "Swarm MMO moderatörleri oyuncuları uyarır, susturur, yasaklar ve kaldırır. Her eylemin ne yaptığı, ikinci moderatör gereken durumlar ve günlük sınırlar.",
      heading: "Moderasyon",
      body: `
<p>Moderatörler, oyunun sahibinin atadığı oyunculardır. Sohbette ve oyuncu kartında adlarının yanında bir <b>Mod</b> rozeti görünür. Bir moderatör kendi üzerinde, başka bir moderatör üzerinde ya da sahip üzerinde işlem yapamaz ve her işlem yazılı bir gerekçe ister.</p>
<h2>Moderatörler nerede işlem yapar</h2>
<p>Oyuncu kartını açmak için haritada, sıralamada ya da sohbette bir oyuncunun adına tıkla; moderatörün eylemleri kartın üzerindedir. <b>Hesap</b> panelinden açılan <b>Moderasyon</b> paneli, ikinci bir moderatörü bekleyen açık önerileri ve moderasyon kaydını listeler.</p>
<h2>Eylemler</h2>
<ul>
<li><b>Uyar:</b> Oyuncu, oyunu bir sonraki açışında bir uyarı görür ve onu kapatır.</li>
<li><b>Mesajı sil:</b> Genel sohbetten bir mesajı kaldırır.</li>
<li><b>Adı sıfırla:</b> Kullanıcı adı üretilmiş bir <b>Guest-...</b> adına dönüşür ve oyuncunun cisimlere verdiği tüm adlar silinir.</li>
<li><b>Sustur:</b> Oyuncu genel sohbete ve klan sohbetine yazamaz.</li>
<li><b>Yasakla:</b> Oyuncu saldıramaz, yükseltemez, sohbet edemez, ad değiştiremez ve baştan başlayamaz. Otomasyonları ve zamanlanmış Komuta Merkezi hazır ayarları çalışmaya devam eder; otomasyonları kapatabilir.</li>
<li><b>Otomasyonları sıfırla:</b> Tüm aktarma ve yükseltme otomasyonlarını siler ve zamanlanmış tüm Komuta Merkezi hazır ayarlarının zamanlamasını kaldırır. Kayıtlı hazır ayarlar kalır.</li>
<li><b>Kaldır:</b> Oyuncunun elindeki her gezegen, güneş, üs ve kara delik sahipsiz olur ve sondalarını korur. Sürüleri ve otomasyonları silinir, klanından ayrılır (liderlik ettiği klan dağıtılır) ve süresiz yasaklanır. E-posta adresi ve misafir cihaz yeni bir hesap açmak için kullanılamaz.</li>
</ul>
<h2>Bir oyuncuyu şikâyet etme</h2>
<p>Moderatörlere şikâyet etmek için başka bir oyuncunun kartındaki ya da genel sohbetteki mesajlarından birindeki <b>Şikâyet et</b> düğmesine tıkla. Bir neden seç (hile veya bot, küfürlü sohbet, hakaret içeren ad, rahatsız etme ya da diğer) ve istersen bir not ekle. Sohbetteki bir mesajdan yapılan şikâyet o mesajı da taşır; böylece sohbet kaysa bile moderatörler mesajı okuyabilir.</p>
<p>Şikâyetleri yalnızca moderatörler görür; kendi şikâyetini kartta <b>Bu oyuncuyu zaten şikâyet ettin.</b> olarak görürsün. Her oyuncu için tek bir açık şikâyetin olabilir ve 24 saat içinde, ilkinden başlayarak en çok <b>${b.modReportsPerDay}</b> şikâyet gönderebilirsin. Yasaklı oyuncular şikâyet gönderemez.</p>
<p>Şikâyetler, <b>Moderasyon</b> panelinin en üstündeki <b>Şikâyetler</b> kuyruğunda oyuncuya göre gruplanmış ve en çok şikâyet edilen önce olacak biçimde listelenir. Bir şikâyet, bir moderatör o oyuncuya işlem yaptığında, bir moderatör onu reddettiğinde (ret moderasyon kaydına yazılır) ya da <b>${b.modReportExpiryDays} gün</b> sonra kapanır.</p>
<h2>Bir moderatör mü iki mi</h2>
<p>Tek bir moderatör uyarabilir, bir iletiyi silebilir, bir adı sıfırlayabilir, otomasyonları sıfırlayabilir ve en çok <b>${b.modSoloBanHours} saat</b> için susturabilir ya da yasaklayabilir. Tek bir moderatörün tek başına verdiği yasağı ya da susturmayı da kaldırabilir.</p>
<p>${b.modSoloBanHours} saatten uzun bir yasağı ya da susturmayı (en uzunu <b>${b.modBanDays} gün</b>), bir oyuncunun oyundan kaldırılmasını ve iki moderatör gerektirmiş bir yasağın ya da susturmanın kaldırılmasını ikinci bir moderatör onaylamalıdır. İşlem, ikinci moderatör onaylar onaylamaz çalışır. Kimsenin onaylamadığı bir öneri <b>${b.modProposalExpiryHours} saat</b> sonra düşer.</p>
<h2>Günlük sınırlar</h2>
<p>Herhangi bir 24 saatte bir moderatör, uyarılar, silinen iletiler, ad sıfırlamaları, susturmalar ve yasaklar için en fazla <b>${b.modSoloSanctionsPerDay}</b> kez, otomasyon sıfırlamaları için <b>${b.modSoloResetsPerDay}</b> kez tek başına işlem yapabilir. Bunun ötesinde her yeni işlem ikinci bir moderatör ister.</p>
<h2>Herkese açık kayıt</h2>
<p>Her işlem, tüm oyuncuların okuyabildiği moderasyon kaydına yazılır. Yasaklar da herkese açıktır: yasaklı bir oyuncunun kartı bunu söyler. Sahip bir moderatörün rolünü alırsa, o moderatörün tek başına verdiği yasaklar ve susturmalar kaldırılır.</p>
<h2>Yasaklanırsan</h2>
<p>Yasaklı bir oyuncu, gerekçeyi ve yasağın ne zaman biteceğini ya da süresiz olduğunu gösteren bir ekran görür.</p>`,
      related: ["rules", "controls", "automation", "clans", "notifications"],
    },
    {
      page: "cosmetics",
      slug: "cosmetics",
      nav: "Krediler & Kozmetikler",
      title: "Krediler & Kozmetikler" + SUFFIX,
      description:
        "Krediler Swarm MMO'nun kaplamalar, ifadeler ve renkler için isteğe bağlı parasıdır. Satın al, göktaşlarından ve görevlerden kazan ya da davetle elde et.",
      heading: "Krediler & Kozmetikler",
      body: `
<p>Krediler kozmetikleri ve hâlihazırda sahip olduğun bir imparatorluğu yönetme araçlarını alır. Asla sonda, üretim ya da savaş gücü vermez.</p>
<h2>Ne alır</h2>
<ul>
<li><b>Kaplamalar:</b> gezegenlerin, güneşlerin ve sürülerin için herkesin görebildiği hareketli kaplamalar. Satın almadan önce canlı önizle.</li>
<li><b>Parçacık efektleri:</b> herhangi bir kaplamanın üzerine eklenen, tek tek parçacıkların görünümünü değiştiren bir katman: parlama ya da iz.</li>
<li><b>İfadeler:</b> kafatası, beyin ve bomba, aşağıda anlatılan altı ücretsiz ifadenin üstüne.</li>
<li><b>Renk:</b> imparatorluğunu yeniden renklendir (değişiklik başına ${b.setColourCredits} kredi). Kaydırıcı renkleri, geçerli <b>Renk görüşü</b> modunda görünecekleri gibi gösterir. Varsayılan dışında bir <b>Renk görüşü</b> modunda, rengin tonuna bağlı bir miktarda daha açık gösterilir, yalnızca kendi ekranında.</li>
<li><b>Yükseltmeleri sıfırla:</b> Teknoloji panelinden, teknolojiye harcanan bütün enerjiyi iade al ve hepsini 0. seviyeye döndür (${b.upgradeResetCredits} kredi).</li>
<li><b>Tek bir teknolojiyi iade et:</b> Teknoloji panelinden bir teknolojiyi 0. seviyeye döndür ve enerjisini geri al (${b.techRefundCredits} kredi). Başka bir teknolojinin bağlı olduğu teknoloji, ona bağlı olanlar iade edilmeden iade edilemez.</li>
<li><b><a href="/tr/wiki/command-center">Komuta Merkezi:</a></b> gezegenleri, güneşleri, kara delikleri ve üsleri koşula göre seç ve hepsine tek bir eylem uygula, kaydedilmiş bir sorguyu zamanlayıcıyla ya da bir olay üzerine çalıştır ya da bir koşulu izleyip sağlandığında kaydına bir satır düşür (${b.commandCentreDays} gün için ${b.commandCentreCredits} kredi, ya da tek bir gün için ${b.commandCentreDayCredits} kredi).</li>
<li><b>CPU yenilenme artışı:</b> Komuta Merkezi kiralıyken ${b.cpuBoostHours} saat boyunca x${b.cpuBoostMultiplier} CPU yenilenmesi (${b.cpuBoostCredits} kredi).</li>
</ul>
<h2>Nereden gelir</h2>
<p>Özelleştir panelinden (palet simgesi) satın alınır ya da üç gönder kazanılır:</p>
<ul>
<li>Bir <a href="/tr/wiki/meteorites">göktaşını</a> bir saati boyunca tutmak: ${b.meteoriteReward} kredi.</li>
<li>Beş <a href="/tr/wiki/getting-started">görevin</a> her birini bitirmek: bir kereye mahsus, her biri ${b.questReward} kredi.</li>
<li>${b.referralQualifyEnergy} toplam enerjiye ulaşan bir oyuncuyu davet etmek: ${b.referralReward} kredi.</li>
</ul>
<p>Kazanmak misafir hesapta da işler ve misafirken kazandığın krediler giriş yaptığın hesaba taşınır. Harcamak için doğrulanmış bir e-posta gerekir: misafir hesapta satın almak, yeniden renklendirmek ve teknolojiyi sıfırlamak kapalı kalır, düğme nedenini açıklar.</p>
<p>Kredi paketleri fiyatını tarayıcının diline ve bölgesine uygun para biriminde gösterir, eşleşme yoksa ABD dolarıyla gösterir. Ödeme sayfası, ödemeyi yaptığın yerin yerel para biriminden tahsilat yapar, bu yüzden oradaki tutar paneldekinden farklı olabilir. Stripe'ın çevirmesi gerektiğinde %2 ile %4 arasında bir dönüşüm ücreti ekler; özgün para biriminde ödersen bu ücret alınmaz. Ödeme sayfası Alipay'i de kabul eder ve Çin'den ödeme yaptığında Çin yuanı üzerinden tahsilat yapar. Paranın karşılığında en çok kredi veren paket <b>En iyi değer</b> etiketini taşır. Arada bir bonus indirimi olur: her paket normal fiyatına ek kredi verir, panel her paketin bonusunu kalan süreyle birlikte gösterir. İndirimler düzensiz zamanlarda ve Noel gibi sabit tarihlerde başlar; Noel indirimi 24 Aralık'tan itibaren sürer. Biri sürerken oturum başlattığında aynı tekliflerin olduğu bir pencere açılır.</p>
<h2>Davet bağlantıları</h2>
<p>Özelleştir panelinde ayrıca davet bağlantın durur: <code>swarm-mmo.com/?ref=KOD</code>. Biri bu bağlantıyla yeni bir hesap açıp <b>${b.referralQualifyEnergy} toplam enerjiye</b> ulaştığında <b>${b.referralReward} kredi</b> alırsın. Kaç davet için ödeme alabileceğinin bir sınırı yoktur. Davetler, davet etkinlikleri sırasında iki kat öder, <b>${b.referralCampaignReward} kredi</b>: Sevgililer Günü (${b.inviteValentinesDay} Şubat) ve Uluslararası Dostluk Günü (${b.inviteFriendshipDay} Temmuz) itibarıyla üç gün boyunca, ayrıca rastgele zamanlarda yaklaşık ayda bir. Yeni hesap bir etkinlik sürerken açılmış olmalıdır; eşiğe sonradan ulaşsa bile iki katı tutarı öder. Bir etkinlik sürerken Özelleştir panelindeki davet satırı iki katı tutarı ve kalan süreyi gösterir.</p>
<p>Enerji, güneş başına dakikada 1 gelir, yani bu eşik bir güneşi yaklaşık ${b.referralQualifyHours} saat tutmaya denk düşer. Ödül, oyuncu kaydolduktan çok sonra ve ancak kalırsa gelir. Kaç kişiyi davet ettiğini ve kaçının ödeme yaptığını aynı panelde görebilirsin.</p>
<h2>İfadeler</h2>
<p>İfade, kendi gök cisimlerinden birine iğnelediğin küçük bir simgedir: bir gezegen, güneş, üs, göktaşı ya da kara delik. Haritadaki herkes onu cismin hemen üstünde <b>${b.emoteLifetimeMinutes} dakika</b> boyunca görür; sonra solup kaybolur.</p>
<p>Kendi gezegeninin, güneşinin, üssünün ya da kara deliğinin çarkını aç ve bir tanesini seçmek için <b>İfade</b>'yi seç. Kendi göktaşına tıklamak ifade çarkını doğrudan açar. Çarkta altı ücretsiz ifade bulunur: kalkan, çapraz kılıçlar, kızgın yüz, gülen yüz, soru işareti, ünlem işareti; ayrıca satın aldığın bütün ifadeler. Bir cisimde aynı anda en fazla bir ifade olur; başka birini seçmek onu değiştirir ve süresini sıfırdan başlatır, <b>Temizle</b> ise süresi dolmadan kaldırır. Haritada aynı anda en fazla <b>${b.emoteMaxActive}</b> ifaden görünebilir; ifade, üzerinde olduğu cismin sahibi değiştiğinde ya da cisim haritadan kalktığında kaybolur.</p>
<p>Üç ifade daha, kafatası, beyin ve bomba, Özelleştir panelinde <b>İfadeler</b> altında kredi karşılığında satılır ve satın alındıklarında çarka katılırlar.</p>
<h2>Adlandırma</h2>
<p>Kendi gezegeninin, güneşinin, üssünün ya da kara deliğinin çarkını aç ve ona bir isim vermek için <b>Adlandır</b>'ı seç, en fazla <b>${b.maxBodyNameLength} karakter</b>. İsmi kaldırmak için alanı boş bırak. Bir isim, büyük küçük harf farkı gözetmeksizin bütün dünyada tektir, yani "Vega" ve "VEGA" asla aynı anda var olamaz. Adlandırma, kullanıcı adın gibi doğrulanmış bir e-posta ister; misafir hesapta Adlandır girişi yoktur.</p>
<p>Bir isim, cisim ele geçirme ya da bir klan arkadaşına hediye yoluyla el değiştirdiğinde cisimde kalır; onu yeniden ancak güncel sahibi değiştirebilir. Haritada cismin altında, imleç üzerindeyken bir araç ipucu olarak, çarkının ortasında, Odak panelinde ve Komuta Merkezi listelerinde görünür. Bir kara deliğin ismi aynı zamanda galaksisini de adlandırır ve bu isim en uzak yakınlaştırmada galaksinin diskinde görünür (bkz. <a href="/tr/wiki/black-holes">Kara Delikler</a>). İsim cisimle birlikte kaybolur: çökmüş bir galaksi içindeki bütün isimleri kaybeder, bir üs de kaybolduğunda ismini kaybeder. Göktaşları adlandırılamaz.</p>`,
      related: ["meteorites", "energy-and-tech", "getting-started", "command-center"],
    },
    {
      page: "command-center",
      slug: "command-center",
      nav: "Komuta Merkezi",
      title: "Komuta Merkezi" + SUFFIX,
      description:
        "Komuta Merkezi, gezegenleri, güneşleri, kara delikleri ve üsleri koşula göre seçip her eşleşmeye tek bir eylem uygulayan, kiralanan bir Swarm MMO panelidir.",
      heading: "Komuta Merkezi",
      lead: "Tek tek tıklanamayacak kadar büyük bir imparatorluk için sorgu kurucusu. Bir özne seç, filtreleri üst üste koy, tek bir eylem seç, her eşleşmeye uygula.",
      body: `
<p>Komuta Merkezi <b>${b.commandCentreDays} gün için ${b.commandCentreCredits} kredi</b> ya da <b>tek bir gün için ${b.commandCentreDayCredits} kredi</b> tutar ve doğrulanmış bir hesap ister. Navigasyonda Topraklar'dan aç. Süresi dolmadan yenilemek, seçilen planın gününü kalana ekler.</p>
<p>Panel kira olmadan da açılır. Özneler, filtreler, eylemler ve eşleşme sayıları çalışır, yani bir şey ödemeden bir sorgu kurup ne yapacağını okuyabilirsin. Kiranın açtığı kısım Uygula'dır. Onun üzerinden kurduğun otomasyon abonelik bittikten sonra da çalışmayı sürdürür.</p>
<p>Paneli kapatmak, kurmakta olduğun sorguyu korur; yeniden açtığında hâlâ oradadır, örneğin <b>Harita seçimi</b> için haritadan bir cisim seçmek üzere kapattıktan sonra bile.</p>

<h2>Seçim</h2>
<p>Bir seferde tek özne: <b>gezegenler</b>, <b>güneşler</b>, <b>kara delikler</b> ya da <b>üsler</b>. Gezegenler ve güneşler senin sahip olduklarını kapsar. Kara delikler ve üsler, sahipsiz ve düşman olanlar dâhil dünyadaki her birini kapsar, yani panel aynı zamanda bir düşmanın boş üssünü ya da çökertilmemiş bir kara deliği bulmaya yarar.</p>

<h2>Filtre</h2>
<p>Filtreler VE ile birleşir. Hepsi şunlardır:</p>
<ul>
<li><b>Bütün özneler:</b> bir sayının üstünde ya da altında sonda; bir noktaya belirli bir uzaklıkta.</li>
<li><b>Üsler dışında bütün özneler:</b> belirli bir galakside. Bir üs hiçbir galaksiye ait değildir, bu yüzden bu filtre ona uygulanmaz.</li>
<li><b>Gezegenler ve üsler:</b> seviyesi bir sayının üstünde, altında ya da tam olarak o; en yüksek seviyede (${b.maxPlanetLevel}); en yüksek seviyenin altında; yükseltmesini karşılayabiliyor (bir gezegen için sonda, bir üs için süper sonda, ikisi de ${b.upgradeCostPerLevel} &times; seviye&sup2;).</li>
<li><b>Yalnızca gezegenler:</b> otomatik yükseltmesi var ya da yok; sonda otomasyonu var ya da yok; boşta, yani ikisi de yok; dost bir güneşin ya da üssün yarıçapının içinde ya da dışında (${b.sunRadius} ızgara birimi bir güneş için, bir üs için ${b.baseRadiusMax} kadar).</li>
<li><b>Gezegenler ve güneşler:</b> saldırı altında; otomasyon aynı kademeyi ya da bir üst kademeyi hedefliyor; eşiği bir sayının üstünde ya da altında; olayın yakınında, en fazla bir uzaklıkta, olayla çalışan bir hazır ayarda.</li>
<li><b>Güneşler:</b> süper sonda otomasyonu var ya da yok; güneşin yarıçapı içinde N'den fazla gezegenin var.</li>
<li><b>Kara delikler ve üsler:</b> senin, sahipsiz ya da başkasının elinde.</li>
<li><b>Yalnızca kara delikler:</b> çökertmeye hazır; güneş denetimin bir yüzdenin üstünde ya da ona eşit.</li>
</ul>
<p>Galaksi ve uzaklık filtreleri bir sayı değil bir yer belirtir, o yüzden onları düğmeler doldurur. <b>Harita seçimi</b> haritada seçili gezegeni ya da güneşi okur; <b>Ekran merkezi</b> ile <b>Ekrandaki galaksi</b> kamerayı okur. Uzaklık ızgara birimindedir; bir güneşin ${b.sunRadius} yarıçapı da aynı birimle ölçülür.</p>

<h2>Eylem</h2>
<p>Çalıştırma başına tek eylem.</p>
<ul>
<li><b>Gezegenler:</b> otomatik yükseltmeyi aç ya da kapat; bir seviye yükselt; parası yettiği kadar yükselt; sonda otomasyonunu kaldır; ${b.thresholdMin} ila ${b.thresholdMax} eşiğiyle en yakın dost güneşe otomatikleştir (en düşük eşik gezegenin kendi seviyesiyle yükselir); haritada seçilmiş bir hedefe otomatikleştir; sondaların bir yüzdesini en yakın dost güneşe, seçilmiş bir hedefe, en yakın sahipsiz gezegene, en yakın sahipsiz güneşe ya da seçtiğin bir oyuncunun en yakın gezegenine gönder; sondaların bir yüzdesini olayın gerçekleştiği cisme gönder, olayla çalışan bir hazır ayarda.</li>
<li><b>Güneşler:</b> ${b.thresholdMin} ila ${b.thresholdMax} eşiğiyle galaksinin kara deliğine otomatikleştir; seçilmiş bir güneşe otomatikleştir; süper sonda otomasyonunu kaldır; garnizonun bir yüzdesini galaksinin kara deliğine, seçilmiş bir güneşe ya da en yakın sahipsiz güneşe gönder.</li>
<li><b>Üsler:</b> bir seviye yükselt, ya da garnizonunun karşıladığı kadar. Modüller üssün kendi İnşa panelinden inşa edilir ve üs kendi otomasyonunu taşımaz, yani burada yapılabilecek tek şey yükseltmektir.</li>
<li><b>Her özne:</b> eşleşmeleri haritada seç; bu onları olağan seçim araç çubuğuna devreder; ya da <b>Bana haber ver</b>, hazır ayarı bir izlemeye çevirir.</li>
</ul>
<p>Kara deliklerin seçmenin ve izlemenin ötesinde toplu eylemi yoktur. Bir galaksiyi çökertmek tek ve bilinçli bir tıklama olarak kalır.</p>
<p>Cisim başına eylemler her cisim için hedefi ayrı çözer: her gezegen kendi en yakın dost güneşini ya da en yakın sahipsiz komşusunu bulur, her güneş de kendi galaksisinin kara deliğini besler. Yayılmayı sağlayan üç eylem sahipsiz hedefe gönderenlerdir ve en çok CPU'yu onlar tutar. En yakın sahipsiz cisme göndermek, kimden gelirse gelsin yoldaki sürülerin almaya zaten yeteceği bir hedefi atlar: sondalar ağır bir komşunun üzerine, o düşene kadar yığılır, sonra sıradaki komşuya geçilir.</p>
<p>Belirli bir oyuncuya saldırmak da aynı şekilde, o oyuncunun gezegenlerine karşı işler: yüzdenin yanındaki listeden seç, her gezegen kendi galaksisindeki en yakın gezegenine nişan alsın. Galaksisinde o oyuncunun hiçbir şeyi olmayan gezegen hiçbir şey yapmaz. Kendini seçemezsin.</p>

<h2>CPU</h2>
<p>Bir komutu uygulamak CPU harcar. Havuz <b>${b.cpuMax}</b> tutar ve <b>dakikada ${b.cpuRegenPerMin}</b> dolar, yani boş bir havuz ${b.cpuFullMinutes} dakikada yine dolar. Uygula'nın üzerindeki çubuk ne kaldığını ve önündeki komutun ne tutacağını gösterir.</p>
<p>CPU yenilenme artışı, Komuta Merkezi kiralıyken kullanılabilir. ${b.cpuBoostCredits} kredi tutar ve sonraki ${b.cpuBoostHours} saat boyunca dolum hızını ${b.cpuBoostMultiplier} katına çıkarıp dakikada ${b.cpuBoostRegenPerMin} yapar, yani boş bir havuz ${b.cpuFullMinutes} yerine ${b.cpuBoostFullMinutes} dakikada dolar. Havuzun boyutu değişmez; artış sürerken tekrar satın alınırsa üst üste binmek yerine ${b.cpuBoostHours} saat daha eklenir.</p>
<p>Fiyat, eylemin gerçekten değiştirdiği cisim başınadır:</p>
<ul>
<li><b>${b.cpuCostOwn} CPU:</b> kendi imparatorluğunun içinde kalan her şey: otomasyonları kurmak ya da kaldırmak, gezegenleri ve üsleri yükseltmek, kendi güneşlerine, kara deliklerine ya da seçtiğin bir hedefe göndermek.</li>
<li><b>${b.cpuCostNeutralPlanet} CPU:</b> en yakın sahipsiz gezegene göndermek. Dolu bir havuz bunlardan ${b.cpuNeutralPlanetsPerPool} tane alır.</li>
<li><b>${b.cpuCostNeutralSun} CPU:</b> en yakın sahipsiz güneşe göndermek.</li>
<li><b>${b.cpuCostHostile} CPU:</b> eylem ne olursa olsun, başka bir oyuncunun cismini hedef alan her değişiklik: seçilmiş bir düşman gezegeni ya da güneşi, seçilen bir oyuncunun en yakın gezegeni veya başkasının elindeki bir kara delik. Klan müttefikleri sayılmaz. Dolu bir havuz bunlardan ${b.cpuHostilePerPool} tane öder.</li>
</ul>
<p>Her cisim kendi hedefine göre fiyatlanır; birkaç galaksideki güneşler üzerinde çalışan bir komut yüksek fiyatı yalnızca kara deliği başkasına ait olanlar için öder.</p>
<p>Eylemin dokunmadığı cisimler bir şey tutmaz, yani bir imparatorlukta "otomatik yükseltmeyi aç"ı ikinci kez çalıştırmak bedavadır. Uygula ya hepsini çalıştırır ya hiçbirini; dolu bir havuzdan büyük bir komutu bir filtreyle daraltmak gerekir, ancak <b>Kısmi çalıştırmaya izin ver</b> işaretliyse havuzun karşıladığı kadar cisimde çalışıp orada durur ve yalnızca havuz tek bir değişikliği bile karşılayamadığında reddedilir. Zamanlanmış bir çalıştırma aynı havuzdan harcar ve aynı kuralı izler.</p>

<p>Bir izlemenin her kontrolü, kaç cisimle eşleşirse eşleşsin sabit <b>${b.watchCpuCost} CPU</b> tutar. Havuzun karşılayamadığı kontrol atlanır ve hiçbir şeyi değiştirmez.</p>

<h2>Uygulamadan önceki sayılar</h2>
<p>Alt bilgi <b>eşleşen</b>, <b>değişecek</b> ve <b>atlanan</b> yazar.</p>
<ul>
<li><b>Eşleşen</b>, filtrelerden geçen cisim sayısıdır.</li>
<li><b>Değişecek</b>, eylemin hiçbir şey yapmayacağı olanları dışarıda bırakır; zaten otomatik yükseltmesi olan bir gezegene onu kurmak gibi, ya da yoldaki sürülerin zaten kapattığı sahipsiz bir komşu gibi.</li>
<li><b>Atlanan</b>, hedefe ulaşamayacak kadar küçük gönderimleri sayar. Sondalar bir güneşte ${b.superProbeCost}:1 oranıyla süper sondaya, süper sondalar bir kara delikte ${b.megaProbeCost}:1 oranıyla mega sondaya dönüşür; başka bir galaksideki bir hedef bu tabanları o galaksinin sınır bedeli kadar yükseltir. Küçük sürü hakkı yüzünden tutulan gönderimler de burada sayılır.</li>
</ul>
<p>Hiçbir şey değişmeyecekse Uygula devre dışıdır.</p>
<p>Sayıların altında eşleşmelerin listesi vardır, her cisim için bir satır: kimliği, sonda sayısı ve bir gezegen için seviyesi. Bir satıra tıklamak kamerayı o cisme ortalar. Bir sütun başlığına tıklamak listeyi o sütuna göre sıralar, aynı başlığa tekrar tıklamak sırayı ters çevirir; liste sondaya göre, en yüksekten başlayarak açılır. Liste sayfalara bölünmüştür, bu yüzden bir sayfaya sığandan daha çok eşleşme bulan bir sorgu bile hepsini listeler.</p>

<h2>Hazır ayarlar</h2>
<p>Kurduğun bir sorgu bir adla kaydedilip sonra yeniden yüklenebilir, en fazla ${b.commandPresets} tane. Bir hazır ayar özneyi, filtreleri, eylemi ve değerini tutar; yanında haritadan seçilen hedefi ya da listeden seçilen oyuncuyu da tutar. Var olan bir adla kaydetmek onu üzerine yazar.</p>
<p>Yalnızca panelin uygulamana izin vereceği bir sorgu kaydedilebilir, yani hedef isteyen bir eylem için hedefin önceden seçilmiş olması gerekir. Hazır ayarı yeniden yüklediğinde hedef ortadan kalkmışsa geri kalan her şey geri gelir ve Uygula senden yeni bir hedef ister.</p>

<h2>Zamanlamalar</h2>
<p>Her hazır ayarın bir dakika alanı ve bir Zamanla düğmesi vardır, <b>${b.commandScheduleMinMinutes} dakika</b> ile <b>${b.commandScheduleMaxHours} saat</b> arasında. Zamanlamak yalnızca sayacı kurar, yani ilk çalıştırma bir aralık sonra gerçekleşir; Uygula hazır ayarı yine de hemen çalıştırır. Zamanlanmış bir hazır ayar ne sıklıkla çalıştığını, bir sonraki çalıştırmanın ne zaman olduğunu, son çalıştırmanın sonucunu ve bir Durdur düğmesini gösterir.</p>
<p>Zamanlanmış bir çalıştırma, tıklamasız bir Uygula'dır: aynı kira zorunluluğu, değiştirdiği her cisim için aynı CPU fiyatı, ve varsayılan olarak komutun tamamını çalıştırır ya da hiçbirini. <b>Kısmi çalıştırmaya izin ver</b> işaretliyken kaydedilen bir hazır ayar, atlanmak yerine havuzun karşıladığı kadar cisimde çalışır. Bir sonraki zamanlanmış çalıştırması son ulaşılan cisimden sonraki cisimden devam eder ve bir çalıştırma listenin tamamını bitirdiğinde baştan başlar; Uygula ise her zaman ilk cisimden başlar. İmparatorluğun üzerindeki önceki çalıştırma hâlâ sürüyorsa, Komuta Merkezi aboneliğinin süresi dolmuşsa ya da kısmi çalıştırma kapalıyken havuz komutun tamamını karşılayamıyorsa çalıştırma kısaltılmaz, doğrudan atlanır; hazır ayar bunu belirtir ve süresi dolmuş bir zamanlama, kira yenilenir yenilenmez kendiliğinden devam eder. Bu, panel üzerinden kurulan ve abonelik süresi dolsa da çalışmayı sürdüren gezegen ve güneş otomasyonlarından farklıdır.</p>
<p>Kaydedilen sorgu artık çalışamıyorsa, örneğin hedeflediği oyuncu ortadan kalktıysa, zamanlama durur ve hazır ayar bunu belirtir. Eşleşmeleri haritada seçen eylem zamanlanamaz, çünkü sunucuda değil tarayıcında gerçekleşir. Bir hazır ayarı silmek artık önce onay ister, sonra zamanlamasını sona erdirir. Aynı adla üzerine kaydetmek zamanlamayı korur; ancak yeni sorgu zamanlanamıyorsa zamanlama durur. Her çalıştırma, Uygula'nın yazdığı satırın aynısını kaydına yazar.</p>

<h2>Tetikleyiciler</h2>
<p>Bir hazır ayar zamanlayıcı yerine bir olayla çalışabilir. Listedeki her hazır ayarın ne zaman çalışacağını seçen bir seçici vardır: <b>Zamanlayıcıyla</b> ya da <b>Bir gezegene saldırı geliyor</b>, <b>Gezegene saldırıldı</b>, <b>Gezegen kaybedildi</b>, <b>Bir güneşe saldırı geliyor</b> ve <b>Güneşe saldırıldı</b> seçeneklerinden biri. Gelen saldırı, cisimlerinden birine yönelik düşman fırlatmasıdır; fırlatıldığı anda fark edilir, yani ulaşmadan önce. Bir hazır ayar ya tetikleyiciyle ya zamanlayıcıyla çalışır, ikisiyle birden asla: bir olay seçmek zamanlayıcısını durdurur, zamanlamak da tetikleyicisini durdurur. İzlemelerin tetikleyicisi yoktur.</p>
<p>İlk olay tetikleyiciyi kurar ve hazır ayar <b>${b.triggerDelaySeconds} saniye</b> sonra çalışır; böylece art arda gelen varışlar tek bir çalıştırmaya dönüşür. Tetiklendikten sonra tetikleyici, çalıştırma ne yaparsa yapsın, <b>${b.triggerCooldownMinutes} dakika</b> boyunca olayları yok sayar. Hazır ayarın satırı, olayları daha ne kadar yok sayacağını gösterir.</p>
<p>Tetiklenen bir çalıştırma, tıklamasız Uygula'dır: aynı kira şartı, değişen cisim başına aynı CPU fiyatı, kaydedildiği gibi kısmi yürütme ve kayıtta aynı satır. Bu satırı Kayıtlar'da susturmak tetikleyiciyi durdurmaz.</p>
<p>Bir sorgunun iki parçası yalnızca tetikleyiciler için vardır. Gezegen ve güneş filtresi <b>olayın yakınında, en fazla</b> bir uzaklık, olayın yaşandığı yere yakın cisimleri tutar ve <b>bir noktaya şu uzaklıkta</b> ile birlikte kullanılamaz. Gezegen eylemi <b>Olayın gerçekleştiği cisme gönder</b>, sondaların bir yüzdesini olayın yaşandığı cisme gönderir; cisim başka bir oyuncuya aitse fiyatı ${b.cpuCostHostile} CPU'dur. Tetikleyici çalıştığında o cisim artık yoksa çalıştırma atlanır ve hazır ayar bunu belirtir. İkisinden birini kullanan sorgu ne uygulanabilir ne de zamanlanabilir.</p>
<p>Örneğin <b>Bir gezegene saldırı geliyor</b>, <b>olayın yakınında, en fazla</b> 30 ve <b>Olayın gerçekleştiği cisme gönder</b> %40 ile, saldırı ulaşmadan önce yakındaki gezegenlerden takviye gönderir.</p>

<h2>İzlemeler</h2>
<p><b>Bana haber ver</b> eylemi her özne için sunulur. Tek bir sayısı vardır, <b>en az eşleşme</b>, 1 ile ${b.watchThresholdMax} arasında. İzlemenin Uygula düğmesi yoktur: hazır ayar olarak kaydet ve diğerleri gibi zamanla, <b>${b.commandScheduleMinMinutes} dakika</b> ile <b>${b.commandScheduleMaxHours} saat</b> arasında.</p>
<p>Eşleşme sayısı bu sayıya ulaşınca izleme, kaydına "İzleme" başlıklı tek bir satır yazar; satır hazır ayarı ve sayıyı belirtir. <b>Göster</b> düğmesi haritayı ilk eşleşmeye götürür. Diğer satırlar gibi Abonelikler altında ("Diğer" grubu) susturulabilir ve açıksa anlık bildirimlere ulaşır.</p>
<p>İzleme yalnızca koşul sağlanmıyorken sağlanır hâle geçtiğinde uyarır, ardından <b>${b.watchDedupHours} saat</b> susar. Bu sürede olan yükselme yok sayılır, ertelenmez: bir sonraki uyarı için eşleşme sayısı belirlenen sayının altına düşmeli ve ${b.watchDedupHours} saat dolduktan sonra ona yeniden ulaşmalıdır.</p>
<p>Bir izleme ön ayarında <b>Bana e-postayla da haber ver</b> kutusu bulunur; hesabında doğrulanmış bir e-posta adresi olduğunda kullanılabilir. İşaretliyken, kayıt satırını yazan uyarı ayrıca bir e-posta da gönderir, aynı kuralla: bir uyarı bir kayıt satırı ve en fazla bir e-postadır. Tüm izlemeler toplamında UTC gününde en fazla <b>${b.watchEmailsPerDay}</b> izleme e-postası alırsın; bunun ötesinde kayıt satırı yine yazılır, yalnızca e-posta atlanır. Uyarıdan sonraki bir saat içinde gönderilemeyen e-posta bırakılır. Her e-postada, e-postayı yalnızca o izleme için kapatan bir bağlantı vardır; izleme Kayıtlar'a yazmaya devam eder. Yeni galaksi e-postası ayarı izleme e-postalarını etkilemez, bağlantı da yeni galaksi e-postalarını etkilemez.</p>
<p>Zamanlamalar gibi izlemeler de abonelik süresi dolmuşken kontrol yapmaz, yenilenince devam eder. Hazır ayar son kontrolün sonucunu ve bir uyarıdan sonra uyarının ne zaman verildiğini, izlemenin ne kadar süre sessiz kalacağını gösterir.</p>

<h2>Araştırma sırası</h2>
<p>Komuta Merkezi ayrıca <b>Teknoloji</b> paneli için bir araştırma sırası yürütür: en fazla <b>${b.researchQueueMax}</b> teknoloji seviyesi, dakikada bir enerjiyle sırayla satın alınır. Abonelik bittiği sürece duraklar ve kayıtlarını korur. Ayrıntılar <a href="/tr/wiki/energy-and-tech">Enerji ve teknoloji ağacı</a> sayfasında.</p>

<h2>Büyük imparatorluklar</h2>
<p>Bir komut en fazla ${b.commandBatchSize} değişiklikten oluşan dilimler hâlinde çalışır ve cisimlerinin sonuna varana kadar sürer; filtreler yol boyunca canlı sonda sayılarına göre yeniden denetlenir. Çalıştırma bittiğinde kaydına tek bir satır düşer. Uygula'ya basmak, komut sonrasında kaç cisme dokunursa dokunsun, <a href="/tr/wiki/automation">otomasyon</a> sayfasında anlatılan patlama kısıtına karşı tek bir eylem sayılır.</p>`,
      related: ["automation", "planets", "suns", "cosmetics"],
    },
  ];
}
