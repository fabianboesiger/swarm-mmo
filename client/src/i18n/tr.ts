// Kataloğun Türkçe sürümü.
//
// `Catalog` olarak yazıldığı için derleyici eksik ya da fazla her anahtarı bildirir.
// Şema en.ts'teki İngilizce sürümdür; burada yalnızca dil vardır.
//
// Sayılar tr-TR ile biçimlendirilir, yani binler noktayla ayrılır (1.000); locale.ts
// içindeki BCP47'ye bakınız.
//
// en.ts'te olduğu gibi: React yok, window yok. client/server.ts bu dosyayı push
// bildirimlerini oluşturmak için Node içinde yükler.
import { MAX_LEVEL } from "../constants.js";
import type { Fmt } from "./format.js";
import type { Catalog } from "./types.js";

export const tr: Catalog = {
  // ── İsimler ────────────────────────────────────────────────────────────────────
  // Türkçede sayıdan sonra isim tekil kalır ("38 gezegen"), ama tek başına çoğul
  // gerekir. Katalog her iki biçimi de taşır; sayıyla birlikte kullanan cümleler tekili
  // seçer.
  "noun.planet": (f: Fmt, n: number) => f.plural(n, "gezegen", "gezegen"),
  "noun.sun": (f: Fmt, n: number) => f.plural(n, "güneş", "güneş"),
  "noun.blackhole": (f: Fmt, n: number) => f.plural(n, "kara delik", "kara delik"),
  "noun.base": (f: Fmt, n: number) => f.plural(n, "üs", "üs"),
  "noun.comet": (f: Fmt, n: number) => f.plural(n, "göktaşı", "göktaşı"),
  "noun.probe": (f: Fmt, n: number) => f.plural(n, "sonda", "sonda"),
  "noun.superProbe": (f: Fmt, n: number) => f.plural(n, "süper sonda", "süper sonda"),
  "noun.megaprobe": (f: Fmt, n: number) => f.plural(n, "mega sonda", "mega sonda"),
  "noun.credit": (f: Fmt, n: number) => f.plural(n, "kredi", "kredi"),
  "noun.member": (f: Fmt, n: number) => f.plural(n, "üye", "üye"),

  // ── Düğme kenarındaki etiketler ────────────────────────────────────────────────
  // En fazla dokuz karakter ve tek kelime: etiket yuvarlak düğmenin alt kenarını izler,
  // ne satır atlar ne de kırpılır. i18n.test.ts bunu her dil için denetler. "Komuta
  // Merkezi" değil "Komuta" olmasının nedeni budur.
  "rim.help": "Yardım",
  "rim.focus": "Odak",
  "rim.ranks": "Sıralama",
  "rim.clan": "Klan",
  "rim.tech": "Teknoloji",
  "rim.command": "Komuta",
  "rim.skins": "Kaplama",
  "rim.logs": "Kayıtlar",
  "rim.chat": "Sohbet",
  "rim.account": "Hesap",

  // ── Aynı düğmelerin ipuçları ───────────────────────────────────────────────────
  "topbar.help": "Nasıl oynanır",
  "topbar.focus": "Odak",
  "topbar.ranks": "Sıralama",
  "topbar.clan": "Klan",
  "topbar.tech": "Teknoloji yükseltmeleri",
  "topbar.command": "Komuta Merkezi",
  "topbar.skins": "Özelleştir",
  "topbar.logs": "Kayıtlar",
  "topbar.chat": "Sohbet",
  "topbar.account": "Hesap",

  // ── Panel başlıkları ───────────────────────────────────────────────────────────
  "panel.logs": "Kayıtlar",
  "panel.chat": "Sohbet",
  "logs.empty": "Henüz kayıt yok",
  "logs.push": "Anlık bildirimler",
  "logs.subscriptions": "Abonelikler",
  "logs.group.planets": "Gezegenler",
  "logs.group.suns": "Güneşler",
  "logs.group.blackHoles": "Kara delikler",
  "logs.group.clan": "Klan",
  "logs.group.other": "Diğer",

  // ── Odak paneli ────────────────────────────────────────────────────────────────
  "panel.focus": "Odak",
  "focus.quickFocus": "Hızlı odak",
  "focus.section.bodies": "Cisimlerim",
  "focus.section.movements": "Hareketler",
  "focus.bodies.empty": "Henüz cisim yok",
  "focus.movements.empty": "Henüz yolda bir şey yok",
  "focus.col.eta": "Varış",
  "focus.movement.attack": "Saldırılar",
  "focus.movement.move": "Hareket",
  "focus.movement.support": "Takviye",
  "focus.movement.incomingSupport": "Gelen takviye",
  "focus.movement.incomingAttack": "Gelen saldırılar",
  "focus.tab.comet": "Göktaşları",

  // ── Komuta Merkezi ─────────────────────────────────────────────────────────────
  "cc.subject.planet": "Gezegenler",
  "cc.subject.sun": "Güneşler",
  "cc.subject.blackhole": "Kara delikler",
  "cc.subject.base": "Üsler",

  "cc.filter.probes_gt.planet": "sonda >",
  "cc.filter.probes_gt.sun": "süper sonda >",
  "cc.filter.probes_gt.blackhole": "mega sonda >",
  "cc.filter.probes_gt.base": "süper sonda >",
  "cc.filter.probes_gt.operand0": "şundan fazla",
  "cc.filter.probes_lt.planet": "sonda <",
  "cc.filter.probes_lt.sun": "süper sonda <",
  "cc.filter.probes_lt.blackhole": "mega sonda <",
  "cc.filter.probes_lt.base": "süper sonda <",
  "cc.filter.probes_lt.operand0": "şundan az",
  "cc.filter.in_galaxy": "şu galakside",
  "cc.filter.in_galaxy.operand0": "galaksi",
  "cc.filter.within_radius": "bir noktaya şu uzaklıkta",
  "cc.filter.within_radius.operand0": "merkez x",
  "cc.filter.within_radius.operand1": "merkez y",
  "cc.filter.within_radius.operand2": "uzaklık",
  "cc.filter.within_radius.unit2": "ızgara birimi",
  "cc.filter.level_gt": "seviye >",
  "cc.filter.level_gt.operand0": "şunun üstünde",
  "cc.filter.level_lt": "seviye <",
  "cc.filter.level_lt.operand0": "şunun altında",
  "cc.filter.level_eq": "seviye =",
  "cc.filter.level_eq.operand0": "tam olarak",
  "cc.filter.max_level": (_f: Fmt) => `en yüksek seviyede (${MAX_LEVEL})`,
  "cc.filter.not_max_level": "en yüksek seviyenin altında",
  "cc.filter.can_upgrade": "yükseltmesini karşılayabiliyor",
  "cc.filter.has_upgrade_auto": "otomatik yükseltmesi var",
  "cc.filter.no_upgrade_auto": "otomatik yükseltmesi yok",
  "cc.filter.has_attack_auto.planet": "sonda otomatiği var",
  "cc.filter.has_attack_auto.sun": "süper sonda otomatiği var",
  "cc.filter.no_attack_auto.planet": "sonda otomatiği yok",
  "cc.filter.no_attack_auto.sun": "süper sonda otomatiği yok",
  "cc.filter.auto_targets_same_tier.planet": "otomatik bir gezegeni hedefliyor",
  "cc.filter.auto_targets_same_tier.sun": "otomatik bir güneşi hedefliyor",
  "cc.filter.auto_targets_upper_tier.planet": "otomatik bir güneşi hedefliyor",
  "cc.filter.auto_targets_upper_tier.sun": "otomatik kara deliği hedefliyor",
  "cc.filter.auto_threshold_gt": "otomatik eşiği >",
  "cc.filter.auto_threshold_gt.operand0": "şunun üstünde",
  "cc.filter.auto_threshold_lt": "otomatik eşiği <",
  "cc.filter.auto_threshold_lt.operand0": "şunun altında",
  "cc.filter.no_automation": "boşta (hiç otomatik yok)",
  "cc.filter.near_friendly_sun": "dost bir güneşin veya üssün yarıçapı içinde",
  "cc.filter.not_near_friendly_sun": "dost bir güneşin veya üssün yarıçapı dışında",
  "cc.filter.under_attack": "saldırı altında",
  "cc.filter.planets_in_radius_gt": "yarıçaptaki gezegenlerin >",
  "cc.filter.planets_in_radius_gt.operand0": "şundan fazla",
  "cc.filter.owner_mine": "senin",
  "cc.filter.owner_neutral": "sahipsiz",
  "cc.filter.owner_hostile": "başkasının elinde",
  "cc.filter.collapse_ready": "çökertmeye hazır",
  "cc.filter.sun_control_gte": "güneş hâkimiyetin ≥",
  "cc.filter.sun_control_gte.operand0": "en az",
  "cc.filter.sun_control_gte.unit0": "%",

  "cc.action.set_upgrade_auto": "Otomatik yükseltmeyi aç",
  "cc.action.clear_upgrade_auto": "Otomatik yükseltmeyi kaldır",
  "cc.action.upgrade_once": "Bir seviye yükselt",
  "cc.action.upgrade_max": "Gücü yettiğince yükselt",
  "cc.action.upgrade_base_once": "Bir seviye yükselt",
  "cc.action.upgrade_base_max": "Gücü yettiğince yükselt",
  "cc.action.clear_attack_auto": "Sonda otomatiğini kaldır",
  "cc.action.relay_nearest_sun": "En yakın dost güneşe otomatik kur",
  "cc.action.relay_nearest_sun.operand": "eşik",
  "cc.action.relay_picked_target": "Seçilen hedefe otomatik kur",
  "cc.action.relay_picked_target.operand": "eşik",
  "cc.action.send_nearest_sun": "En yakın dost güneşe sonda gönder",
  "cc.action.send_nearest_sun.operand": "oran",
  "cc.action.send_nearest_sun.unit": "%",
  "cc.action.send_picked_target": "Seçilen hedefe sonda gönder",
  "cc.action.send_picked_target.operand": "oran",
  "cc.action.send_picked_target.unit": "%",
  "cc.action.send_nearest_neutral_planet": "En yakın sahipsiz gezegene sonda gönder",
  "cc.action.send_nearest_neutral_planet.operand": "oran",
  "cc.action.send_nearest_neutral_planet.unit": "%",
  "cc.action.send_nearest_neutral_sun": "En yakın sahipsiz güneşe sonda gönder",
  "cc.action.send_nearest_neutral_sun.operand": "oran",
  "cc.action.send_nearest_neutral_sun.unit": "%",
  "cc.action.send_nearest_player_planet": "Seçilen oyuncunun en yakın gezegenine sonda gönder",
  "cc.action.send_nearest_player_planet.operand": "oran",
  "cc.action.send_nearest_player_planet.unit": "%",
  "cc.action.relay_black_hole": "Galaksinin kara deliğine otomatik kur",
  "cc.action.relay_black_hole.operand": "eşik",
  "cc.action.relay_picked_sun": "Seçilen güneşe otomatik kur",
  "cc.action.relay_picked_sun.operand": "eşik",
  "cc.action.clear_relay": "Süper sonda otomatiğini kaldır",
  "cc.action.send_black_hole": "Galaksinin kara deliğine süper sonda gönder",
  "cc.action.send_black_hole.operand": "oran",
  "cc.action.send_black_hole.unit": "%",
  "cc.action.send_picked_sun": "Seçilen güneşe süper sonda gönder",
  "cc.action.send_picked_sun.operand": "oran",
  "cc.action.send_picked_sun.unit": "%",
  "cc.action.send_nearest_neutral_sun_from_sun": "En yakın sahipsiz güneşe süper sonda gönder",
  "cc.action.send_nearest_neutral_sun_from_sun.operand": "oran",
  "cc.action.send_nearest_neutral_sun_from_sun.unit": "%",
  "cc.action.select_on_map": "Haritada seç",
  "cc.targetPlayer.label": "hedef oyuncu",
  "cc.targetPlayer.placeholder": "oyuncu seç",

  "cc.error.tooManyFilters": (f: Fmt, max: string) => `En fazla ${f.n(+max)} filtre.`,
  "cc.error.unknownFilter": "Bilinmeyen filtre.",
  "cc.error.filterWrongSubject": "Bir filtre bu seçime uymuyor.",
  "cc.error.filterMissingValue": "Bir filtrenin değeri eksik.",
  "cc.error.filterNeedsNumber": (_f: Fmt, label: string) => `${label} bir sayı gerektiriyor.`,
  "cc.error.operandRange": (f: Fmt, label: string, min: string, max: string) =>
    `${label} ${f.n(+min)} ile ${f.n(+max)} arasında olmalı.`,
  "cc.error.duplicateFilter": "Bu filtre zaten listede.",
  "cc.error.contradictoryFilters": "Bu iki filtre birbiriyle çelişiyor.",
  "cc.error.requiresFilter": (_f: Fmt, label: string) => `Önce "${label}" ekle.`,
  "cc.error.emptyRange": "Hiçbir cisim bu aralığa giremez.",
  "cc.error.unknownAction": "Bilinmeyen eylem.",
  "cc.error.actionWrongSubject": "Bu eylem bu seçime uymuyor.",
  "cc.error.pickSun": "Haritadan bir güneş seç.",
  "cc.error.pickPlayer": "Bir oyuncu seç.",
  "cc.error.pickTarget": "Haritadan bir hedef seç.",

  "cc.section.filter": "Filtre",
  "cc.section.action": "Eylem",
  "cc.selectOnMap": "Gökcisimleri",
  "cc.viewCentre": "Ekran merkezi",
  "cc.readout.point": (f: Fmt, x: string, y: string) =>
    `${f.n(+x)}, ${f.n(+y)} merkezli`,
  "cc.readout.galaxy": (f: Fmt, id: string) => `galaksi #${f.n(+id)}`,
  "cc.galaxyInView": "Ekrandaki galaksi",
  "cc.checkingWithServer": "Sunucuya soruluyor…",
  "cc.pickOneBody": "Önce haritadan tam olarak bir gezegen ya da güneş seç.",
  "cc.verifyToRent": "Komuta Merkezi'ni kiralamak için e-postanı doğrula.",
  "cc.chooseFilter": "Filtre seç",
  "cc.removeFilter": (_f: Fmt, label: string) => `${label} filtresini kaldır`,
  "cc.noFilters": (_f: Fmt, subject: string) => `Filtre yok: bütün ${subject}.`,
  "cc.selectedOnMap": (f: Fmt, n: string, subject: string) =>
    `${f.n(+n)} ${subject} haritada seçildi.`,
  "cc.running": (f: Fmt, action: string, n: string, subject: string) =>
    `"${action}" ${f.n(+n)} ${subject} üzerinde çalışıyor.`,
  "cc.confirmDetail": (f: Fmt, action: string, changed: string, matched: string, subject: string) =>
    `${action}: eşleşen ${f.n(+matched)} ${subject} arasından ${f.n(+changed)} tanesi değişecek.`,

  // CPU: bir komutun harcadığı havuz ve Uygula'nın neden kapalı olduğu.
  "cc.cpu.label": "CPU",
  "cc.cpu.pool": (f: Fmt, cpu: number, max: number) => `${f.n(cpu)} / ${f.n(max)}`,
  "cc.cpu.rate": (f: Fmt, perMin: number) => `+${f.n(perMin)}/dk`,
  "cc.cpu.cost": (f: Fmt, each: number, n: number, noun: string, total: number) =>
    `her biri ${f.n(each)} CPU · ${f.n(n)} ${noun} · ${f.n(total)} CPU`,
  "cc.cpu.short": (f: Fmt, needed: number, have: number) =>
    `CPU yetersiz: ${f.n(needed)} gerekli, ${f.n(have)} mevcut.`,
  "cc.cpu.ready": (f: Fmt, minutes: number) => `${f.n(minutes)} dakika içinde hazır.`,
  "cc.cpu.narrow": "Dolu bir havuz bile yetmez; filtreyi daralt ya da kısmi çalıştırmaya izin ver.",
  "cc.cpu.partial": (f: Fmt, fit: number, total: number, noun: string, needed: number, have: number) =>
    `${f.n(total)} ${noun} içinden ${f.n(fit)} tanesine uygulanır: ${f.n(needed)} CPU gerekli, ${f.n(have)} mevcut.`,
  "cc.allowPartial": "Kısmi çalıştırmaya izin ver",
  "cc.rentToApply": "Komut uygulamak için Komuta Merkezi'ni kirala.",
  "cc.boost.active": (f: Fmt, mult: number, ms: number) => `Yenilenme x${f.n(mult)}, ${f.duration(ms)} kaldı`,
  "cc.boost.buy": (f: Fmt, mult: number, hours: number, credits: number) =>
    `${f.n(hours)} saat yenilenme x${f.n(mult)} · ${f.n(credits)} kredi`,
  "cc.boost.extend": (f: Fmt, hours: number, credits: number) => `${f.n(hours)} saat uzat · ${f.n(credits)} kredi`,
  "cc.boost.buyDetail": (f: Fmt, mult: number, hours: number, credits: number) =>
    `${f.n(credits)} kredi karşılığında ${f.n(hours)} saat boyunca x${f.n(mult)} CPU yenilenmesi. Havuzun boyutu değişmez.`,
  "cc.boost.extendDetail": (f: Fmt, hours: number, credits: number) =>
    `${f.n(credits)} kredi, süren takviyeye ${f.n(hours)} saat ekler.`,

  // Kaydedilmiş sorgular.
  "cc.preset.section": "Hazır ayarlar",
  "cc.preset.name": "Hazır ayar adı",
  "cc.preset.save": "Kaydet",
  "cc.preset.saved": (_f: Fmt, name: string) => `"${name}" olarak kaydedildi.`,
  "cc.preset.saveFailed": (_f: Fmt, name: string) => `"${name}" kaydedilemedi.`,
  "cc.preset.delete": (_f: Fmt, name: string) => `${name} sil`,
  "cc.preset.full": (f: Fmt, max: number) =>
    `${f.n(max)} hazır ayar kayıtlı. Birini sil, ya da var olan bir adın üzerine kaydet.`,
  "cc.preset.every": (f: Fmt, minutes: number) => `Her ${f.n(minutes)} dk`,
  "cc.preset.nextRun": (f: Fmt, ms: number) => `sonraki ${f.duration(ms)} içinde`,
  "cc.preset.minutesUnit": "dk",
  "cc.preset.schedule": "Zamanla",
  "cc.preset.scheduleFor": (_f: Fmt, name: string) => `${name} zamanla`,
  "cc.preset.scheduleMinutes": (_f: Fmt, name: string) => `${name} çalıştırmaları arasındaki dakika`,
  "cc.preset.stop": "Durdur",
  "cc.preset.stopFor": (_f: Fmt, name: string) => `${name} zamanlamasını durdur`,
  "cc.preset.scheduleFailed": (_f: Fmt, name: string) => `"${name}" zamanlanamadı.`,
  "cc.preset.status.ran": (f: Fmt, changed: number, at: number) =>
    `Son çalıştırma ${f.ago(at)}: ${f.n(changed)} değişti.`,
  "cc.preset.status.partial": (f: Fmt, changed: number, at: number) =>
    `Son çalıştırma ${f.ago(at)}: ${f.n(changed)} değişti, CPU bitince durdu. Sonraki çalıştırma oradan devam eder.`,
  "cc.preset.partialMarker": "kısmi",
  "cc.preset.status.noCpu": (f: Fmt, at: number) => `Son çalıştırma ${f.ago(at)}: atlandı, yeterli CPU yok.`,
  "cc.preset.status.rentLapsed": (f: Fmt, at: number) =>
    `Son çalıştırma ${f.ago(at)}: atlandı, abonelik sona erdi. Yenilenince devam eder.`,
  "cc.preset.status.busy": (f: Fmt, at: number) =>
    `Son çalıştırma ${f.ago(at)}: atlandı, önceki çalıştırma hâlâ sürüyordu.`,
  "cc.preset.status.invalid": (f: Fmt, at: number) =>
    `Zamanlama durduruldu ${f.ago(at)}: bu sorgu artık çalıştırılamıyor.`,

  // Eşleşme listesi ve haritada seçilen hedefin yanındaki okuma.
  "cc.matchesCount": (f: Fmt, total: number) => `Eşleşmeler (${f.n(total)})`,
  "cc.col.id": "ID",
  "cc.col.level": "Seviye",
  "cc.col.probes": "Garnizon",
  "cc.sortBy": (_f: Fmt, column: string) => `${column} ölçütüne göre sırala`,
  "cc.noTarget": "hedef yok",
  "cc.targetPlanet": (f: Fmt, id: number) => `gezegen #${f.n(id)}`,
  "cc.targetSun": (f: Fmt, id: number) => `güneş #${f.n(id)}`,

  // ── Paneller ───────────────────────────────────────────────────────────────────
  "panel.leaderboard": "Sıralama",
  "panel.player": "Oyuncu",
  "panel.tech": "Teknoloji yükseltmeleri",
  "ranks.tabPlayers": "Oyuncular",
  "ranks.tabClans": "Klanlar",
  "ranks.player": "Oyuncu",
  "ranks.clan": "Klan",
  "ranks.energy": "Enerji",
  "ranks.members": "Üye",
  "ranks.noPlayers": "Henüz oyuncu yok",
  "ranks.noClans": "Henüz klan yok",
  "player.guest": "Misafir",

  "chat.joinClanToUse": "Klan sohbetini kullanmak için bir klana katıl",
  "chat.empty": "Henüz mesaj yok",
  "chat.placeholderClan": "Klanına mesaj…",
  "chat.placeholderGlobal": "Bir mesaj yaz…",
  "chat.tabGlobal": "Genel",
  "chat.tabClan": "Klan",
  "chat.send": "Gönder",
  "chat.translateToggle": "Mesajları çevir",
  "chat.translatedFrom": (_f: Fmt, language: string) => `Çevrildiği dil: ${language}`,
  "chat.showOriginal": "Orijinali göster",
  "chat.showTranslation": "Çeviriyi göster",
  "chat.translateNeedsDownload": (_f: Fmt, languages: string) => `Çeviri için (${languages}) tarayıcının bir kerelik indirme yapması gerekiyor.`,
  "chat.translateNeedsDetector": "Çeviri için tarayıcının bir kerelik indirme yapması gerekiyor.",
  "chat.translateDownload": "İndir",
  "chat.translateDownloading": (_f: Fmt, percent: number) => `Çeviri modeli indiriliyor: %${percent}`,
  // ── Patch notes ─────────────────────────────────────────────────────────────
  "patchNotes.heading": "Yama Notları",
  "patchNotes.readAll": "Bütün yama notlarını gör",

  "tips.heading": "İpucu",
  "tips.next": "Sıradaki ipucu",
  "tips.dontShow": "Bir daha gösterme",
  "tips.sendModifiers.title": "Halka Olmadan Gönder",
  "tips.sendModifiers.body":
    "Sürüklerken bir rakamı basılı tutarak halkayı atla: 1 ile 9 garnizonun %10 ile %90'ını, 0 ise tamamını gönderir. Hedefi almaya tam yetecek kadarını göndermek için C'yi basılı tut.",
  "tips.automation.title": "Kalıcı Emirler",
  "tips.automation.body":
    "Sürüklerken BOŞLUK tuşunu basılı tutarsan bir kez saldırmak yerine otomasyon kurarsın. Kaynak, eşiğin üstünde olduğu her an o hedefe kendi başına saldırır.",
  "tips.boxSelect.title": "Birden Fazla Gezegen Seç",
  "tips.boxSelect.body":
    "B kutu seçimini açıp kapatır; bu moddayken çizilen kutu, Shift'i basılı tutmadıkça seçimini değiştirir. Ctrl ya da Cmd ile sürüklemek modu açmadan bir kutu çizer ve her zaman seçime ekler.",
  "tips.pan.title": "Kamerayı Hareket Ettirmek",
  "tips.pan.body":
    "WASD ya da yön tuşları görüntüyü kaydırır. Tekerlek yakınlaştırır, + ve - da öyle. Fırlatma sürüklemesi sırasında ekranın kenarı da görüntüyü kaydırır.",
  "tips.touch.title": "Dokunmatik Kontroller",
  "tips.touch.body": "Menüsü için bir gök cismine dokun; bir şey seçiliyken bile menüsü veya sahibinin kartı için parmağını üzerinde tut. Gezegeninden ya da güneşinden bir hedefe sürükle, sonra çarkta Gönder'e bas; halkadan dışarı sürüklemek ayarı geri alır. Bir seçim varken kendi cisimlerine dokunmak onları ekler ya da çıkarır. Kutu ve Kutu+ seçim kutusu çizer; iki parmakla yakınlaştır.",
  "tips.install.title": "Uygulama Olarak Kur",
  "tips.install.body":
    "SWARM'ı ana ekranına ekle. Tarayıcı çubukları olmadan, tam ekran açılır.",
  "tips.invite.title": "Arkadaş Davet Et, Kredi Kazan",
  "tips.invite.body": (f: Fmt, reward: number, energy: number) =>
    `Davet bağlantın Kişiselleştir panelinde. Bağlantını izleyen biri ${f.n(energy)} toplam enerjiye ulaştığında ${f.n(reward)} kredi kazanırsın ve ödeme alacağın davet sayısında sınır yok.`,
  "tips.borderToll.title": "Sınır Geçişlerini Seç",
  "tips.borderToll.body": (f: Fmt, graceDays: number, decayPerDay: number, openDays: number) =>
    `Yeni oyuncuları koruyan bir galaksiye ilk ${f.n(graceDays)} gün boyunca ulaşılamaz. Bundan sonra bedel günde %${f.n(decayPerDay)} düşer ve ${f.n(openDays)}. günde 0'a ulaşır. Bir galaksinin ise hiç sınırı olmaz.`,
  "tips.instability.title": "Galaksiler Sonsuza Dek Sürmez",
  "tips.instability.body": (f: Fmt, instabilityDays: number, startRate: number) =>
    `Bir galaksinin kara deliği ${f.n(instabilityDays)} gün sonra dengesizleşir ve kendi garnizonunu tüketmeye başlar, ilk gün ${f.n(startRate)} mega sonda ve sonraki her gün iki katı. 0'a ulaşırsa galaksi çöker ve kimseye ödeme yapmaz.`,
  "tips.collapse.title": "Bir Galaksiyi Çökertmek",
  "tips.collapse.body": (f: Fmt, megaprobes: number) =>
    `Bir kara deliği çökertmek için ${f.n(megaprobes)} mega sondanın orada olması ve galaksideki her güneşin sende ya da bir klan müttefikinde olması gerekir. Nerede olursa olsun sahip olduğun her güneşe kalıcı olarak dakikada 1 enerji ekler ve galakside bir güneş tutan her klan arkadaşı da bunu kazanır.`,

  "quest.heading": "Görevler",
  "quest.show": "Görevleri göster",
  "quest.hide": "Görevleri gizle",
  "quest.conquerPlanet.title": "Bir gezegen ele geçir",
  "quest.conquerPlanet.body":
    "Kendi gezegeninden hedef gezegene sürükle ve bırak. Bir halka çıkar: kaç sonda göndereceğini seçmek için halkayı çevir, sonra bırak. (Kısayol: sürüklerken 0 tuşunu basılı tutarsan hepsi gider.)",
  "quest.conquerPlanet.bodyTouch":
    "Kendi gezegeninden hedef gezegene sürükle ve parmağını kaldır. Bir halka çıkar: kaç sonda göndereceğini seçmek için çevir, sonra Gönder'e bas. Ya da gezegenine dokun, Gönder'i seç ve hedefe dokun.",
  "quest.expand.title": "Genişle",
  "quest.expand.body": (f: Fmt, count: number) =>
    `${f.n(count)} gezegenin olana kadar tarafsız gezegenleri ele geçir. Gezegenin üstündeki sayı garnizonudur; ondan büyük her sürü gezegeni alır.`,
  "quest.gather.title": "Sonda topla",
  "quest.gather.body":
    "Gezegenlerinden birinden kendi başka bir gezegenine sürükle; sondalar onun garnizonuna katılır. Her gezegenin sonda üretir, bu yüzden sondaları tek gezegende toplamak yükseltmeye ulaşmanın hızlı yoludur.",
  "quest.gather.bodyTouch":
    "Gezegenlerinden birinden başka bir gezegenine sürükle ve Gönder'e bas, ya da bir gezegene dokun, Gönder'i seç ve diğerine dokun. Sondalar onun garnizonuna katılır; yükseltmeye ulaşmanın hızlı yolu budur.",
  "quest.upgradePlanet.title": "Bir gezegeni yükselt",
  "quest.upgradePlanet.body": (f: Fmt, cost: number) =>
    `Bir gezegende ${f.n(cost)} sonda topla, üstüne tıkla ya da dokun ve menüsünden Yükselt'i seç. Yükseltmeye gücü yeten gezegen nabız gibi atar. Yüksek seviyeler daha hızlı üretir.`,
  "quest.conquerSun.title": "Bir güneş ele geçir",
  "quest.conquerSun.body": (f: Fmt, cost: number) =>
    `Gezegenlerinden birinden bir güneşe sürükle. Varışta her ${f.n(cost)} sonda 1 süper sondaya dönüşür, artan kaybolur. Güneşin üstündeki sayı onu savunan süper sonda sayısıdır; bundan fazlası gerekir.`,
  "quest.skip": "Eğitimi atla",
  "quest.skipTitle": "Eğitim atlansın mı?",
  "quest.skipDetail": (_f: Fmt, amount: string) =>
    `Tüm görevler tamamlandı olarak işaretlenir ve kalan ödülleri, ${amount}, ödenmez. Klan, Teknoloji, Komuta ve Kaplama hemen görünür.`,
  "quest.skipConfirm": "Eğitimi atla",
  "quest.toast.complete": (_f: Fmt, title: string, reward: string) =>
    `Görev tamamlandı: ${title}. +${reward}`,
  "quest.toast.unlocked": (_f: Fmt, names: string) =>
    `Üst çubukta yeni: ${names}.`,

  "tech.velocity": "Hız",
  "tech.construction": "İnşa",
  "tech.defense": "Savunma",
  "tech.toughness": "Dayanıklılık",
  "tech.conversion": "Dönüşüm",
  "tech.assault": "Saldırı",
  "tech.salvage": "Kurtarma",
  "tech.navigation": "Seyrüsefer",
  "tech.terraforming": "Terraform",
  "tech.velocity.desc": (_f: Fmt, x: string) => `${x}× sürü hızı`,
  "tech.construction.desc": (_f: Fmt, x: string) => `${x}× üretim hızı`,
  "tech.defense.desc": (_f: Fmt, x: string) => `güneş veya üslerin yakınında ${x}× savunma`,
  "tech.toughness.desc": (_f: Fmt, pct: string) => `kayıpların %${pct} kadarı geri gelir`,
  "tech.conversion.desc": (_f: Fmt, pct: string) => `süper sondalar %${pct} daha ucuz`,
  "tech.assault.desc": (_f: Fmt, x: string) => `güneş veya üslerin yakınında ${x}× saldırı`,
  "tech.salvage.desc": (_f: Fmt, pct: string) => `saldırı kayıplarının %${pct} kadarı geri`,
  "tech.navigation.desc": (_f: Fmt, pct: string) => `galaksiler arası %${pct} daha az kayıp`,
  "tech.terraforming.desc": (_f: Fmt, pct: string) => `gezegen seviyeleri %${pct} daha ucuz`,
  "tech.branch.economy": "Ekonomi",
  "tech.branch.offense": "Saldırı",
  "tech.branch.defense": "Savunma",
  "tech.branch.logistics": "Lojistik",
  "tech.requires": (_f: Fmt, name: string, level: number) => `${name} sv ${level} gerekir`,
  "tech.resetAll": "Bütün yükseltmeleri sıfırla",
  "tech.max": "MAX",
  "tech.energyBlurb":
    "Enerji güneşlerden gelir. Yükseltmeler yalnızca senin ya da bir klan dostunun güneşinin veya üssünün yarıçapı içinde işe yarar.",
  "tech.energyLine": (f: Fmt, energy: number) => `Enerji: ${f.n(energy)}`,
  "tech.collapseBonus": (f: Fmt, count: number, rate: number) =>
    `${f.n(count)} çöküş, her güneş artık 1 yerine ${f.n(rate)} veriyor`,
  "tech.level": (f: Fmt, level: number) => `Sv ${f.n(level)}`,
  "tech.energyProgress": (f: Fmt, have: number, cost: number) => `${f.n(have)} / ${f.n(cost)} enerji`,
  "tech.costEnergy": (f: Fmt, cost: number) => `${f.n(cost)} enerji`,
  "tech.refundsEnergy": (f: Fmt, amount: number) => `${f.n(amount)} enerji geri verir`,
  "tech.resetFor": (f: Fmt, cost: number) => `Bütün yükseltmeleri sıfırla · ${f.n(cost)} kredi`,
  "tech.resetConfirmDetail": (f: Fmt, cost: number, refund: number) =>
    `Her yükseltmeyi seviye 0'a sıfırlamak ve ${f.n(refund)} enerji geri almak için ${f.n(cost)} kredi harca.`,

  "common.confirm": "Onayla",
  "common.ok": "Tamam",
  "common.saving": "Kaydediliyor…",
  "common.cancel": "Vazgeç",
  "common.close": "Kapat",
  "install.label": "Install",
  "install.title": "Uygulamayı yükle",
  "install.cta": "SWARM'ı yükle",

  // ── Kurulum istemi (mobil, yükleme sırasında açılır pencere) ──────────────────────
  "installPrompt.title": "SWARM'ı yükle",
  "installPrompt.body":
    "SWARM'ı ana ekranınıza ekleyin. Tam ekran açılır, tarayıcı adres çubuğu olmadan.",
  "installPrompt.install": "Yükle",

  "install.iosHelp":
    "Tarayıcı çubuğundaki Paylaş düğmesine, ardından Ana Ekrana Ekle'ye dokun.",

  // Bağlantı durumu, soket kesikken oyun içinde gösterilir. Doğrudan ConnectPhase'ten
  // kendi durum satırı olan giriş ekranında gösterilmez.
  "conn.reconnecting":
    "Yeniden bağlanıyor. Gördüğün, bağlantı kopmadan önceki hâl; yaptığın hiçbir şey gönderilmiyor.",
  "conn.offline":
    "Bağlantı yok. Gördüğün, bağlantı kopmadan önceki hâl; yaptığın hiçbir şey gönderilmiyor.",
  // ── Klan ───────────────────────────────────────────────────────────────────────
  "panel.clan": "Klan",
  "clan.notInAClan": "Hiçbir klanda değilsin.",
  "clan.energyNote":
    "Enerji, teknoloji ve prestij asla paylaşılmaz ve kendi hesabında kalır. Katıldığın andan itibaren yükseltmelerin bir klan dostunun güneşinin veya üssünün yarıçapı içinde de işe yarar.",
  "clan.verifyToJoin": "Klan kurmak veya bir klana katılmak için e-postanı doğrula.",
  "clan.namePlaceholder": "Klan adı",
  "clan.usernamePlaceholder": "Kullanıcı adı",
  "clan.unknownClan": "Bilinmeyen klan",
  "clan.unknownPlayer": "Bilinmiyor",
  "clan.roleOwner": "Sahip",
  "clan.roleLeader": "Lider",
  "clan.promote": "Yükselt",
  "clan.demote": "Düşür",
  "clan.promoteToLeader": "Liderliğe yükselt",
  "clan.demoteToMember": "Üyeliğe düşür",
  "clan.error.emptyName": "Ad boş olamaz",
  "clan.error.playerNotFound": "Oyuncu bulunamadı",
  "clan.error.playerNotVerified": "Bu oyuncu e-postasını doğrulamamış",
  "clan.create": "Klan kur",
  "clan.disband": "Klanı dağıt",
  "clan.leave": "Klandan ayrıl",
  "clan.kick": "At",
  "clan.invite": "Davet et",
  "clan.join": "Katıl",
  "clan.decline": "Reddet",
  "clan.pendingInvites": "Bekleyen davetler",
  "clan.invitePlayer": "Oyuncu davet et",
  "clan.badgeOwner": "SAHİP",
  "clan.badgeLeader": "LİDER",
  "clan.members": "Üyeler",

  "player.focusOnMap": "Haritada göster",
  "player.clanMember": "Klan üyesi",
  "player.kickFromClan": "Klandan at",
  "player.inviteToClan": "Klana davet et",
  "player.cancelInvite": "Daveti geri çek",
  "player.planetsCount": (f: Fmt, n: number) => `Gezegenler: ${f.n(n)}`,
  "player.galaxiesCollapsed": (f: Fmt, n: number) => `Çöken galaksi: ${f.n(n)}`,
  "player.energyPerSunPerMin": (f: Fmt, rate: number) => `${f.n(rate)} enerji/güneş/dk`,
  "player.invitedYouToJoin": (_f: Fmt, clanName: string | null) =>
    clanName ? `${clanName} klanına katılmaya davet edildin` : "Klanına katılmaya davet edildin",

  // ── Hesap ──────────────────────────────────────────────────────────────────────
  "panel.account": "Hesap",
  "user.guest": "Misafir",
  "user.usernamePlaceholder": "kullanıcı adı",
  "user.editUsername": "Kullanıcı adını değiştir",
  "user.verified": "Doğrulandı",
  "user.linkEmail": "E-posta bağla",
  "user.changeEmail": "E-postayı değiştir",
  "user.error.usernameLength": (f: Fmt, max: number) => `Kullanıcı adı 1-${f.n(max)} karakter olmalı`,
  "user.error.usernameTaken": "Bu kullanıcı adı zaten alınmış",
  "user.error.usernameFailed": "Kullanıcı adı kaydedilemedi. Yeniden dene.",
  "user.guestWarning":
    "Misafir hesapları kalıcı değildir. Bir süre sonra erişimini kaybedebilirsin. Hesabını korumak için bir e-posta bağla.",
  "user.mailOnNewGalaxy": "Yeni bir galaksi doğduğunda e-posta al",
  "user.showTips": "Oyun yüklenirken bir ipucu göster",
  "user.colourVision": "Renk görme",
  "user.colourVision.default": "Varsayılan",
  "user.colourVision.protanDeutan": "Protanopi / Döteranopi (kırmızı-yeşil)",
  "user.colourVision.tritan": "Tritanopi (mavi-sarı)",
  "user.colourVision.highContrast": "Yüksek kontrast",
  "user.logOut": "Çıkış yap",
  "user.logOutGuestWarning":
    "Çıkış yapmak bu misafir hesabını bırakmak demek. E-posta olmadan geri dönüş yok ve bu cihazda yeniden oynamak için bir hesap gerekir.",
  "user.restart": "Baştan başla",
  "user.confirmRestart": "Onayla",
  "user.restartWarning": "Bu seni oyundan çıkarır ve yeni bir gezegende baştan başlatır.",
  "user.restarting": "Yeniden başlatılıyor…",
  "user.restartFailed": "Yeniden başlatma başarısız. Yeniden dene.",
  "outOfPlanets.title": "Gezegen kalmadı",
  "outOfPlanets.detail":
    "Elinde hiç gezegen, güneş, kara delik, üs ya da göktaşı kalmadı. Yeniden başlamak seni yeni bir ana gezegene yerleştirir ve kullanıcı adını, rengini, kredini, teknolojini ve prestijini korur.",

  // ── E-posta doğrulama ──────────────────────────────────────────────────────────
  "verify.sending": "Gönderiliyor…",
  "verify.sendCode": "Kod gönder",
  "verify.codeSentTo": (_f: Fmt, email: string) =>
    `Kod ${email} adresine gönderildi. 6 haneli kodu gir.`,
  "verify.codePlaceholder": "000000",
  "verify.verifying": "Doğrulanıyor…",
  "verify.verify": "Doğrula",
  "verify.error.sendFailed": "E-posta gönderilemedi",
  "verify.error.failed": "Doğrulama başarısız",
  "verify.error.badEmail": "Geçerli bir e-posta yaz",
  "verify.error.badCode": "6 haneli kodu yaz",
  "verify.enterEmail": "Giriş yapmak için e-postanı yaz",
  "verify.title": "Giriş yap veya kayıt ol",
  "verify.recoverHint": "Aynı e-posta, her cihazda hesabına geri dönmeni sağlar.",
  "verify.reEnterEmail": "Başka bir e-posta kullan",
  "verify.emailPlaceholder": "eposta@ornek.com",
  "verify.newEmailPlaceholder": "yeni-eposta@ornek.com",
  "api.verify.invalidEmail": "Geçersiz e-posta",
  "api.verify.authRequired": "Oturum anahtarı gerekli",
  "api.verify.sendFailed": "Doğrulama e-postası gönderilemedi",
  "api.verify.invalidCode": "Geçersiz kod",
  "api.verify.noPending": "Bekleyen bir doğrulama yok. Yeni bir kod iste.",
  "api.verify.expired": "Kodun süresi doldu. Yeni bir kod iste.",
  "api.verify.tooManyAttempts": "Çok fazla deneme. Yeni bir kod iste.",
  "api.verify.unavailable": "Hizmet şu an yok. Biraz sonra dene.",
  "api.verify.failed": "Doğrulama başarısız",
  "api.verify.emailTaken": "Bu e-posta zaten başka bir hesaba ait.",

  // ── İşlem e-postaları ──────────────────────────────────────────────────────────
  "email.newGalaxy.subject": "SWARM - Yeni bir galaksi doğdu!",
  "email.newGalaxy.lead": "Az önce <strong>yeni bir galaksi</strong> doğdu.",
  "email.newGalaxy.body": "Dolmadan önce payını kap.",
  "email.newGalaxy.cta": "Geri dön ve toprağını al!",
  "email.unsubscribe": "Bildirim aboneliğinden çık",
  "email.verify.subject": "SWARM doğrulama kodun",
  "email.verify.lead": "E-postanı doğrulamak için bu kodu gir:",
  "email.verify.expires": (_f: Fmt, minutes: number) => `Bu kodun süresi ${minutes} dakika içinde doluyor.`,

  // ── Kaplamalar ve mağaza ───────────────────────────────────────────────────────
  "panel.cosmetics": "Özelleştir",
  "skins.commandCenter": "Komuta Merkezi",
  "skins.rent": "Kirala",
  "skins.renew": "Uzat",
  "skins.colour": "Renk",
  "skins.colourHue": "Renk tonu",
  "skins.applyColour": "Rengi uygula",
  "skins.skins": "Kaplamalar",
  "skins.particleEffects": "Parçacık Efektleri",
  "skins.emotes": "İfadeler",
  "skins.emoteFree": "Ücretsiz",
  "skins.emoteOwned": "Sende var",
  "skins.emotesNote": (f: Fmt, minutes: number) => `Sahip olduğun herhangi bir gök cisminin çarkında İfade'yi seç. Herkes onu ${f.n(minutes)} dakika görür.`,
  "skins.equip": "Kuşan",
  "skins.equipped": "Kuşanıldı",
  "skins.copy": "Kopyala",
  "skins.copied": "Kopyalandı",
  "skins.noInvites": "Henüz davet yok.",
  "skins.generatingLink": "Bağlantın hazırlanıyor…",
  "skins.verifyToSpend":
    "Kredi harcamak ve daha fazlasını almak için e-postanı doğrula. Göktaşlarından ve görevlerden kazandığın krediler sende kalır.",
  "skins.inviteFriends": "Arkadaşlarını davet et",
  "skins.referralLine": (f: Fmt, reward: number, energy: number) =>
    `Bağlantından gelen biri toplam ${f.n(energy)} enerjiye ulaşınca ${f.n(reward)} kredi.`,
  "skins.buyFor": (f: Fmt, price: number) => `Satın al · ${f.n(price)}`,
  "skins.buyNamed": (_f: Fmt, name: string) => `${name} satın al`,
  "skins.spendDetail": (f: Fmt, price: number, before: number, after: number) =>
    `${f.n(price)} kredi harca — bakiye ${f.n(before)} → ${f.n(after)}.`,
  "skins.creditsBalance": (f: Fmt, credits: number) => `Kredi: ${f.n(credits)}`,
  "skins.packBonus": (f: Fmt, n: number) => `+${f.n(n)} bonus`,
  "skins.bonusEndsIn": (_f: Fmt, name: string, left: string) => `${name} ${left} sonra bitiyor`,
  "skins.bestValue": "En iyi değer",
  "sale.body": "Süre dolana kadar her paket ek kredi verir.",
  "sale.name.irregular": "Bonus kredi",
  "sale.name.christmas": "Noel bonusu",
  "sale.name.black-friday-2026": "Black Friday bonusu",
  "skins.inviteStats": (f: Fmt, invited: number, rewarded: number, earned: number) =>
    `Davet edilen: ${f.n(invited)} · Ödüllendirilen: ${f.n(rewarded)} · Kazanılan: ${f.n(earned)} kredi`,
  "skins.applyColourFor": (f: Fmt, price: number) => `Rengi uygula · ${f.n(price)} kredi`,

  // ── Halka menüler ──────────────────────────────────────────────────────────────
  "radial.close": "Kapat",
  "radial.cancel": "Vazgeç",
  "radial.upgrade": "Yükselt",
  "radial.build": "İnşa et",
  "radial.mark": "İşaretle",
  "radial.owner": "Sahip",
  "radial.abandon": "Terk et",
  "radial.auto": "Oto",
  "radial.select": "Seç",
  "radial.selected": "Seçildi",
  "radial.collapse": "Çökert",
  "radial.unstableIn": (_f: Fmt, duration: string) => `dengesiz, ${duration} kaldı`,
  "radial.unstableBite": (f: Fmt, count: number, duration: string) =>
    `${duration} içinde ${f.n(count)} mega sonda yiyor`,
  "radial.unstableHold": (f: Fmt, perDay: number) => `korumak için günde ${f.n(perDay)}`,
  "radial.blackHole": "Kara delik",
  "radial.intergalactic": "GALAKSİLER ARASI",
  "radial.someIntergalactic": "BAZI KAYNAKLAR GALAKSİLER ARASI",
  "radial.unreachable": "ULAŞILAMAZ",
  "radial.lostInTransit": (f: Fmt, pct: number) => `yolda %${f.n(pct)} kaybolur`,
  "radial.unreachableDetail": "o galaksi hâlâ koruma süresinde",
  "rim.give": "Ver",
  "rim.rename": "Adlandır",
  "rim.emote": "İfade",
  "rim.emoteShield": "Kalkan",
  "rim.emoteSwords": "Kılıçlar",
  "rim.emoteAngry": "Kızgın",
  "rim.emoteLaughing": "Kahkaha",
  "rim.emoteQuestion": "Soru",
  "rim.emoteExclamation": "Uyarı",
  "rim.emoteSkull": "Kafatası",
  "rim.emoteBrain": "Beyin",
  "rim.emoteBomb": "Bomba",
  "radial.takesIt": "ele geçirir",
  "radial.levelsUp": "seviye atlatır",
  "radial.needAtLeast": (f: Fmt, n: number) => `en az ${f.n(n)} gerekli`,
  "radial.nothingArrives": "hiçbir şey ulaşmaz",
  "radial.set": "Ayarla",
  "radial.upgradeCost": (f: Fmt, held: number, cost: number) => `${f.n(held)} / ${f.n(cost)} sonda`,
  "radial.collapseCost": (f: Fmt, megaprobes: number, threshold: number) =>
    `${f.n(megaprobes)} / ${f.n(threshold)} mega sonda`,
  "radial.countingSuns": "bu galaksinin güneşleri sayılıyor",
  "radial.collapseNeedsOwner": "yalnızca sahibi çökertebilir",
  "radial.sunControl": (f: Fmt, friendly: number, required: number) =>
    `${f.n(friendly)} / ${f.n(required)} güneş`,

  // ── Giriş ekranı ───────────────────────────────────────────────────────────────
  "landing.play": "OYNA",
  "landing.retry": "TEKRAR DENE",
  "landing.statusConnecting": "Sunucuya bağlanılıyor…",
  "landing.statusAccount": "Hesabın kontrol ediliyor…",
  "landing.statusGalaxy": "Galaksi yükleniyor…",
  "landing.statusEntering": "Galaksiye giriliyor…",
  "landing.tagline": "Ücretsiz uzay strateji MMO'su — galaksiyi tarayıcında fethet",
  "landing.connectFailed": "Bağlantı kurulamadı. Sunucu kapalı olabilir.",
  "landing.generatingWorld": "Dünyan oluşturuluyor…",
  "attest.checking": "Tarayıcın denetleniyor…",
  "attest.challenge": "Oynamaya devam etmek için insan olduğunu doğrula.",
  "attest.required": "Bunun için kısa bir tarayıcı denetimi gerekiyor. Tekrar dene.",
  "attest.blocked": "Tarayıcı denetimi tamamlanmıyor, bu yüzden işlemlerin reddediliyor. Betik engelleyici kullanıyorsan challenges.cloudflare.com adresine izin ver ve sayfayı yenile.",
  "api.attest.unavailable": "Tarayıcı denetimi kullanılamıyor. Daha sonra tekrar dene.",
  "api.attest.rejected": "Tarayıcı denetimi reddedildi.",
  "landing.login": "Giriş",
  "landing.skipAsGuest": "Misafir olarak oyna",
  "landing.guestFailed": "Misafir oturumu başlatılamadı.",
  "landing.spawnTimedOut": "Sunucu yanıt vermedi. Yeniden dene.",
  "landing.guestNeedsAccount": "Bu tarayıcı, misafir oyun için gereken cihaz kontrolünü engelliyor. Oynamak için e-postanla bir hesap oluştur.",
  "landing.guestDeviceTaken": "Bu cihazda zaten bir misafir hesabı var. Oynamak için e-postanla bir hesap oluştur.",
  "landing.guestNetworkLimit": "Bu ağdan bugün çok fazla misafir hesabı oluşturuldu. Oynamak için e-postanla bir hesap oluştur.",
  "landing.worldGenerating": "Dünya hâlâ oluşturuluyor. Birazdan tekrar dene.",
  "landing.navHome": "Ana sayfa",
  "landing.navHowToPlay": "Nasıl oynanır",
  "landing.navStrategy": "Strateji",
  "landing.navLeaderboard": "Sıralama",

  // ── Harita: modlar ve sürükleme göstergesi ─────────────────────────────────────
  "rim.mapDefault": "Normal",
  "rim.mapStrategic": "Stratejik",
  "rim.mapLogistics": "Lojistik",
  "rim.noAuto": "OtoKapat",
  "rim.clear": "Temizle",
  "rim.box": "Kutu",
  "rim.cursor": "İmleç",
  "canvas.cursorHelp": "Harita imleci (M): ok tuşları cisimden cisime geçer ve her birini okur",
  "rim.boxAdd": "Kutu+",

  "drag.auto": "OTO",
  "drag.firesAt": (f: Fmt, threshold: number, unit: string) =>
    `${f.n(threshold)} ${unit} olunca ateşler`,
  "drag.releaseOnTarget": "bir hedefin üstünde bırak",
  "drag.percentOfUnits": (f: Fmt, pct: number, count: number, unit: string) =>
    `%${f.n(pct)} · ${f.n(count)} ${unit}`,
  "drag.unitsAvailable": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} hazır`,
  "drag.arrivesAs": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} olarak varır`,
  "drag.upTo": (f: Fmt, count: number, unit: string) => `en çok ${f.n(count)} ${unit}`,
  "drag.takesWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · ele geçirir`,
  /** Held C on a friendly planet: the exact payload that buys it its next level. */
  "drag.levelsUpWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · seviye atlatır`,
  "drag.intergalactic": (f: Fmt, pct: number) =>
    `GALAKSİLER ARASI - yolda %${f.n(pct)} kaybolur`,
  "drag.unreachable": "ULAŞILAMAZ - o galaksi hâlâ koruma süresinde",
  "drag.legend": "o oranı göndermek için 0-9, ele geçirmek veya seviye atlatmak için C, otomatik için BOŞLUK",
  "drag.legendTouch": "kaç tane gideceğini seçmek için bırak; kadran ele geçiren ya da seviye atlatan miktarı işaretler, Oto da var",
  "drag.sourcesInRange": (f: Fmt, eligible: number, total: number, noun: string, time: string) =>
    `${f.n(total)} ${noun} içinden ${f.n(eligible)}${time ? ` · ${time}` : ""}`,

  // ── Harita: bildirimler ────────────────────────────────────────────────────────
  "toast.autoRelayAt": (f: Fmt, threshold: number) =>
    `Otomatik aktarma ${f.n(threshold)} süper sondaya ayarlandı.`,
  "toast.autoAttackAt": (f: Fmt, threshold: number) =>
    `Otomatik saldırı ${f.n(threshold)} sondaya ayarlandı.`,
  "toast.autoAttackCleared": (f: Fmt, count: number, noun: string) =>
    `${f.n(count)} ${noun} üzerindeki otomatik saldırı kaldırıldı.`,
  "toast.autoAttackSetAt": (f: Fmt, count: number, noun: string, threshold: number, unit: string) =>
    `${f.n(count)} ${noun} üzerinde otomatik saldırı ${f.n(threshold)} ${unit} olarak ayarlandı.`,
  "toast.rateLimited": (f: Fmt, seconds: number) =>
    `Aynı anda çok fazla eylem. Eylemler ${f.n(seconds)}s içinde devam edecek.`,
  "toast.smallSendsPaused": (f: Fmt, seconds: number) =>
    `Küçük gönderimler duraklatıldı. Minimumun altındaki gönderimler ${f.n(seconds)}s içinde devam edecek.`,
  "toast.smallSwarmsHeld": (f: Fmt, count: number, perSecond: number) =>
    `${f.n(count)} küçük sürü tutuldu: küçük sürü hakkı bitti. Saniyede ${f.n(perSecond)} yenilenir.`,
  "toast.autoUpgradeSet": (f: Fmt, count: number, noun: string) =>
    `${f.n(count)} ${noun} üzerinde otomatik yükseltme açıldı.`,
  "toast.autoUpgradeCleared": (f: Fmt, count: number, noun: string) =>
    `${f.n(count)} ${noun} üzerindeki otomatik yükseltme kaldırıldı.`,
  "toast.gave": (f: Fmt, count: number, noun: string, name: string) =>
    `${f.n(count)} ${noun} ${name} adlı oyuncuya verildi.`,

  // ── Bir cismi klan arkadaşına verme ────────────────────────────────────────────
  "give.pickTitle": "Şuna ver",
  "give.noClanmates": "Klanının tek üyesi sensin.",
  "give.confirmTitle": "Bir klan arkadaşına ver",
  "give.confirmDetail": (f: Fmt, count: number, noun: string, name: string) =>
    `${f.n(count)} ${noun} ${name} adlı oyuncuya devredilecek. Sondalar ve seviyeler korunur. Üzerlerindeki otomasyon silinir ve onları yalnızca ${name} geri verebilir.`,
  "give.confirm": "Ver",
  "rename.title": "Ad ver",
  "rename.placeholder": "ad",
  "rename.hint": (f: Fmt, max: number) =>
    `En fazla ${f.n(max)} karakter. Her ad yalnızca bir kez kullanılabilir. Adı kaldırmak için boş bırak.`,
  "rename.error.length": (f: Fmt, max: number) => `Bir ad en fazla ${f.n(max)} karakter olabilir`,
  "rename.error.taken": "Bu ad zaten alınmış",
  "rename.error.verify": "Ad vermek için e-postanı doğrula",
  "rename.error.failed": "Ad kaydedilemedi. Tekrar dene.",

  "flash.belowMegaprobeFloor": (f: Fmt, pct: number, floor: number) =>
    `%${f.n(pct)}, buradan bir mega sondanın tuttuğu ${f.n(floor)} süper sondanın altında.`,
  "flash.belowSuperProbeFloor": (f: Fmt, pct: number, floor: number) =>
    `%${f.n(pct)}, buradan bir süper sondanın tuttuğu ${f.n(floor)} sondanın altında.`,
  "flash.belowBorderSuperProbes": (f: Fmt, pct: number, floor: number) =>
    `%${f.n(pct)}, sınırdan sağ çıkan ${f.n(floor)} süper sondanın altında.`,
  "flash.belowBorderProbes": (f: Fmt, pct: number, floor: number) =>
    `%${f.n(pct)}, sınırdan sağ çıkan ${f.n(floor)} sondanın altında.`,
  "flash.unreachableGalaxy":
    "O galaksi hâlâ koruma süresinde. Sınırı gönderdiğin her şeyi yok eder.",
  "flash.cannotTake": (f: Fmt, count: number, unit: string) =>
    `ele geçirmek için ${f.n(count)} ${unit} gerekir`,
  /** Held C on a friendly planet this source cannot fund a level for. Doubles as the
   *  drag readout line, so the release refuses with the wording the preview showed. */
  "flash.cannotLevelUp": (f: Fmt, count: number, unit: string) =>
    `sonraki seviye için ${f.n(count)} ${unit} gerekir`,
  "flash.sunSwarmsTargets": "Güneş sürüleri yalnızca güneşlere ve kara deliklere ulaşır.",
  "flash.planetsCannotReachBlackHole":
    "Gezegenler kara deliğe ulaşamaz. Bir güneşten gönder.",

  // ── Harita: seçim çubuğu ───────────────────────────────────────────────────────
  "select.clearSelection": "Seçimi temizle",
  "select.upgrade": "Seçili gezegenleri yükselt (yalnızca gücü yetenleri)",
  "select.enableAutoUpgrade": "Seçili gezegenlerde otomatik yükseltmeyi aç",
  "select.disableAutoUpgrade": "Seçili gezegenlerde otomatik yükseltmeyi kapat",
  "select.removeAutoAttacks": "Seçimden otomatik saldırıları kaldır",
  "select.give": "Seçili cisimleri bir klan arkadaşına ver",
  "canvas.boxSelectHelp":
    "Kutu seçimi: kendi gezegenlerini seçmek için boşlukta sürükle (B), ya da kutu gezegen içermiyorsa kendi güneşlerini veya kara deliklerini. Seçime eklemek için Shift'i basılı tut.",
  "canvas.boxSelectAddHelp":
    "Kutu seçimi, ekleyerek: her kutu seçimi değiştirmek yerine ona ekler.",
  "rim.linesAll": "Çizgiler",
  "rim.linesSwarms": "Sürüler",
  "rim.linesNone": "Gizli",
  "canvas.linesAllHelp": "Çizgiler: otomasyonlar ve sürüler çizilir. Otomasyon çizgilerini gizlemek için tıklayın.",
  "canvas.linesSwarmsHelp": "Çizgiler: yalnızca uçuştaki sürüler çizilir. Tüm çizgileri gizlemek için tıklayın.",
  "canvas.linesNoneHelp": "Çizgiler: gizli. Sürüler yalnızca başı ve sayısıyla görünür. Tüm çizgileri göstermek için tıklayın.",
  "canvas.tapTargetToSend": "göndermek için bir hedefe dokun",
  "rim.zoomIn": "Yakınlaş",
  "rim.zoomOut": "Uzaklaş",
  "canvas.zoomInHelp": "Yakınlaştır (+). Yakınlaşmaya devam etmek için basılı tut.",
  "canvas.zoomOutHelp": "Uzaklaştır (-). Uzaklaşmaya devam etmek için basılı tut.",
  "radial.baseUpgradeCost": (f: Fmt, held: number, cost: number) =>
    `${f.n(held)} / ${f.n(cost)} süper sonda`,
  "canvas.raiseBaseTitle": "Üs kurulsun mu?",
  "canvas.raiseBaseDetail":
    "Bu, o hücreye sizin 1. seviye bir üs koyar. Hiçbir şeye mal olmaz, süper sonda içermez ve siz onu tedarik edene kadar bir şey üretmez. Boş iken, herhangi bir düşman yükü onu ele geçirebilir.",
  "canvas.raiseBaseConfirm": "Kur",
  "canvas.abandonBaseTitle": "Bu üs terk edilsin mi?",
  "canvas.abandonBaseDetailEmpty":
    "Üs kaldırılır ve hücresi boşalır. Hemen yeni bir üs kurabilirsin.",
  "canvas.abandonBaseDetailSupplied":
    "Üs tarafsız olur ve süper sondalarını kaybedersin. Kimseye ödeme yapmaz ve boşaldığında kaybolur.",
  "canvas.abandonBaseConfirm": "Terk et",
  "flash.raiseNoModifiers": "Üs kurmak sonda harcamaz. Tuşa basmadan bırakın.",
  "canvas.collapseBlackHole": "Kara deliği çökert",
  "canvas.collapseWarning": (f: Fmt, before: number, after: number) =>
    `Bu bütün galaksiyi, içindeki her gezegeni ve güneşi, seninkiler dahil yok eder. Bir prestij seviyesi kazanırsın: sahip olduğun her güneş kalıcı olarak ve her yerde dakikada ${f.n(before)} yerine ${f.n(after)} enerji üretir. Bu galakside güneşi olan her klan üyesi de bir seviye kazanır.`,

  // ── Komuta Merkezi, gerisi ─────────────────────────────────────────────────────
  "cc.apply": "Uygula",
  "cc.addFilter": "Filtre ekle",
  "cc.chooseFilterPlaceholder": "Filtre seç…",
  "cc.mapSelection": "Harita seçimi",
  "cc.useMapSelection": "Harita seçimini kullan",
  "cc.daysLeft": (f: Fmt, days: number) => `${f.n(days)} gün kaldı`,
  "cc.haveCredits": (f: Fmt, credits: number) =>
    `${f.n(credits)} kredin var. Daha fazlası Özelleştir panelinde.`,
  "cc.rentBlurb": (
    f: Fmt,
    monthCredits: number,
    monthDays: number,
    dayCredits: number,
    dayDays: number,
  ) =>
    `Komuta Merkezi gezegenleri, güneşleri, kara delikleri ve üsleri koşula göre seçer ve hepsine tek ` +
    `bir eylem uygular. ${f.n(monthDays)} gün için ${f.n(monthCredits)} kredi, ya da ` +
    `${f.n(dayDays)} gün için ${f.n(dayCredits)} kredi. Onunla kurduğun otomasyon, abonelik ` +
    `bittikten sonra da çalışmaya devam eder.`,
  "cc.rentFor": (f: Fmt, credits: number, days: number) =>
    `Kirala · ${f.n(credits)} kredi · ${f.n(days)} gün`,
  "cc.renewFor": (f: Fmt, credits: number, days: number) =>
    `Uzat · ${f.n(credits)} kredi · ${f.n(days)} gün`,
  "cc.rentDetail": (f: Fmt, credits: number, days: number) =>
    `${f.n(days)} günlük Komuta Merkezi erişimi için ${f.n(credits)} kredi.`,
  "cc.renewDetail": (f: Fmt, credits: number, days: number, daysLeft: number) =>
    `${f.n(credits)} kredi, kalan ${f.n(daysLeft)} güne ${f.n(days)} gün ekler.`,
  "cc.tally": (f: Fmt, matched: number, total: number, noun: string, changing: number) =>
    `${f.n(total)} ${noun} içinden ${f.n(matched)} eşleşti · ${f.n(changing)} tanesi değişecek`,
  "cc.skippedBelowFloor": (f: Fmt, skipped: number) =>
    `${f.n(skipped)} atlandı: inecek kadar büyük değil ya da küçük sürü hakkı yüzünden tutuldu`,
  "cc.countedFirst": (f: Fmt, limit: number, noun: string) =>
    `Yalnızca ilk ${f.n(limit)} ${noun} sayıldı; gerçek toplamlar daha yüksek.`,

  // ── Göreli zaman ───────────────────────────────────────────────────────────────
  "time.justNow": "az önce",
  "time.minutesAgo": (f: Fmt, n: number) => `${f.n(n)} dk önce`,
  "time.hoursAgo": (f: Fmt, n: number) => `${f.n(n)} sa önce`,
  "time.daysAgo": (f: Fmt, n: number) => `${f.n(n)} gün önce`,

  // ── Olaylar: başlıklar ─────────────────────────────────────────────────────────
  "log.title.attacked": "Gezegene saldırıldı",
  "log.title.base_raised": "Üs kuruldu",
  "log.title.base_lost": "Üs uykuda",
  "log.title.base_expired": "Üs kaldırıldı",
  "log.title.base_module": "Modül inşa edildi",
  "log.built.refinery": "Rafineri inşa edildi",
  "log.built.generator": "Jeneratör seviyesine yükseltildi",
  "log.built.reactor": "Reaktör seviyesine yükseltildi",
  "log.built.beacon": "Fener inşa edildi",
  "log.built.array": "Dizi seviyesine yükseltildi",
  "log.built.projector": "Projektör seviyesine yükseltildi",
  "log.built.shipyard": "Tersane inşa edildi",
  "log.built.warpGate": "Sıçrama Kapısı seviyesine yükseltildi",
  "log.built.bastion": "Tabya inşa edildi",
  "log.built.citadel": "Hisar seviyesine yükseltildi",

  // Base modules: the Build panel
  "module.refinery": "Rafineri",
  "module.generator": "Jeneratör",
  "module.reactor": "Reaktör",
  "module.beacon": "Fener",
  "module.array": "Dizi",
  "module.projector": "Projektör",
  "module.shipyard": "Tersane",
  "module.warpGate": "Sıçrama Kapısı",
  "module.bastion": "Tabya",
  "module.citadel": "Hisar",
  "build.line.energy": "Enerji",
  "build.line.radius": "Yarıçap",
  "build.line.launch": "Fırlatma",
  "build.line.defence": "Savunma",
  "build.title": (f: Fmt, name: string, level: number) => `${name}, seviye ${f.n(level)}`,
  "build.baseFallback": "Üs",
  "build.slotsUsed": (f: Fmt, used: number, total: number) => `${f.n(total)} yuvanın ${f.n(used)} tanesi dolu`,
  "build.economy": (f: Fmt, burn: number, pay: number) => `Dakikada ${f.n(burn)} harcar, ${f.n(pay)} enerji öder`,
  "build.nothing": "Hiçbir şey inşa edilmedi",
  "build.effect.energy": (f: Fmt, n: number) => `Dakikada ${f.n(n)} enerji`,
  "build.effect.radius": (f: Fmt, r: number) => `Teknoloji yarıçapı ${f.n(r)}`,
  "build.effect.shipyard": "Güneşlere ve kara deliklere süper sonda fırlatır",
  "build.effect.warpGate": "Fırlatmalar herhangi bir dost Sıçrama Kapısı üzerinden sıçrayabilir",
  "build.effect.defence": (f: Fmt, mult: number) => `Garnizon saldırganlara karşı x${f.n(mult)} sayılır`,
  "build.action.build": (f: Fmt, step: string, slots: number) =>
    `İnşa et: ${step} (${f.n(slots)} yuva)`,
  "build.action.upgrade": (f: Fmt, step: string, delta: number) =>
    `Yükselt: ${step} (+${f.n(delta)} yuva)`,
  "build.complete": "Tamamlandı",
  "build.reason.slots": (f: Fmt, missing: number, level: number) =>
    `${f.n(missing)} yuva daha gerekir, üssü seviye ${f.n(level)} yap`,
  "build.reason.full": (f: Fmt, missing: number, max: number) =>
    `Seviye ${f.n(max)} bir üssün sahip olduğundan ${f.n(missing)} yuva daha gerekir`,
  "build.reason.supply": "Önce üssü ikmal et",
  "build.confirmTitle": (_f: Fmt, step: string, name: string) => `${name} üzerinde ${step} inşa edilsin mi?`,
  "build.confirmDetail": (f: Fmt, slots: number) =>
    `Toplam ${f.n(slots)} yuva kullanır ve kaldırılamaz.`,
  "build.confirm": "İnşa et",
  "build.legacyNote": (f: Fmt, energy: number, radius: number) =>
    `Bu üs eski kurallara göre çalışıyor: dakikada ${f.n(energy)} enerji, yarıçap ${f.n(radius)}. İlk modülü inşa etmek onu modüllere geçirir ve tüm yuvalar boş olur.`,

  // Clan markers
  "marker.title": "Klan işareti",
  "marker.attack": "Saldırı",
  "marker.defend": "Savunma",
  "marker.supply": "İkmal",
  "marker.clear": "Temizle",
  "log.title.clan_marker": "Klan işareti",
  "log.clanMarker.attack": (_f: Fmt, name: string) => `${name} saldırı için bir gök cismi işaretledi`,
  "log.clanMarker.defend": (_f: Fmt, name: string) => `${name} savunma için bir gök cismi işaretledi`,
  "log.clanMarker.supply": (_f: Fmt, name: string) => `${name} ikmal için bir gök cismi işaretledi`,
  "clan.markers": "İşaretler",
  "clan.markersEmpty": "İşaret yok.",
  "clan.markerRow": (f: Fmt, kind: string, body: string, name: string, minutes: number) =>
    `${kind}: ${body}, ${name} koydu, ${f.n(minutes)} dk kaldı`,

  // Warp Gate jumps in the send dial
  "jump.label": "Şu kapıdan sıçra",
  "jump.none": "Yok, doğrudan uç",
  "jump.gate": (_f: Fmt, gate: string, owner: string) => `${gate} (${owner})`,
  "jump.loss": (f: Fmt, pct: number) => `Sıçramada %${f.n(pct)} kaybolur`,
  "jump.lossToll": (f: Fmt, pct: number, toll: number) => `Sıçramada %${f.n(pct)}, ardından sınırda %${f.n(toll)} kaybolur`,
  "logs.group.bases": "Üsler",
  "log.baseRaised": "Üs kuruldu",
  "log.baseLost": "Üs süper sondalarını kaybetti ve uykuya geçti",
  "log.baseExpired": "Üs çok uzun süre boş kaldı ve kaldırıldı",
  "log.capturedBase": "Sahipsiz üs ele geçirildi",
  "log.gaveBase": (f: Fmt, count: string, name: string) => `${name} kişisine ${f.n(Number(count))} üs verildi`,
  "log.receivedBase": (f: Fmt, count: string, name: string) => `${name} kişisinden ${f.n(Number(count))} üs alındı`,
  "log.title.conquered": "Gezegen alındı",
  "log.title.lost": "Gezegen kaybedildi",
  "log.title.supported": "Gezegen takviye edildi",
  "log.title.incoming": "Saldırı yolda",
  "log.title.sun_attacked": "Güneşe saldırıldı",
  "log.title.sun_conquered": "Güneş alındı",
  "log.title.sun_lost": "Güneş kaybedildi",
  "log.title.sun_supported": "Güneş takviye edildi",
  "log.title.sun_incoming": "Güneşe saldırı yolda",
  "log.title.bh_attacked": "Kara deliğe saldırıldı",
  "log.title.bh_conquered": "Kara delik alındı",
  "log.title.bh_lost": "Kara delik kaybedildi",
  "log.title.bh_supported": "Kara delik takviye edildi",
  "log.title.bh_incoming": "Kara deliğe saldırı yolda",
  "log.title.bh_unstable": "Kara delik dengesizleşti",
  "log.title.bh_collapsed": "Galaksi çöktü",
  "log.title.clan_invite": "Klan daveti",
  "log.title.clan_joined": "Yeni klan üyesi",
  "log.title.clan_kicked": "Klandan atıldı",
  "log.title.gave": "Verildi",
  "log.title.received": "Alındı",
  "log.title.meteorite": "Göktaşı alındı",
  "log.title.referral": "Davet ödüllendirildi",
  "log.title.command": "Komuta Merkezi",
  "log.title.default": "Olay",

  // ── Olaylar: metinler ──────────────────────────────────────────────────────────
  "log.incoming": (f: Fmt, name: string, probes: string) =>
    `${name} ${f.n(+probes)} sonda gönderdi`,
  "log.sunIncoming": (f: Fmt, name: string, probes: string) =>
    `${name} güneşine ${f.n(+probes)} sonda gönderdi`,
  "log.bhIncoming": (f: Fmt, name: string, probes: string) =>
    `${name} kara deliğe ${f.n(+probes)} süper sonda gönderdi`,

  "log.sentProbes": (f: Fmt, name: string, n: string) => `${name} ${f.n(+n)} sonda yolladı`,
  "log.sentSuperProbes": (f: Fmt, name: string, n: string) =>
    `${name} ${f.n(+n)} süper sonda yolladı`,
  "log.sentMegaprobes": (f: Fmt, name: string, n: string) =>
    `${name} ${f.n(+n)} mega sonda yolladı`,

  "log.repeat": (f: Fmt, sentence: string, n: string) => `${sentence} (${f.n(+n)} kez)`,

  "log.takenFrom": (_f: Fmt, name: string) => `${name} elinden alındı`,
  "log.lostTo": (_f: Fmt, name: string) => `${name} karşısında kaybedildi`,
  "log.capturedNeutralPlanet": "Sahipsiz gezegen alındı",
  "log.capturedNeutralSun": "Sahipsiz güneş süper sondalarla alındı",
  "log.capturedNeutralBlackHole": "Sahipsiz kara delik alındı",
  "log.blackHoleUnstable": (f: Fmt, hours: string) =>
    `Garnizonunu tüketiyor. Mevcut hızda ${f.n(+hours)} saat kaldı`,
  "log.blackHoleCollapsed": "Garnizon tükendi. Galaksi çöktü ve kimseye ödeme yapmadı",
  "log.collapsePrestige": (f: Fmt, rate: string) =>
    `+1 prestij. Sahip olduğun her güneş artık dakikada ${f.n(+rate)} enerji kazandırıyor`,
  "log.sunConqueredFrom": (_f: Fmt, name: string) =>
    `${name} elinden süper sondalarla alındı`,
  "log.sunLostTo": (_f: Fmt, name: string) =>
    `${name} süper sonda saldırısında kaybedildi`,

  "log.meteorite": (f: Fmt, credits: string) => `+${f.n(+credits)} kredi`,
  "log.referral": (f: Fmt, name: string, energy: string, credits: string) =>
    `${name} ${f.n(+energy)} enerjiye ulaştı. +${f.n(+credits)} kredi`,

  "log.clanInvite": (_f: Fmt, clan: string, sender: string) => `${clan} — ${sender}`,
  "log.clanJoined": (_f: Fmt, joiner: string, clan: string) => `${joiner} — ${clan}`,
  "log.clanKicked": (_f: Fmt, clan: string, leader: string) => `${clan} — ${leader}`,

  // Tek bir günlük türü çifti üç gök cismini de kapsıyor, bu yüzden cismin adı argümanda
  // değil anahtarda duruyor: her dilin ismi kendi dilbilgisinin istediği yere koyabilmesinin
  // tek yolu bu.
  "log.gavePlanet": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} gezegen ${name} adlı oyuncuya verildi`,
  "log.receivedPlanet": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} gezegen ${name} adlı oyuncudan alındı`,
  "log.gaveSun": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} güneş ${name} adlı oyuncuya verildi`,
  "log.receivedSun": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} güneş ${name} adlı oyuncudan alındı`,
  "log.gaveBlackHole": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} kara delik ${name} adlı oyuncuya verildi`,
  "log.receivedBlackHole": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} kara delik ${name} adlı oyuncudan alındı`,

  "log.command": (f: Fmt, subject: string, changed: string, matched: string) =>
    `eşleşen ${f.n(+matched)} ${subjectNoun(f, subject, +matched)} içinden ${f.n(+changed)} tanesi değişti`,
  "log.commandSkipped": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped: string,
  ) =>
    `eşleşen ${f.n(+matched)} ${subjectNoun(f, subject, +matched)} içinden ${f.n(+changed)} tanesi değişti, ${f.n(+skipped)} tanesi inemeyecek kadar küçük olduğu ya da tutulduğu için atlandı`,
  "log.commandOutOfCpu": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped?: string,
  ) =>
    `${tr["log.command"](f, subject, changed, matched)}, CPU bitince durdu${skipped && +skipped > 0 ? `, ${f.n(+skipped)} tanesi inemeyecek kadar küçük olduğu ya da tutulduğu için atlandı` : ""}`,

  // ── Reddedilen işlemler ve onaylar ────────────────────────────────────────────────
  "common.cannotUndo": "Bunun geri alınamayacağını anlıyorum.",
  "fail.clanCreate": "Klan kurulamadı. İsim alınmış olabilir.",
  "fail.clanLeave": "Klandan ayrılınamadı.",
  "fail.clanDisband": "Klan dağıtılamadı.",
  "fail.clanJoin": (f: Fmt, max: number) =>
    `Klana katılınamadı. Bir klanda en fazla ${f.n(max)} üye olabilir ve bu klan dolu olabilir.`,
  "fail.skipTutorial": "Eğitim atlanamadı.",
  "fail.clanDecline": "Davet reddedilemedi.",
  "fail.clanInvite": "Davet reddedildi. Klan dolu olabilir ya da oyuncu zaten davetli veya bir klanda.",
  "fail.clanWithdraw": "Davet iptal edilemedi.",
  "fail.clanRole": "Rol değiştirilemedi.",
  "fail.clanKick": "Oyuncu klandan çıkarılamadı.",
  "fail.chatSend": "Mesaj gönderilmedi.",
  "fail.chatTooFast": "Çok hızlı gönderiyorsun. Birkaç saniye bekle.",
  "fail.chatDuplicate": "Bu mesajı az önce gönderdin.",
  "fail.cosmetic": "Değişiklik uygulanamadı.",
  "fail.emote": "İfade reddedildi.",
  "fail.purchase": "Satın alma reddedildi. Kredi harcanmadı.",
  "fail.checkout": "Ödeme sayfası açılamadı. Tekrar dene.",
  "fail.techUpgrade": "Yükseltme reddedildi. Enerji harcanmadı.",
  "fail.techReset": "Sıfırlama reddedildi. Kredi harcanmadı.",
  "fail.setting": "Ayar kaydedilemedi.",
  "fail.upgrade": "Yükseltme reddedildi.",
  "fail.abandon": "Terk etme reddedildi.",
  "fail.build": "İnşa reddedildi.",
  "fail.jump": "Sıçrama reddedildi.",
  "fail.send": "Gönderim reddedildi.",
  "fail.marker": "İşaret reddedildi.",
  "fail.collapse": "Çöküş reddedildi. Hiçbir şey yok edilmedi.",
  "fail.give": "Devir reddedildi. Hiçbir şey el değiştirmedi.",
  "fail.rent": "Komuta Merkezi satın alımı reddedildi. Kredi harcanmadı.",
  "fail.boost": "Takviye satın alımı reddedildi. Kredi harcanmadı.",
  "fail.presetDelete": (_f: Fmt, name: string) => `"${name}" silinemedi.`,
  "confirm.disbandTitle": "Klanı dağıt",
  "confirm.disbandDetail": (_f: Fmt, name: string) => `${name}, bekleyen davetleriyle birlikte silinir ve tüm üyeler klandan ayrılır. Eski klan üyeleriyle birlikte tutulan güneşler yeniden hesaplanır ve el değiştirebilir.`,
  "confirm.leaveTitle": "Klandan ayrıl",
  "confirm.leaveDetail": (_f: Fmt, name: string) => `${name} klanından ayrılırsın. Geri dönmek için yeni bir davet gerekir. Üyelerle birlikte tutulan güneşler yeniden hesaplanır ve el değiştirebilir.`,
  "confirm.kickTitle": (_f: Fmt, name: string) => `${name} oyuncusunu klandan at`,
  "confirm.kickDetail": "Geri dönmek için yeni bir davet gerekir. Birlikte tutulan güneşler yeniden hesaplanır ve el değiştirebilir.",
  "confirm.presetDeleteDetail": "Ön ayar ve zamanlaması kaldırılır.",
  "common.delete": "Sil",

  // ── Devre dışı düğme nedenleri ────────────────────────────────────────────────────
  "skins.notEnoughCredits": (f: Fmt, price: number, have: number) => `${f.n(price)} kredi gerekir. Sende ${f.n(have)} var.`,

  // ── Anlık bildirim sorunları ──────────────────────────────────────────────────────
  "logs.pushDenied": "Bu site için bildirimler tarayıcı ayarlarında engellenmiş.",
  "logs.pushFailed": "Bildirimler açılamadı. Tekrar dene.",

  // ── Komuta Merkezi sonucu ─────────────────────────────────────────────────────────
  "cc.ran": (_f: Fmt, action: string) => `"${action}" çalıştı. Neyi değiştirdiği Kayıtlar'da.`,
  "cc.runFailed": (_f: Fmt, action: string) => `"${action}" reddedildi. Hiçbir şey değişmedi, CPU harcanmadı.`,

  // ── Sözü yenileme ──────────────────────────────────────────────────────────────
  "select.count": (f: Fmt, n: number, noun: string) => `${f.n(n)} ${noun} seçildi`,
  "canvas.mapModeTitle": (_f: Fmt, label: string) => `Harita: ${label}`,
  "clan.sentInvites": "Gönderilen davetler",
  "clan.full": (f: Fmt, max: number) => `Klan dolu (${f.n(max)} üye).`,
  "installPrompt.dontShow": "Tekrar gösterme",
  "shortcuts.title": "Klavye ve fare",
  "shortcuts.open": "Kısayol",
  "shortcuts.pan": "WASD, ya da harita imleci modu dışında ok tuşları: kamerayı hareket ettir",
  "shortcuts.zoom": "+ ve -, veya fare tekerleği: yaklaş/uzaklaş",
  "shortcuts.box": "B: kutu seçimi aç/kapat. Seçimi yaparken Shift tuşu seçime ekler",
  "shortcuts.ctrlDrag": "Ctrl veya Cmd ile sürükle: mod açmadan kutu seçimi, her zaman ekler",
  "shortcuts.digits": "Başlatma sırasında 0 ile 9: %10 ile %90 gönder, 0 hepsini gönder",
  "shortcuts.exact": "Başlatma sürüklenirken C: hedefi almaya ya da seviyesini yükseltmeye yetecek kadar gönder",
  "shortcuts.space": "Başlatma sürüklenirken Space: tek seferlik başlatma yerine otomasyon kur",
  "shortcuts.escape": "Escape: en üstteki iletişim kutusunu, paneli veya menüyü kapat, sonra seçimi temizle",
  "shortcuts.enemy": "Düşman bir gök cismine tıkla: sahibinin kartını aç",
  "shortcuts.help": "?: bu listeyi göster",
  "shortcuts.mapFocus": "M, Tab veya İmleç düğmesi: harita imleci modunu aç veya kapat. Ok tuşları sonra cisimden cisime geçer ve her birini okur",
  "shortcuts.mapShift": "Haritada Shift ve bir ok tuşu: yalnızca bununla aynı sahibe ait cisimlere geç",
  "shortcuts.mapPages": "Haritada Page Up ve Page Down: kendi cisimlerin arasında gez. Home en güçlüsüne atlar",
  "shortcuts.mapInfo": "Haritada R: çevrede ne var, yöne göre. L: bu, galakside nerede. I: gelen saldırılar",
  "shortcuts.mapSend": "Harita imleci modunda Space: cismi seçime ekle veya seçimden çıkar. Enter: oradaki bir dokunuşun yapacağını yapar, bu da seçim varsa onu gönderir",
  "a11y.mapRole": "galaksi haritası",
  "a11y.mapCursorLabel": "Galaksi haritası. Harita imleci için M'ye bas: ok tuşları cisimler arasında geçer, R çevredekileri okur, L nerede olduğunu, I gelen saldırıları söyler. Space seçer, Enter harekete geçirir. Soru işareti tüm tuşları listeler.",
  "cursor.on": "Harita imleci açık.",
  "cursor.off": "Harita imleci kapalı.",
  "cursor.empty": "Burada henüz bir şey yüklenmedi. Bir ok tuşu veya Home dene.",
  "cursor.dir.n": "kuzey",
  "cursor.dir.ne": "kuzeydoğu",
  "cursor.dir.e": "doğu",
  "cursor.dir.se": "güneydoğu",
  "cursor.dir.s": "güney",
  "cursor.dir.sw": "güneybatı",
  "cursor.dir.w": "batı",
  "cursor.dir.nw": "kuzeybatı",
  "cursor.rel.self": "seninki",
  "cursor.rel.ally": "müttefik",
  "cursor.rel.enemy": "düşman",
  "cursor.rel.neutral": "tarafsız",
  "cursor.bodyHead": (_f: Fmt, relation: string, kind: string) => `${kind} (${relation})`,
  "cursor.level": (f: Fmt, level: number) => `seviye ${f.n(level)}`,
  "cursor.owner": (_f: Fmt, name: string) => `sahibi ${name}`,
  "cursor.step": (f: Fmt, dir: string, cells: number, body: string) => `${dir}, ${f.n(cells)} hücre: ${body}`,
  "cursor.nothing": (_f: Fmt, dir: string) => `${dir} yönünde henüz bir şey yüklenmedi. Görünüm ${dir} yönüne kayıyor.`,
  "cursor.noOwn": "Haritada hiçbir şeyin yok.",
  "cursor.radarHead": (f: Fmt, radius: number) => `${f.n(radius)} hücre çevresinde`,
  "cursor.radarEmpty": (f: Fmt, radius: number) => `${f.n(radius)} hücre çevresinde bir şey yüklenmedi.`,
  "cursor.radarSector": (f: Fmt, dir: string, counts: string, nearest: number) =>
    `${dir}: ${counts}, en yakını ${f.n(nearest)} hücre`,
  "cursor.radar.self": (f: Fmt, n: number) => `${f.n(n)} kendi`,
  "cursor.radar.ally": (f: Fmt, n: number) => `${f.n(n)} müttefik`,
  "cursor.radar.enemy": (f: Fmt, n: number) => `${f.n(n)} düşman`,
  "cursor.radar.neutral": (f: Fmt, n: number) => `${f.n(n)} tarafsız`,
  "cursor.whereGalaxy": (f: Fmt, cells: number, dir: string, galaxy: bigint, toEdge: number) =>
    `Galaksi ${f.n(galaxy)}, merkezinden ${f.n(cells)} hücre ${dir} yönünde, kenarına ${f.n(toEdge)} hücre kaldı`,
  "cursor.whereCentre": (f: Fmt, galaxy: bigint, toEdge: number) =>
    `Galaksi ${f.n(galaxy)} merkezi, kenarına ${f.n(toEdge)} hücre kaldı`,
  "cursor.whereDeep": (f: Fmt, galaxy: bigint, toEdge: number, dir: string) =>
    `Boş uzay. Galaksi ${f.n(galaxy)} kenarı ${f.n(toEdge)} hücre uzakta, ${dir} yönünde`,
  "cursor.whereNowhere": "Boş uzay, yüklenmiş galaksi yok",
  "cursor.nearestOwn": (f: Fmt, cells: number, dir: string) =>
    `En yakın cismin ${f.n(cells)} hücre ${dir} yönünde`,
  "cursor.incoming": (f: Fmt, n: number) => `${f.n(n)} düşman sürüsü yolda`,
  "cursor.incomingOne": (f: Fmt, probes: number, dir: string, seconds: number, target: string) =>
    `${f.n(probes)}, ${dir} yönünden, ${f.duration(seconds * 1000)} içinde varıyor${target ? `, ${target} hedefine` : ""}`,
  "cursor.incomingNone": "Yolda düşman sürüsü yok.",
  "cursor.cannotSend": "Seçim buraya gönderemez.",
  "cursor.outOfRange": "Seçimin erişim alanı dışında.",
  "cursor.sendTime": (_f: Fmt, time: string) => `Bir gönderim ${time} sürer`,
  "cursor.changedHands": (_f: Fmt, body: string) => `El değiştirdi: ${body}`,
  "cursor.selection": (f: Fmt, n: number) => `${f.n(n)} seçili`,
  "cursor.cannotSelect": "Bu cisim seçilemez.",
  "cursor.noMenu": "Bu cismin menüsü yok.",

  // ── Keşfedilebilirlik ─────────────────────────────────────────────────────────────
  "skins.previewing": "Yalnızca önizleme. Bir düğmeye basana kadar hiçbir şey satın alınmaz veya kuşanılmaz.",
  "common.previousPage": "Önceki sayfa",
  "common.nextPage": "Sonraki sayfa",

  // ── Kozmetik adları ───────────────────────────────────────────────────────────────
  "skins.none": "Yok",

  // ── Saldırı çarkı ─────────────────────────────────────────────────────────────────
  "radial.send": "Gönder",
  "radial.clearAutoTitle": "Otomasyonu kaldır",
  "radial.clearAutoDetail": "Kaynaklar bu hedefe kendiliğinden göndermeyi bırakır. Çarktan yeniden kurabilirsin.",

  // ── Dokunma hareketleri ───────────────────────────────────────────────────────────
  "drop.cometFromSun": "Güneş sürüleri kuyrukluyıldıza ulaşamaz. Bir gezegenden gönder.",
  "drop.blackHoleFromPlanet": "Gezegenler kara deliğe ulaşamaz. Bir güneşten gönder.",
  "drop.baseFromSun": "Güneş sürüleri üsse ulaşamaz. Bir gezegenden gönder.",
  "drop.planetFromSun": "Güneş sürüleri yalnızca güneşlere ve kara deliklere ulaşır.",
  "drop.planetFromBase": "Bir tersane yalnızca güneşlere, kara deliklere ve dost sıçrama kapılarına ulaşır.",
  "toast.zoomInToLaunch": "Başlatmak için yakınlaştır. Bu kadar uzaktayken sürüklemek haritayı kaydırır.",
  "toast.tapTargetToSend": "Sondaları göndereceğin gezegene dokun. İptal için bu gezegene tekrar dokun.",
  "radial.reinforce": "Destekle",
  "canvas.tapToEditSelection": "göndermek için sürükle, eklemek ya da çıkarmak için kendi cisimlerine dokun",

  // ── Dokunma nedenleri ─────────────────────────────────────────────────────────────
  "select.allMaxed": "Seçili tüm gezegenler en yüksek seviyede, otomatikleştirilecek bir şey yok.",
  "select.noAutoToClear": "Seçili hiçbir cismin kaldırılacak otomasyonu yok.",
  "logs.showOnMap": "Haritada göster",

  // ── Çark nedenleri ────────────────────────────────────────────────────────────────
  "radial.autoUnreachable": "Bu hedefe henüz otomasyon yok: galaksisi hâlâ koruma süresinde.",

  // ── Erişilebilirlik ve klavye oyunu ────────────────────────────────────────────────
  "a11y.withUnread": (_f: Fmt, name: string) => `${name}, okunmamış`,
  "a11y.guestAccount": (_f: Fmt, name: string) => `${name}, misafir hesabı`,
  "a11y.mainNav": "Ana",
  "a11y.mapLabel": "Galaksi haritası. Gezegenlerin ve güneşlerin kontrolü için Odak panelini (F) kullanın.",
  "a11y.skipToFocus": "Odak paneline git",
  "a11y.rank": "Sıra",
  "a11y.you": "(sen)",
  "a11y.done": "tamam",
  "a11y.bodyMenu": (_f: Fmt, kind: string) => `${kind} menüsü`,
  "a11y.sortedAsc": "artan sırada sıralanmış",
  "a11y.sortedDesc": "azalan sırada sıralanmış",
  "a11y.dialSendLabel": "Gönderilecek sondalar",
  "a11y.dialThresholdLabel": "Otomasyon eşiği",
  "a11y.dialThreshold": (f: Fmt, value: number, unit: string) => `${f.n(value)} ${unit}`,
  "a11y.dialExact": (f: Fmt, label: string, probes: number) => `${label}: ${f.n(probes)} sonda`,
  "a11y.dialNothing": (f: Fmt, percent: number) => `${f.n(percent)}%, hiçbir şey ulaşmıyor`,
  "a11y.dialPercent": (f: Fmt, percent: number, sent: number, arriving: number, time: string) =>
    `${f.n(percent)}%, gönder ${f.n(sent)}, yaklaşık ${f.n(arriving)} ulaşıyor${time ? `, ${time} seyahat` : ""}`,
  "a11y.announceEvents": "Oyun olaylarını ekran okuyucular için sesle oku",
  "focus.actions": "Eylemler",
  "focus.actionsFor": (_f: Fmt, body: string) => `${body} için eylemler`,
  "focus.targets": "Hedefler",
  "focus.targetsFor": (_f: Fmt, body: string) => `${body} için hedefler`,
  "focus.selectBody": (_f: Fmt, body: string) => `${body} seç`,
  "focus.selectAll": (_f: Fmt, count: string, noun: string) => `Eşleşen ${count} ${noun} seç`,
  "focus.deselectAll": (_f: Fmt, count: string, noun: string) => `Eşleşen ${count} ${noun} seçimini kaldır`,
  "focus.showOnMap": (_f: Fmt, body: string) => `${body}, harita üzerinde göster`,
  "focus.filters": "Filtre",
  "focus.filters.active": "Filtre (açık)",
  "focus.filter.search": "ID veya ad",
  "focus.filter.minProbes": "En az sonda",
  "focus.filter.minLevel": "Seviye başlangıç",
  "focus.filter.maxLevel": "Seviye bitişi",
  "focus.filter.galaxy": "Galaksi",
  "focus.filter.galaxyAny": "Herhangi biri",
  "focus.filter.galaxyN": (_f: Fmt, id: string) => `Galaksi ${id}`,
  "focus.filter.auto": "Otomasyon",
  "focus.filter.clear": "Filtreleri temizle",
  "focus.auto.any": "Herhangi biri",
  "focus.auto.upgradeOn": "Otomatik yükseltme açık",
  "focus.auto.upgradeOff": "Otomatik yükseltme kapalı",
  "focus.auto.attackOn": "Otomatik saldırı açık",
  "focus.auto.attackOff": "Otomatik saldırı kapalı",
  "focus.auto.relayOn": "Rölesi açık",
  "focus.auto.relayOff": "Rölesi kapalı",
  "focus.count": (_f: Fmt, shown: string, total: string, noun: string) => `${shown} / ${total} ${noun}`,
  "focus.col.distance": " Mes.",
  "focus.bodies.noMatch": "Filtreyle eşleşen hiçbir şey yok.",
  "focus.targets.note": "Bu gövdenin yakınındaki hedefler harita üzerinde yüklendi, en yakını önce.",
  "focus.targets.empty": "Henüz erişim alanında hiçbir şey yüklenmedi.",
  "focus.targets.heading": "Hedefler",
  "focus.targets.count": (_f: Fmt, n: string) => `${n} hedef listelendi`,
  "focus.rel.self": (_f: Fmt, kind: string) => `Senin ${kind}`,
  "focus.rel.ally": (_f: Fmt, kind: string) => `Klan ${kind}`,
  "focus.rel.enemy": (_f: Fmt, kind: string) => `Düşman ${kind}`,
  "focus.rel.neutral": (_f: Fmt, kind: string) => `Tarafsız ${kind}`,
  "focus.target.garrison": (f: Fmt, probes: number) => `${f.n(probes)} sonda`,
  "focus.target.distance": (f: Fmt, cells: number) => `${f.n(cells)} hücre uzakta`,
  "focus.target.travel": (_f: Fmt, time: string) => `${time} seyahat`,
  "focus.target.toll": (f: Fmt, pct: number) => `sınırda ${f.n(pct)}% kayıp`,
  "focus.target.outOfRange": "erişim alanı dışında",
  "focus.target.takesIt": (f: Fmt, probes: number) => `${f.n(probes)} sonda onu alır`,
  "focus.target.levelsUp": (f: Fmt, probes: number) => `${f.n(probes)} sonda onu seviye yükseltir`,
  "focus.target.send": "Gönder…",
  "focus.target.sendTo": (_f: Fmt, target: string) => `${target} gönderiyor`,

  // ── Moderasyon ────────────────────────────────────────────────────────────────────
  "panel.moderation": "Moderasyon",
  "mod.section": "Moderasyon",
  "mod.badge": "Mod",
  "mod.action": "İşlem",
  "mod.duration": "Süre",
  "mod.reason": "Neden (zorunlu)",
  "mod.needsSecond": "İkinci bir moderatör gerekir. Başka bir moderatör onayladığında çalışır.",
  "mod.propose": "Öner",
  "mod.apply": "Uygula",
  "mod.proposed": "Öneri gönderildi. Başka bir moderatör onayladığında çalışır.",
  "mod.done": "Tamam.",
  "mod.failed": "Moderasyon işlemi başarısız oldu.",
  "mod.removeDetail": "Bu oyuncunun sahip olduğu her şey tarafsız olur, otomasyonları ve klan üyeliği silinir; oyuncu e-posta adresi ve cihazıyla birlikte kalıcı olarak yasaklanır.",
  "mod.resetAutomationsDetail": "Bu oyuncunun tüm aktarıcı ve yükseltme otomasyonlarını siler ve Komuta Merkezi hazır ayarlarının zamanlamasını kaldırır.",
  "mod.kind.warn": "Uyar",
  "mod.kind.deleteChat": "İletiyi sil",
  "mod.kind.resetName": "Adı sıfırla",
  "mod.kind.mute": "Sustur",
  "mod.kind.unmute": "Susturmayı kaldır",
  "mod.kind.ban": "Yasakla",
  "mod.kind.liftBan": "Yasağı kaldır",
  "mod.kind.resetAutomations": "Otomasyonları sıfırla",
  "mod.kind.remove": "Oyundan kaldır",
  "mod.kind.grant": "Moderatör yapıldı",
  "mod.kind.revoke": "Artık moderatör değil",
  "mod.kind.dismissReports": "Şikâyetler reddedildi",
  "mod.kind.unknown": "Bilinmeyen işlem",
  "mod.proposals": "İkinci moderatörü bekleyenler",
  "mod.noProposals": "Bekleyen yok.",
  "mod.proposedBy": (_f: Fmt, name: string) => `${name} önerdi`,
  "mod.withdraw": "Geri çek",
  "mod.approve": "Onayla",
  "mod.log": "Moderasyon kaydı",
  "mod.noLog": "Henüz moderasyon işlemi yok.",
  "mod.by": (_f: Fmt, name: string) => `${name} tarafından`,
  "mod.byTwo": (_f: Fmt, name: string, approver: string) => `${name} tarafından, ${approver} onayıyla`,
  "mod.owner": "sahip",
  "mod.delete": "Sil",
  "mod.deleteTitle": "Bu ileti silinsin mi?",
  "mod.chatDeleteReason": "Sohbet kuralları",
  "ban.title": "Yasaklandın",
  "ban.permanent": "Oyundan kaldırıldın.",
  "ban.until": (_f: Fmt, left: string) => `Yasağın ${left} sonra bitiyor.`,
  "ban.device": "Bu hesap veya cihaz artık oynayamaz.",
  "ban.reason": (_f: Fmt, reason: string) => `Neden: ${reason}`,
  "ban.automationsRun": "Yasaklı olduğun sürece otomasyonların çalışmaya devam eder.",
  "warning.title": "Bir moderatörden uyarı",
  "warning.dismiss": "Anladım",
  "player.removed": "Oyundan kaldırıldı",
  "player.bannedFor": (_f: Fmt, left: string) => `Yasaklı, ${left} sonra bitiyor`,
  "player.mutedFor": (_f: Fmt, left: string) => `Susturulmuş, ${left} sonra bitiyor`,
  "chat.muted": (_f: Fmt, left: string) => `Susturuldun. ${left} sonra bitiyor.`,
  "fail.chatMuted": "Susturuldun ve sohbette yazamazsın.",
  "fail.banned": "Yasaklandın.",
  "mod.reports": "Şikâyetler",
  "mod.noReports": "Açık şikâyet yok.",
  "mod.reportCount": (f: Fmt, n: number) => f.plural(n, `${f.n(n)} şikâyet`, `${f.n(n)} şikâyet`),
  "mod.openCard": "Kartı aç",
  "mod.dismiss": "Reddet",
  "mod.dismissReason": "İncelendi, işlem yok",
  "report.button": "Şikâyet et",
  "report.title": (_f: Fmt, name: string) => `${name} oyuncusunu şikâyet et`,
  "report.detail": "Şikâyetleri yalnızca moderatörler görür. Bir moderatör bu oyuncuya işlem uyguladığında ya da şikâyeti reddettiğinde kapanır.",
  "report.category": "Neden",
  "report.text": "Ne oldu? (isteğe bağlı)",
  "report.send": "Şikâyeti gönder",
  "report.sent": "Şikâyet moderatörlere gönderildi.",
  "report.failed": "Şikâyet gönderilemedi.",
  "report.already": "Bu oyuncuyu zaten şikâyet ettin.",
  "report.cat.cheating": "Hile veya bot",
  "report.cat.chat": "Küfürlü sohbet",
  "report.cat.name": "Saldırgan ad",
  "report.cat.griefing": "Rahatsız etme (griefing)",
  "report.cat.other": "Diğer",
  "report.cat.automatic": "Otomatik: hız sınırı",

  // ── Sayfa başlığı ─────────────────────────────────────────────────────────────────
  "a11y.pageTitle": "Swarm MMO oyna",
};

/** Komuta Merkezi özetinin saydığı isim. */
function subjectNoun(f: Fmt, subject: string, count: number): string {
  if (subject === "sun") return tr["noun.sun"](f, count);
  if (subject === "blackhole") return tr["noun.blackhole"](f, count);
  if (subject === "base") return tr["noun.base"](f, count);
  return tr["noun.planet"](f, count);
}
