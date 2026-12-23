# Devam notları

Son güncelleme: 11.11.2026 (dağıtım kuralları yeniden karara bağlandı, `--yaz` **uygulandı — 29 belge**; commit edildi ve push edildi)

**Sıradaki adım sende:** `node scripts/tutarsizlik-rapor.mjs` (salt okuma) ile Alacaklar / Borçlar ve firma ekstrelerine bak. Yazmanın bıraktığı iki gerçek kalem aşağıda, "Yazma sonrası beş uyarı" bölümünde: İSTANBUL PASLANMAZ ₺28.000 ve sipariş `excel-222` ₺1.200.

**İkinci adım sende:** Excel yedeği canlıda bir kez denenmeli — Ayarlar → **Şimdi Yedek Al** (görseller dahil işaretli DEĞİL). Sonuç mesajı `Excel kopyası: panzehir-tablo-….xlsx` diyorsa iş tamam; Drive'daki dosyayı açıp göz gezdir. Yerelde Drive / `CRON_SECRET` ortam değişkenleri olmadığı için bu yol çalıştırılamadı (dosyanın kendisi sentetik veriyle üretilip doğrulandı). `.env.local` yalnızca istemci tarafı Firebase ayarlarını taşıyor — `dagitim-gecmis.mjs` ve `tutarsizlik-rapor.mjs` yerelde çalışır (PIN ile), yedek / Excel yolu çalışmaz.

## ⚠️ Ev bilgisayarına geçerken

**Aşama 3 iş bilgisayarında yazıldı ve push edildi. Ev bilgisayarındaki 06.11 tarihli, push edilmemiş Aşama 3 çalışması geçersiz: orada `git stash` ile kenara al, sonra `git pull` yap. Birleştirmeye çalışma — iki uygulama aynı dosyalara (`lib/dagitim.ts`, `components/OutstandingList.tsx`, `lib/db.ts`) dokunuyor.**

Aynı durum 04.11'de tersi yönde yaşandı: Aşama 2 iki bilgisayarda ayrı ayrı yazıldı, ev sürümü esas alındı, iş bilgisayarındaki sürüm `yerel-asama2-04-11` dalında duruyor (silinmedi, birleştirilmedi).

## 11.11.2026'da yapılanlar

### Dağıtım kuralları yeniden karara bağlandı (uygulandı: `--yaz`, 29 belge)

10.11'de yazılan betiğin kuru çalıştırması okundu. Çıkan kararlar ve kodda karşılıkları:

1. **`--pesin-de` kaldırıldı.** `[PT]` (Toplam = Peşin) kayıtlar — özellikle gider kalemleri — doğru kaydedilmiş sayılıyor; harcama / peşin işlem olarak kalıyorlar, betikte onları dönüştüren yol artık yok.
2. **Tedarikçi ödemesi borç kaydına TAŞINMIYOR.** Eski yol ödemenin parasını borç kayıtlarının `odemeler` dizisine taşıyıp ödeme kaydını çöp kutusuna atıyordu (ve "geri getirilirse para iki kez sayılır" uyarısı gerekiyordu). Artık kasa kaydı **yerinde kalıyor**, `dagitim` (`hedefTur: "kayit"`) ile açık borca bağlanıyor. **Hedef kayda hiç dokunulmuyor** — bütün değişiklik parayı getiren kayıtta. Çöp kutusu riski tamamen kalktı.
3. **Gider kalemine yapılan her ödeme harcamadır, asla avans olmaz.** Toplam boş girilmiş gider kayıtları `toplamTutar = alinanTutar` yapılıyor (`[GD]`); gider kaleminin cari bakiyesi sıfırlanıyor. **Kasa formu da düzeltildi:** gider kalemi seçilip Toplam boş bırakılırsa otomatik Toplam = Peşin yazılıyor, kayıt tahsilat / avans yoluna hiç girmiyor.
4. **Açık borcu olmayan tedarikçiye Toplam boş ödeme peşin alıştır** (`[PA]`, örn. SDS REKLAM ₺3.000), avans değil → `toplamTutar = alinanTutar`.
5. **İki firmanın türü gider kalemi yapılıyor:** MUSTAFA EKİNCİ - KREDİ KARTI ÖDEMELERİ, ALİ AKIN ŞAHSİ. Betikte `TUR_DEGISIMI` listesinde; isim eşleşmesi tire / boşluk farklarına takılmasın diye harf-rakam dışı karakterler atılarak yapılıyor, eşleşme bulunamazsa `--yaz` durur.
6. TANIDIK REKLAM ₺15.000 avans olarak kalıyor (`[AK]`: gelen, açık kalem yok → yazılmaz). EBRU REKLAM ₺7.050 peşin satış olarak kalıyor (`[PT]`). NAKİT KAPAMA ve PANZEHİR HESAP KAPAMA gider kalemi olarak kalıyor, bakiyeleri `[GD]` ile sıfırlanıyor.

**Kod tarafında asıl değişiklik: dağıtımın işareti.** `lib/dagitim.ts dagitimToplamlari` işareti eskiden yalnızca parayı getiren kaydın `yon`'undan okuyordu; bu yüzden giden bir ödemenin dağıtımı borcun kalanını **artırıyordu**. Artık işaret hedefin yönüne göre: para kalemle **aynı yönde** akıyorsa kalanı düşürür (tedarikçi ödemesi açık borcu kapatır), **ters yönde** akıyorsa artırır (iade). Sipariş her zaman "gelen" yönlü bir kalem; hedef listede yoksa eski davranış korunuyor, bu yüzden **mevcut verideki hiçbir sayı değişmiyor** (fark kontrolü bunu doğruluyor). Yanında:

- `acikHedefler` giden yönde artık sipariş listelemiyor (sipariş bir satıştır; borç tarafında kalem olmaz). Uygulama bu dalı zaten hiç çağırmıyordu, tanım artık tek yerde.
- `avans` yönlü okunuyor: `cariEtkileri`'nde müşteriden fazla alınan para bizim borcumuz (−), tedarikçiye fazla ödenen para bizim alacağımız (+).
- `firmaAvansi` / `avansDusumleri` yalnızca gelen parayı sayıyor — yeni siparişe düşen avans müşteri avansıdır.
- `tur: "tahsilat"` artık giden parada da kullanılıyor (parası açık borçlara dağıtılmış ödeme). Ekranda "Ödeme" diye okunması için `kayitTuruEtiketi()` geldi (Çöp Kutusu ve Excel yedeği onu kullanıyor; Arşiv / Kasa rozetleri `ozelKayitMi` arkasında olduğu için tahsilatı hiç göstermiyor).
- `scripts/tutarsizlik-rapor.mjs` kendi işaret kopyasını ve avans işaretini aynı kurala getirdi; sınıflar `kesin [P0] [AV] · şüpheli [GD] [PA] · bilgi [AK] [PT] [PK] [SP] [VR]` oldu ve firma türlerini motora veriyor.

**Betik artık üç grup yazıyor** (`--yaz` üçünü birlikte uygular, kuru çıktıda ayrı ayrı görünürler): 1. firma türü → gider, 2. dağıtım (`tur="tahsilat"` + `dagitim`), 3. peşine çevirme (`toplamTutar = alinanTutar`, `durum: "tamamlandi"` — `lib/db.ts kasaKaydiVerisi` ile aynı kural). Kuru çıktıya ayrıca **gider kalemi bakiye kontrolü** (yazma sonrası sıfırlanmayanlar) ve gruplanmış "YAZILACAKLAR" listesi eklendi.

**Doğrulama artık veriyi yeniden okuyup motoru baştan kuruyor:** yazılanlar plana uyuyor mu, hiçbir kalemin kalanı eksiye düştü mü, **cari bakiyeler planın öngördüğü yerde mi** (firma bazında karşılaştırma). Yedek eskisi gibi her çalıştırmada (kuru dahil) alınıyor.

**Kuru çalıştırma okunduktan sonraki üç düzeltme (11.11, ikinci tur):**

- **ALKAN YEMEK ve OKUYAN CATRİNG tedarikçi**, gider kalemi değil (ikisinin de devir borcu var). `TUR_DEGISIMI` artık `{id?, ad, tur}` taşıyor, bu ikisi kimlikle eşleşiyor ve `→ tedarikci` olarak yazılıyor. ALKAN YEMEK'in 10.11 tarihli ₺2.500 kaydı böylece `[GD]` harcama değil `[P0]` dağıtım oluyor: devrin kalanı 7.250 → 4.750, firma bakiyesi −4.750. (Bakiye dağıtımdan **önce de** −4.750'ydi — para zaten bakiyeye yansıyordu; eski kuralda ₺2.500 harcamaya çevrildiği için bakiye −7.250'de kalıyordu.)
- **Genel kural:** türü "gider" olup **açık borcu** (devir / veresiye) olan firma otomatik tedarikçi sayılıyor — motorda `etkinTuru()`, planlama kalemleri tükettikçe sonuç kaymasın diye başlangıç durumundan bir kez hesaplanıyor. Kuru çıktı bu kuralın hangi firmalarda devreye girdiğini ayrıca yazıyor (firma türü yazılmadan).
- **Gider kalemine yazılmış `tur: "tahsilat"` kaydı kasa düzeltme kaydı sayılıyor:** `toplamTutar = alinanTutar` + **`tur` alanı kaldırılıyor** (`deleteField`), bakiye sıfırlanıyor, "elle bakılacak" listesinden çıkıyor (NAKİT KAPAMA 06.11, ₺22.600). Dağıtımı olan ya da mahsup türündeki gider kayıtları elle incelenmeye devam ediyor — tür kaldırılsa dağıtım satırları sessizce kaleme sayılmaya devam ederdi.
- `[GD]` / `[PA]` satırlarında artık "avansta kalacak" yazmıyor (kalan sıfırlandığı için avans diye bir şey kalmıyor).

### Kasa satırından tedarikçi ödemesi: giden para da dağıtılıyor

Yukarıdaki kuralın yeni girişlerde de geçerli olması için (yoksa `[PA]` / `[P0]` durumu tekrar tekrar oluşurdu). Kasa'da **tedarikçi seçilip Toplam boş + Peşin dolu** girilen çıkış artık firmanın açık borç kalemlerine dağıtılıyor — müşteri tarafıyla aynı yapı, aynı bildirim. Açık borcu yoksa kayıt peşin alış oluyor (Toplam = Peşin).

- **Sıra kuralı yeni:** giden parada önce **vadesi olan** kalemler (çek / senet) **en yakın vadeden** başlayarak, sonra vadesizler eskiden yeniye. `lib/dagitim.ts`'e `hedefSirasi()` geldi, `AcikHedef`'e `vade` alanı; gelen yöndeki sıra (düz tarih sırası, sipariş ve alacak kalemleri birlikte) **değişmedi**. Aynı sıra motorda (`scripts/_dagitim-kural.mjs`) da var, yani betik ile uygulama ayrışmıyor.
- **Tek yol korundu:** `lib/tahsilat.ts` artık `yon` alıyor (`istek.yon ?? "gelen"`), yanında `odemeYap` / `odemePlani` kısayolları. `lib/db.ts TahsilatGirdisi`'ne `yon` eklendi (varsayılan "gelen"). Kayıt yine `tur: "tahsilat"` — o tür "parası açık kalemlere dağıtılmış para hareketi" demek; ekranda giden yönde "Ödeme" yazıyor.
- Kasa formundaki iki dal (gelen tahsilat / giden ödeme) tek `if` oldu; gidende plan boş çıkarsa `toplam = pesin` ile düz kayıt yoluna düşüyor.
- **Para açık borçları aşarsa** artan avans olarak kalıyor ve bildirimde "₺… avansta kaldı" diye görünüyor — müşteri tarafındaki davranışın aynısı.
- **Borçlar'daki firma satırı düğmesi de dağıtımlı oldu** (`OutstandingList`): eskiden en eski kalemin ödeme penceresini açıyordu (`dagitimli = yon === "gelen"`), artık Alacaklar'daki gibi firma bazında ödeme penceresi açılıp tutar açık kalemlere dağıtılıyor — aynı `tahsilatYap`, `yon` prop'undan geçiyor, aynı bildirim. Düğmenin `title`'ı borçta sırayı yazıyor ("çek / senet en yakın vadeden, sonra vadesizler eskiden yeniye").
- **Kalan tek asimetri:** Borçlar'da **tek kalemin** ödeme penceresi hâlâ `tahsilEt` ile parayı doğrudan o kaydın `odemeler` dizisine yazıyor (Alacaklar'da tek kalem `tahsilatYap` + `oncelikli` ile çalışıp artanı diğer kalemlere taşıyor). Hedefi belli bir ödeme için doğru davranış olduğu için bilinçli bırakıldı; iki mekanizma aynı parayı iki kez düşürmüyor (`lib/dagitim.ts kayitKalani`).

### Yazma sonrası beş uyarı: incelendi, hiçbiri bu yazmadan kaynaklanmıyor

`--yaz` 29 belge güncelledi (26 kasa kaydı + 3 firma türü), doğrulama 5 uyarı verdi. Yedek (`import/yedek-DAGITIM-ONCESI-2026-11-11-145559.json`) üzerinden plan yeniden üretilip karşılaştırıldı — yazma öncesi ve sonrası değerler **birebir aynı**, hiçbirine dağıtım satırı eklenmemiş:

| Kayıt | Kim | Ne | Önce → sonra | Sebep |
| --- | --- | --- | --- | --- |
| `16kjFQU95MQCS591y3GD` | ERCAN FINDIK | personel ödemesi | −28.075 → −28.075 | `[--] firmaya bağlı değil`, betik dokunmadı |
| `apX5g0rQZg99DN7KXKWF` | MUHAMMET ÇIRAK | personel ödemesi | −1.000 → −1.000 | aynı |
| `nNPoXGrotCSkuxuGZ8Bo` | ERCAN FINDIK | personel ödemesi | −6.925 → −6.925 | aynı |
| `oAzwkrBhf0sju0fVRaNd` | İSTANBUL PASLANMAZ | ödeme, Toplam boş | −28.000 → −28.000 | `[P0]` ama **elle**: firmanın tek açık borcu ₺449,98, ₺28.000 sığmıyor |
| sipariş `excel-222` | HİZMET REKLAM · ULUSAL GRUP No 1047 | tutar ₺24.000, önceki ödenen ₺25.200 | −1.200 → −1.200 | Excel aktarımından geliyor, siparişe hiç ödeme yazılmamış |

**Kontrol fazla genişti, daraltıldı:** uyarı "aktif, türsüz, siparişsiz, kalanı eksi" diyordu; ama **Toplam'ı boş** olan kayıt bir *kalem* değil, saf para hareketidir (personel ödemesi, dağıtılmamış tedarikçi ödemesi) ve kalanı tanımı gereği eksidir. Kontrol artık yalnızca `toplamTutar > 0` olan kalemlere bakıyor. Kontrolün asıl aradığı şey — "aynı kalem iki kez tüketilmiş" — hiç olmamıştı: yazma sonrası halde Toplam > 0 olup kalanı eksiye düşen **sıfır** kayıt var.

**Geriye iki gerçek kalem kaldı** (veri işi, kod işi değil): İSTANBUL PASLANMAZ'a ₺28.000 ödenmiş ama karşılığında yalnızca ₺449,98 açık borç görünüyor (eksik alış kaydı), ve `excel-222` siparişinde aktarımdan gelen ₺1.200 fazla ödeme var.

### Kontroller (11.11'in tamamı için)

**`119 birim kontrolü`** (scratchpad): sekiz kodun tamamı; gider kaleminin hâlleri (borçlu gider firmasının tedarikçi sayılması, açık alacağın türü değiştirmemesi, kasa düzeltme kaydında tür kaldırılması, dağıtımlı / mahsup kayıtların elle kalması); giden yönde siparişin hedef olmaması, ters yöndeki açık kalemin hedef sayılmaması; işaret kuralının üç yönü; vade sırası (en yakın vade önce, aynı vadede tarih sırası, vadesizlerin arkada kalması, planın önce en yakın vadeli kaleme düşmesi, gelen yönde sıranın değişmemesi); hedef süzgeçleri; planlamada hedeflere dokunulmaması; tam sığmayan ödemenin yazılmaması; dört giden engeli; iki adayın aynı kalemi ikinci kez tüketmemesi; `[P0]`'ın bakiyeyi değiştirmemesi; `[GD]`/`[PA]`'nın bakiyeyi sıfırlaması; kuruş yuvarlaması; avansın yönlü cari etkisi.

**Fark kontrolü:** `lib/dagitim.ts`, `lib/siparis.ts`, `lib/kayit.ts` JS'e çevrilip motorla karşılaştırıldı — **150 rastgele senaryo, 5.735 karşılaştırma, birebir aynı**. Kontrolün gerçekten yeni kuralları denediği, derlenmiş kopyada kural geri alınarak doğrulandı: işaret eski haline çevrilince 291, vade gruplaması kaldırılınca 6 fark çıkıyor.

`tsc --noEmit`, `eslint` ve `npm run build` temiz.

## 10.11.2026'da yapılanlar

### Excel (.xlsx) yedeği: gece yedeğinin yanına okunabilir kopya (commit edildi, **canlıda denenmedi**)

Yeni `lib/server/yedekExcel.ts` → `tabloOlustur(veri)`, yedeğin zaten bellekte olan verisinden bir çalışma kitabı üretiyor (ikinci bir Firestore okuması yok). `yedekAl` JSON'u yükledikten sonra `panzehir-tablo-<tarih>-<saat>.xlsx` adıyla aynı klasöre yüklüyor.

**Dokuz sayfa:** Özet · Kasa Kayıtları · Ödemeler · Dağıtım · Siparişler · Firmalar · Banka Hesapları · Personel · Personel Hareketleri. Dizi alanları (`odemeler`, `dagitim`) kendi sayfalarında satır satır açılıyor, her satır kaynak kaydın numarasını taşıyor. Her sayfada başlık satırı donmuş, kalın, otomatik süzgeçli; para `#,##0.00`, tarihler `dd.mm.yyyy`, `createdAt` `dd.mm.yyyy hh:mm`.

- **Kimlikler okunabilir hâle getiriliyor:** banka hesabı "Ziraat · Mustafa Ekinci", personel adı, sipariş "#57 EGESER · Tabela", dağıtım hedefi kasa kaydıysa "tarih · firma · açıklama". Bulunamayan kimlik `(bulunamayan sipariş excel-9)` olarak yazılıyor, sessizce boş kalmıyor.
- **Hesaplanan kolonlar uygulamanın kendi fonksiyonlarından:** siparişte Ödenen / Kalan `siparisHesap` + `siparisOdemeleri`, kasa kaydında Kalan `kayitKalani`, Avans `avans`. İkinci bir hesap kopyası yazılmadı. Dağıtım toplamları **yalnızca silinmemiş kayıtlardan** hesaplanıyor — uygulamada da silinen kaydın dağıtımı geri alınmış sayılıyor.
- **Silinen kayıtlar listede duruyor**, "Silindi" kolonundan ayrılıyor (çöp kutusundaki veriyi de görmek için).
- **Tarih tuzağı:** exceljs tarihi mutlak zamandan okuyor (`getTime()`), bu yüzden gün başlangıcı `Date.UTC` ile kuruluyor; yerel saatle kurulsa +03 farkı bütün tarihleri bir gün geriye kaydırırdı. `createdAt` ise `trZaman` ile Türkiye duvar saatine çevrilip yazılıyor.

**Notlardaki iki tuzak da kapatıldı:** `exceljs` `dependencies`'e taşındı (`package-lock.json` yenilendi) ve xlsx **geri yükleme listesinden dışlandı** — `YedekGrubu`'na `tablo` alanı geldi (`tabloYedegiMi`), `GET /api/yedek` tablo gruplarını süzüyor, `geriYukle` bir tablo adı gelirse "Excel dosyası okumak içindir, geri yüklenemez" diye duruyor. Adı `panzehir-` ile başladığı için `temizle()`'nin 30 günlük budamasına giriyor.

**Hangi yedeklerin yanına yazılıyor:** gece yedeği (`gunluk`) ve "Şimdi Yedek Al" (`elle`). Haftalık tam yedek gece yedeğinin hemen ardından aynı veriyle alındığı için, geri yükleme öncesi yedek de okumak için değil güvenlik için olduğu için onlara tablo yazılmıyor. **Tablonun hatası yedeği başarısız saymıyor:** `YedekSonucu`'na `tablo` / `tabloHatasi` eklendi (`dosyalar` / `boyut`'a girmiyor, çünkü geri yüklenebilir dosyalar onlar), hata Ayarlar'daki durum satırında "· Excel kopyası yazılamadı" olarak görünüyor.

**Doğrulama.** `tabloOlustur` sentetik bir yedekle çalıştırıldı, dosya exceljs ile geri okunup **50 kontrol** geçti: sayfa adları ve sırası, donmuş başlık / kalın / süzgeç, sütun biçimleri, tarih ve saat çevrimi, avans (15.000 − 14.500), veresiye kaydının kalanı, personel ödemesinde kişi adı, silinmiş kaydın dağıtımının siparişe sayılmaması (excel-57 ödenen 7.500), silinmiş ödeme satırı, mahsup / kart / havale etiketleri, hak ediş (+) ile kesintinin (−) kalana etkisi, boş koleksiyonlarla da dosya üretilmesi. `tsc --noEmit`, `eslint` ve `npm run build` temiz; build'de exceljs için uyarı çıkmadı, `serverExternalPackages` gerekmedi.

**Canlıda denenmedi:** yerelde Firebase / Drive ortam değişkenleri yok. İlk deneme Ayarlar → "Şimdi Yedek Al".

### Geçmiş veri dağıtımı: `scripts/dagitim-gecmis.mjs` + `scripts/_dagitim-kural.mjs` (commit edildi, **henüz çalıştırılmadı**)

Aşama 3'ten (06.11) önce girilen "firmadan para alındı / firmaya para verildi" kayıtları düz Kasa Girişi / Çıkışı olarak yazıldı: `tur` yok, `dagitim` yok. Para cari bakiyeye yansıyor ama hiçbir açık kaleme düşmediği için Alacaklar / Borçlar'da kalemler tam tutarla duruyor. Bu iş o kayıtları uygulamanın kendi kuralıyla dağıtıyor.

**İki dosya.** Kural motoru `scripts/_dagitim-kural.mjs` içinde, veritabanına dokunmadan duruyor; `scripts/dagitim-gecmis.mjs` onu kurup çıktısını basıyor ve `--yaz` ile uyguluyor. Ayrı dosya olmasının nedeni kuralların veritabanı olmadan birim kontrolünden geçebilmesi.

**Aday kuralı kasıtlı olarak geniş:** `dagitim` taşımayan, firmaya bağlı, parası olan **her** kayıt bir kod alıyor — `tur` ne olursa olsun, Toplam ne olursa olsun. Hiçbir kayıt sessizce listeden düşmüyor. 05.11'de Kasa'ya Toplam'ı boş bırakılarak girilmiş bir tahsilat (ANATOLIA REKLAM, ₺8.000) eski süzgeçte hiçbir bölümde görünmüyordu; kodlar o yüzden böyle kuruldu.

| kod | ne | yazılır mı |
| --- | --- | --- |
| `P0` | Toplam boş / 0, yalnızca para hareketi | evet · cari bakiye **değişmez** |
| `AV` | `tur` tahsilat / mahsup, dağıtımı eksik (avans) | evet · bakiye değişmez |
| `PT` | Toplam = Alınan, cariye hiç yansımıyor | yalnızca `--pesin-de` ile · bakiye **değişir** |
| `PK` | Toplam > Alınan, para kendi kalemini kapatıyor | hayır |
| `SP` | `siparisId` var, `dagitim` yok (eski yol) | hayır |
| `VR` | `kaynak: "veresiye"` — Alacaklar / Borçlar kalemi | hayır |

**İki yazma biçimi.** Müşteri tarafında kayıt uygulamanın tahsilat biçimine çevriliyor (`tur: "tahsilat"`, `toplamTutar: 0`, `dagitim[...]`). Tedarikçi tarafında uygulamada giden parada dağıtım yok — ödeme borcun kendi kaydına yazılıyor (`lib/db.ts tahsilEt`) — bu yüzden ödemenin parası borç kayıtlarının `odemeler` dizisine taşınıyor, ödeme kaydı çöp kutusuna gidiyor. Parası açık borçlara tam sığmayan ödeme bölünmek zorunda kalacağı için hiç yazılmıyor, "elle" diye işaretleniyor.

**Taşınan ödemede tek gerçek risk Çöp Kutusu:** geri getirme hiçbir şey sormuyor, kayıt geri gelirse para iki kez sayılır (kendi tutarı + borç kalemlerine taşınan satırlar). Bu yüzden taşınan kaydın açıklamasına `[parası borç kalemlerine taşındı · GERİ GETİRME]` notu düşülüyor — Çöp Kutusu listesi açıklamayı gösteriyor — ve betik bittiğinde aynı uyarıyı yazıyor. 30 gün sonra kendiliğinden siliniyorlar.

**Yazmayı durduran engeller (tedarikçi tarafı).** Ödeme kaydı şu durumlardan birindeyse taşınmıyor, elle incelenmek üzere ayrılıyor: özel kayıt türü var · kaydın kendi ödeme satırları var · **kaydın kendi `dagitim` satırları var** (kayıt çöp kutusuna gideceği için bir iadenin siparişten düşülmesi sessizce geri alınmış olurdu) · başka bir kaydın dağıtımı bu kayda düşüyor · mahsup belgesine bağlı · vade tarihi var (çek / senet olabilir).

**Rapor artık aynı motoru okuyor.** `scripts/tutarsizlik-rapor.mjs` sınıflandırmayı kendi içinde ikinci bir kopya olarak taşıyordu; kaldırıldı, `_dagitim-kural.mjs` içindeki `sinifla` çağrılıyor. Rapor yalnızca "kesin `P0`/`AV` · şüpheli `PT` · bilgi `PK`/`SP`/`VR`" ayrımını ekliyor, böylece rapor ile yazan betik sessizce ayrışamıyor. Rapora B2 (tedarikçi tarafı, açık borçlara dağıtılmamış ödemeler) ve C2 (dağıtılmayacak adaylar) bölümleri de eklendi.

**Doğrulama.** İki kontrol takımı da scratchpad'de yazıldı ve geçti:

- **51 birim kontrolü** — altı kodun tamamı, açık hedef listesinin iki yönü ve sıralaması, kapatılan / kalanı bitmiş / arşivdeki kalemlerin hedef olmaması, planın eskiden yeniye dolması ve artanın avansta kalması, kuruş yuvarlaması, tek kaynak kuralı (`dagitim` varsa `siparisId` sayılmaz; giden dağıtım siparişin ödenenini azaltır), iki adayın aynı kalemi ikinci kez tüketmemesi, taşınan ödemenin hedef listesinden düşmesi, altı engelin her biri, cari etkileri (tahsilatta yalnızca avans, mahsupta karşı firma, gider / personel mahsubunda karşı tarafın girmemesi, transferin hiç girmemesi).
- **Fark kontrolü** — `lib/dagitim.ts`, `lib/siparis.ts`, `lib/firma.ts`, `lib/kayit.ts` `tsc` ile JS'e çevrilip motorla karşılaştırıldı: **120 rastgele senaryo, 10.643 karşılaştırma, birebir aynı** (`siparisHesap`, `kayitKalani`, `avans`, `dagitilan`, `acikHedefler` + sırası, `dagitimPlani`, `cariOzetleri` bakiyesi).

**Bilinçli tek fark, giden yön.** Uygulamanın `acikHedefler`'i siparişleri yön gözetmeden listeliyor, ama `lib/tahsilat.ts` onu yalnızca varsayılan `"gelen"` ile çağırıyor — `"giden"` dalı uygulamada hiç çalışmıyor. Motor o yönü kendisi tanımlıyor: borç tarafında sipariş hedef değil, çünkü giden parada yazma yolu ödemeyi bir kasa kaydının `odemeler` dizisine taşımak; siparişe taşınamaz. Yazma tarafına ayrıca savunma kontrolü kondu — hedef kasa kaydı değilse ya da bulunamazsa betik yazmayı durduruyor.

**Yedek:** betik kuru çalıştırmada da `firmalar`, `kasaKayitlari` ve `siparisler` koleksiyonlarının tam halini `import/yedek-DAGITIM-ONCESI-<tarih>-<saat>.json` olarak yazıyor.

**Sıradaki adım:** kuru çalıştırma. `node scripts/dagitim-gecmis.mjs` (bütün firmalar) ya da `node scripts/dagitim-gecmis.mjs --firma "ANATOLIA"` (o firmanın bütün kayıtlarının alan dökümü de basılır). PIN sorduğu için **kendi terminalinde** çalıştırılmalı. Çıktı okunup onaylanmadan `--yaz` çalıştırılmayacak.

`tsc --noEmit`, `eslint` ve `npm run build` temiz.

## 09.11.2026'da yapılanlar

### Hak ediş artık dönem SONUNDA yazılıyor (kural değişikliği, commit edildi)

**Önce çift sayım arandı, bulunamadı.** `scripts/hakedis-devreden-temizle.mjs` (yeni, salt okuma; devreden tutarıyla çakışan otomatik hak edişleri A/B/C kümelerine ayırıp listeler, `--yaz` ile siler) kuru çalıştırmada **hiç bulgu vermedi** — devreden ile hak ediş çakışması yok, `--yaz` hiç çalıştırılmadı. Betik duruyor: devreden tarihi sonradan değiştirilirse aynı kontrol tekrar gerekebilir.

**Gerçek sorun kural.** Hak ediş dönemin **başında** yazılıyordu (haftalıkta Pazartesi, aylıkta ayın 1'i), yani henüz çalışılmamış dönemin maaşı anında borç görünüyordu; kalan her hafta / ay başında erken şişiyordu. Yeni kural: **hak ediş dönem bitince yazılır** — haftalık dönemde **Cumartesi**, aylık dönemde **ayın son günü**. Satırın tarihi de artık o gün.

- Yeni `donemHakEdisGunu(donem)`: haftalıkta Pazartesi + 5 (Cumartesi), aylıkta ayın son günü (`new Date(yıl, ay, 0)`). Yanında `donemBittiMi(donem, bugün)`. **Dönem kimlikleri değişmedi** (`h<pazartesi>` / `a<yıl-ay>`), yani mevcut satırlar ve belge kimlikleri olduğu gibi geçerli; değişen yalnızca "ne zaman yazılır" ve satırın tarihi. Dönem etiketi de aynı kaldı (hafta Pazartesi–Pazar olarak yazılıyor; hak ediş günü Cumartesi).
- `uretilecekDonemler()` yeniden yazıldı: en yeni dönem artık **son biten** dönem (bugünün dönemi bitmediyse bir öncesi). Devreden sınırı aynen korundu — devreden tarihinden sonraki ilk dönemden başlıyor, devreden tarihinin içine düştüğü dönem devredene dahil sayılıyor. 26 hafta / 12 ay sınırı da bugünden geriye sayılmaya devam ediyor. Dönem karşılaştırmaları düz string (aynı türden kimliklerde sözlük sırası = tarih sırası); yeni küçük yardımcı `oncekiDonem()`.
- **Devreden tarihi olmayan personelde değişiklik:** eskiden "bugünün dönemi", şimdi "son biten dönem" yazılıyor. Böylece uygulama hafta içi açıldığında da son biten hafta yazılabiliyor — kural "yalnızca Cumartesi/Pazar açılırsa yazılır" hâline gelmiyor.
- **Gösterge yeni kurala uydu:** `HakEdisDurum`'a **`surmekte`** eklendi. Personel satırında artık "Bu hafta sürüyor · Cumartesi işlenir" / "Bu ay sürüyor · ay sonunda işlenir" yazıyor (tam açıklama `title`'da). Süren dönem hiçbir zaman "işlenmedi" sayılmıyor, çünkü `eksikler` yalnızca **bitmiş** dönemlerden oluşuyor.
- `hakEdisDurumu()` artık `{ durum, eksikler: string[] }` döndürüyor (eskiden `eksik: number`). Uyarı etiketi de değişti: "Bu hafta işlenmedi" yerine **"N dönem işlenmedi · şimdi işle"**, `title`'da dönemlerin etiketleri — yeni kuralda eksik dönemler her zaman geçmiş dönemler olduğu için "bu hafta" demek yanlış olurdu.
- Yardımcı metinler güncellendi: `PersonelFormModal` devreden tarihi açıklaması, Personel sayfası boş durum metni, `HakEdisOtomatik` başlık yorumu.

**Temizlik betiği:** yeni `scripts/hakedis-bitmemis-donem.mjs` — eski kuralla yazılmış, **dönemi henüz bitmemiş** otomatik hak edişleri (bu hafta ve Kasım) listeler; varsayılan kuru çalıştırma, `--yaz` ile siler, her çalıştırmada `personelHareketleri` + `calisanlar` yedeği alır, sonunda doğrulama yapar. Silinen dönemler kaybolmuyor: dönem bitince uygulama onları doğru tarihle yeniden yazıyor. Dönemi bitmiş ama tarihi dönem başında kalmış eski satırları **saymakla yetiniyor, dokunmuyor** (tutarlar ve kalan doğru; yalnızca ekstredeki satır tarihi eski kuralda kalıyor — istenirse ayrı bir adımda düzeltilir).

**Çalıştırıldı (09.11.2026):** kuru çalıştırma onaylandıktan sonra `--yaz` ile **11 satır silindi**, betiğin doğrulaması temiz çıktı. Silinenler bu haftanın (`h2026-11-09`, Cumartesi 14.11'de yeniden yazılacak) ve Kasım'ın (`a2026-11`, 30.11'de yazılacak) hak ediş satırlarıydı; personel kalanları bu kadar düştü. Silme öncesi yedek `import/` klasöründe duruyor (git'e girmiyor).

**45 birim kontrolü** çalıştırıldı ve hepsi geçti: hak ediş günü (Cumartesi / ay sonu, artık yıl Şubatı, yıl sonu haftası), dönem bitti mi (Pazartesi–Cuma hayır, Cumartesi–Pazar evet; ay ortası hayır, ayın son günü evet), süren dönemin üretilmemesi, devreden sınırının korunması (hafta/ay ortası, dönem başıyla aynı gün, süren dönemin içinde, ileri tarihli), devreden tarihsiz personelde son biten dönem, 26/12 sınırı, beş durum göstergesinin tamamı ve silinen bitmemiş dönemin tekrar üretilmemesi. `tsc --noEmit`, `eslint` ve `npm run build` temiz.

### Personel sayfasının düzeni: iki bölüm, tek sütun uzun satır (doğrudan commit edildi — kullanıcı isteği; localhost'ta gösterilmedi, yalnızca `tsc` / `eslint` / `build` temiz)

06.11'deki hak ediş düzeltmesinden sonra yarım kalan iş.

- **İki bölüm:** üstte **Haftalık Personel**, altta **Aylık Personel**; bölüm başlığında kişi sayısı ve o bölümün ödenecek toplamı ("Haftalık Personel · 6 kişi · Ödenecek ₺51.910"). Pasif personel en altta, ayrı bölüm ve soluk (`opacity-65`), toplamı yazılmıyor. `maasTuru()` olmayan eski kayıtlar "aylık" sayıldığı için iki bölümün toplamı her zaman aktif personelin tamamı.
- **Tek sütun, uzun satır:** iki sütunlu kart düzeni (`lg:grid-cols-2`) kalktı; her personel tam genişlikte tek satır. Soldan sağa: Ad Soyad (altında küçük "Haftalık · ₺19.650 · mesai ₺…/saat") · Son ödeme · işlenme durumu · **Kalan** (vurgulu, sağa hizalı) · Ödeme Yap, Mesai Ekle, Ekstre, `⋯`.
- **Telefonda** satır `order` ile kırılıyor: ilk satırda ad soyad ile Kalan, altında son ödeme, işlenme durumu ve butonlar. Alacaklar / Borçlar'daki `md:hidden` + `hidden md:flex` deseninin aksine **ayrı bir mobil render yazılmadı** — satır tek parça olduğu için tek DOM yetiyor, kopya markup riski yok.
- Ad soyada tıklayınca ekstre açılıyor (eskiden de öyleydi, korundu). `PersonelKarti` → `PersonelSatir`, yanında küçük `BolumBasligi`.
- `hakEdisDurumu()` artık satır başına **bir kez** çağrılıyor (eskiden aynı hesap iki kez yapılıyordu).

`tsc --noEmit`, `eslint` ve `npm run build` temiz.

### Bekleyen işlerden iki madde çıkarıldı (kullanıcı kararı)

**Drive client secret yenileme** ve **PIN değiştirme** maddeleri listeden çıkarıldı; yapılmayacak.

## 06.11.2026'da yapılanlar (iş bilgisayarında)

### Hak ediş düzeltmesi: eksik dönemler artık gerçekten işleniyor (commit `a469232`)

Personel sayfasında birçok kişide kalıcı olarak "Bu hafta / bu ay işlenmedi" yazıyordu, "şimdi işle" düğmesi de hiçbir şey yazmıyordu. İki ayrı hata:

- `lib/personel.ts` içindeki geriye dönük tamamlama sınırı (26 hafta / 12 ay) **başlangıç** tarihinden sayılıyordu. Devreden tarihi sınırdan eskiyse üretilen dönemler bugüne hiç ulaşmıyor, yani bu haftanın / bu ayın hak edişi hiç yazılmıyordu. Sınır artık **bugünden geriye** sayılıyor; bugünün dönemi her zaman üretiliyor (yeni `uretilecekDonemler()`).
- Ekranda gösterilen durum ile yazılan hak ediş ayrı yerlerden okunuyordu: `buDonemIslendi()` yalnızca "bu dönemin kaydı var mı?" diye soruyordu, ama devreden tarihi dönem ortasındaysa o dönem bilinçli olarak devredene dahil sayılıp yazılmıyor — o personeller sonsuza kadar "işlenmedi" görüyordu. Yerine `hakEdisDurumu()` geldi; hep `uretilecekDonemler`e baktığı için ekranda yazan ile yazılacak olan kopamıyor. Dört durum: **işlendi / devredene-dahil / eksik / yok**. Uyarı yalnızca gerçekten yazılacak dönem varsa görünüyor, devredene dahil dönemlerde soluk "bu hafta devredene dahil" yazıyor.

`HakEdisOtomatik` artık yazdığını söylüyor: "Maaş hak edişi işlendi · N personel · M dönem" (`bildir`) — maaş borcu kendiliğinden arttığında nedeni görünüyor.

**Dikkat:** bu düzeltmeden sonraki ilk açılışta, devreden tarihi eski olan personelin eksik dönemleri (en fazla 26 hafta / 12 ay geriye) otomatik yazıldı; personel borcu buna bağlı olarak arttı. **Rakamlar kontrol edilmeli** — her hak ediş satırı personel ekstresinden düzenlenip silinebiliyor.

39 birim kontrolü çalıştırıldı ve hepsi geçti (dönem kimliği ve başı, Pazartesi bulma, devreden tarihi yok / dönem ortasında / dönem başıyla aynı gün / ileri tarihli, sınırdan eski devreden tarihinde bugünün döneminin üretilmesi, yazılmış dönemin ikinci kez eksik sayılmaması, pasif / maaşsız, yıl sonu geçişi). `tsc --noEmit`, `eslint` ve `npm run build` temiz.

### Genel Durum sadeleşti: "Sipariş Durumu" (localhost'ta test edildi, onaylandı, commit edildi)

Sayfanın eski bölümlerinin **tamamı kaldırıldı** — üstteki dört kutu, Hazır Değerler, Ticari Alacaklar (yaşlandırma dahil), Ticari Borçlar, Vadesi Yaklaşan Ödemeler ve Personel. Hepsi başka sayfalarda (Kasa, Alacaklar, Borçlar, Banka Hesapları, Personel) zaten görünüyordu. `app/genel-durum/page.tsx` 877 → 285 satır.

Yerine iki bölüm geldi:

- **Eldeki iş:** dört kutu, her biri adet + tutar ve tamamı tıklanabilir — Üretimde, "Bitti, teslim bekliyor", "Teslim edildi, parası alınmadı", "Bu ay alınan sipariş" (ay adıyla). Üçüncü kutuda tutar bilinçli olarak sipariş tutarı değil **tahsil edilmeyen kalan**; her kutunun altında hangi rakam olduğu küçük yazıyla duruyor. Adetler Siparişler'in kendi `sekmedeMi()` tanımından geliyor, yoksa kutudaki sayı ile açılan listenin sayısı birbirinden kayabilirdi.
- **Aylık sipariş dökümü:** en yeni ay üstte — Ay / Yeni sipariş / Sipariş tutarı / Hâlâ üretimde (adet · tutar) / Teslim edildi (adet · tutar) / Tahsil edilen / Kalan alacak, en altta toplam satırı. Satıra tıklayınca Siparişler o ayla açılıyor. Grafik yok; mevcut `.rapor-tablo` stili.

- **Siparişler sayfası artık `?ay=YYYY-MM&sekme=<sekme>` parametrelerini açılışta bir kez okuyor.** `useSearchParams` **kullanılmadı**: Next 16 dokümanına göre o kanca prerender edilen bu sayfanın tamamını en yakın Suspense sınırına kadar istemci tarafına çekiyor. Onun yerine `window.location.search` okunuyor, geçersiz değer yok sayılıyor (localStorage geri yüklemesindeki desenin aynısı).
- Yazdır / PDF kaldı: başlık **"Sipariş Durumu"**, "… itibarıyla" + düzenlenme tarihi. Baskıda kutular 4'lü sırada; tablonun ekrandaki sabit genişliği baskıda kalkıyor, böylece A4'e sığıyor.
- Menüdeki yeri değişmedi (Banka Hesapları'nın altında), **etiketi "Sipariş Durumu" oldu**; yol (`/genel-durum`) aynı kaldı.
- Artık kullanılmayan kod da temizlendi: tahsilat kısayolu, yaşlandırma dilimleri, hazır değerler hesapları ve yalnızca o bölüm için yazılmış `lib/whatsapp.ts` → `firmaWaMesaji`.

### Kasa'dan "Bugün aranacaklar" şeridi kaldırıldı

Sürekli ekranda duruyordu ve gerek kalmadı. `components/BugunAranacaklar.tsx` silindi; Kasa sayfasındaki `aramaListesi` hesabı, ona bağlı `SiparisOdemeModal` ve `FirmaFormModal` ("telefon ekle") blokları ve kullanılmayan importlar da temizlendi. **WhatsApp butonu ve tahsilat notları yerinde:** `components/WhatsappButonu.tsx` ile `siparisWaMesaji()` Siparişler ve sipariş detayında, tahsilat notları da sipariş detayında çalışmaya devam ediyor.

### Aşama 3: Tahsilatların dağıtılması (localhost'ta test edildi, onaylandı, commit edildi)

**Kurgu canlı veriden okunarak yazıldı.** Ev bilgisayarının betikleri canlı veriye iki kayıt yazmış, kod bunların biçimine birebir uyduruldu (`scripts/belge-oku.mjs` ile okundu — salt okuma inceleme betiği, commit'e dahil):

- `tur: "tahsilat"` ve `dagitim: [{ hedefTur: "siparis" | "kayit", id, tutar }]`. Avans / fazla ödeme için **ayrı alan yok**: avans = `alinanTutar − Σ dagitim.tutar`.
- İki kayıt iki biçim gösteriyor, ikisi de korundu: Kasa satırından girilen tahsilat `toplamTutar: 0` + `durum: "aktif"` (EGESER, 15.000 → excel-57 7.500 + excel-38 7.500), sipariş detayından alınan ödeme `toplamTutar = alinanTutar` + `durum: "tamamlandi"` (MEGA, 3.000).
- **En önemli bulgu:** MEGA kaydında `siparisId` **excel-79**, dağıtımı **excel-19**. Yani `siparisId` artık yalnızca "nereden başlatıldı" bilgisidir. Eski kod ikisini birlikte sayıyordu; bu yüzden canlıda excel-79 3.000 TL fazla ödenmiş, excel-19 hiç ödenmemiş, EGESER'in 15.000'i de hiçbir yere yansımamış görünüyordu. **Tek kaynak kuralı** bu yüzden zorunlu.

**Yeni `lib/dagitim.ts` — dağıtımı okuyan tek yer.** Tek kaynak kuralı (`dagitim` varsa katkı yalnızca ondan, yoksa eski `siparisId`'den), `kayitKalani()` (bir kaydın kalanı artık kendi ödemelerinin yanında **ona dağıtılmış tahsilatlarla** da kapanır), `avans()`, `acikHedefler()` (sipariş + kasa kalemleri birlikte, eskiden yeniye), `dagitimPlani()`, `siparisOdemeSatirlari()`, `firmaAvansi()`, `avansDusumleri()`. `siparisOdemeleri()` buraya taşındı — `lib/siparis.ts`'te kalsa plan `siparisHesap()`'a ihtiyaç duyduğu için döngüsel import olurdu.

**Yeni `lib/tahsilat.ts` — yazmanın tek yolu.** Nereden başlatılırsa başlatılsın (Alacaklar firma satırı, Alacaklar tek kalem, sipariş detayı, Kasa satırı, Genel Durum kısayolu, mahsup) plan + yazma + bildirim mesajı buradan geçer.

- **Eskiden yeniye dağıtım**, tek kalemden başlanmışsa **o kalem başa alınır**; kalanı yoksa sıradaki en eskiye geçer (MEGA kaydının davranışı birebir bu).
- **Avans**: dağıtılmayan kısım. Yeni sipariş açılınca `addSiparis` **aynı Firestore işleminde** en eski avanstan başlayarak düşürür. Notlarda "(onaylı)" yazıyordu; 06.11'de **otomatik** olmasına karar verildi, onay sorulmuyor, yalnızca bildirim veriliyor.
- **Kasa'da firma + Toplam boş + Peşin dolu** giriş artık tahsilat sayılıp dağıtılıyor (eskiden cariye hiç yansımıyordu).
- **Mahsupta müşteri tarafı** da aynı kuralla dağıtılıyor; alan tarafın etkisi (sayılan tutar) değişmedi.
- **Silme / düzenleme:** silinen kayıt listeden düştüğü an dağıtımı da geri alınır (çöpten dönünce tekrar uygulanır) — ayrı bir geri alma kodu gerekmedi, çünkü dağıtım hep canlı kayıtlardan hesaplanıyor. Tutar düzenlenince (`yenidenDagitim`) kayıt kendi payı hesaba katılmadan baştan dağıtılır: kayıt detayı, sipariş ödemesi düzenle, mahsup.
- **Pencereler değişmedi** (yeni alan / önizleme yok). Tek yeni parça `components/Bildirim.tsx`: `₺15.000,00 → 2 siparişe dağıtıldı · ₺500,00 avansta kaldı` şeridi, `app/layout.tsx`'te duruyor, her yerden `bildir()` ile çağrılıyor.

**Zorunlu iki yan düzeltme:**

- Tahsilatta `toplamTutar` 0 olabildiği için Arşiv, Çöp Kutusu ve "Bugün girilenler" tutarı yeni `kayitTutari()` ile okuyor — yoksa Arşiv'in Giriş toplamı o 15.000'i saymazdı. `ozelKayitMi()` bilinçli olarak tahsilatı **dışarıda bırakıyor**: tahsilat gerçek bir para girişidir, Arşiv'in Gelen sekmesinde normal giriş gibi sayılır; özel yanı yalnızca cari etkisinin avansla sınırlı olması ve ekstrede borç satırı üretmemesi.
- Sipariş detayındaki "Ödemeler" listesi artık dağıtıma göre, o siparişe **düşen payı** gösteriyor (`siparisOdemeSatirlari`). Yoksa MEGA'da ödeme excel-79'da görünüp o siparişin kalanını düşürmüyordu.

**Doğrulama:** `tsc --noEmit`, `eslint`, `npm run build` temiz; **74 birim kontrolü** çalıştırıldı ve hepsi geçti — canlı verideki iki kaydın senaryosu, tek kaynak kuralı, çift sayma olmaması, plan sırası ve öncelikli kalem, avans ve sonraki siparişe düşmesi, kasa kaydına dağıtım, silinen tahsilatın dağıtımı geri alması, mahsubun iki tarafı, dağıtımı olmayan eski kayıtların bozulmaması, bildirim metni, sipariş ödeme listesi.

`scripts/tutarsizlik-rapor.mjs` yeni modele göre güncellendi (tek kaynak kuralı, avans, `cariEtkileri`); yeni **D bölümü** hedefi silinmiş ya da kaydın tutarını aşan dağıtım satırlarını arıyor. **06.11'de çalıştırıldı: tek bulgu HİZMET firmasında 1.200 TL avans**, bozuk dağıtım satırı yok.

### Kasa'ya Personel Borcu kartı + Alacaklar'da firma bazında gruplama (commit `bf37c2f`)

- Aşama 4'ten kalan tek parça: Kasa özet şeridinde **Personel Borcu** kutusu (aktif personelin kalan maaş alacağı, Genel Durum'daki aynı `personelBorcuToplami()`). **Ödenecek Borç'a dahil değil** — ticari borç değil. `StatStrip`'in `xl` kolon sayısı artık kutu sayısını izliyor, yoksa 7. kutu tek başına alt sıraya düşüyordu.
- Alacaklar'da `gruplu` bayrağı açıldı (Borçlar'da 04.11'de yazılan yapı): aynı müşterinin açık kalemleri tek satırda, tıklayınca açılıyor. `grupOzeti()` Borçlar'da belge dökümü ("7 senet · 2 çek"), Alacaklar'da sipariş dökümü ("5 sipariş · 1 kalem") yazıyor. Grup satırında **Gecikmiş** rozeti (kapalıyken gecikme gizlenmesin diye) ve firma bazında **Ödeme Al** düğmesi var — Alacaklar'da bu düğme Aşama 3'ün dağıtımlı penceresini açıyor, Borçlar'da (dağıtım yok) en eski kalemin penceresini.
- Mobil grup başlığı `<button>`'dan `role="button"` div'e çevrildi: firma linki (bir `<a>`) bir `<button>`'un içinde duruyordu, geçersiz HTML idi.

## 04.11.2026'da yapılanlar

### Aşama 2B: Genel Durum — "Finansal Durum Raporu" (localhost'ta test edildi, onaylandı, commit edildi)

- Yeni `app/genel-durum/page.tsx`. Dil ve düzen bilinçli olarak **şirket raporu** gibi: "Param nerede / Kimden alacağım / Kime borçluyum" gibi günlük ifadeler kullanılmıyor.
- Üstte dört kutu: Hazır Değerler, Ticari Alacaklar, Ticari Borçlar ve vurgulu **Net Finansal Durum** (pozitifse yeşil, negatifse kırmızı zemin).
- **Hazır Değerler — Kasa ve Bankalar:** Hesap (hesap sahibi · banka) / Tür (Nakit · Banka · POS) / Son hareket / Bakiye + Toplam satırı. Satıra tıklayınca son 8 hareket açılıyor. "Hesap seçilmemiş havaleler" ayrı satır — bu yüzden toplam, Kasa'daki Toplam Kasa ile birebir tutuyor.
- **Ticari Alacaklar — Müşteriler:** 0–30 / 31–60 / 61–90 / 90+ gün yaşlandırma çubuğu (tutar + yüzde; gecikme en eski açık kalemin tarihinden). Tablo: Müşteri / Açık sipariş / En eski tarih / Gecikme / Bakiye, ilk 10 cari + "Diğer N müşteri" özeti + toplam; başlıkta "Tümünü gör" → Alacaklar. Satır sonunda iki küçük ikon: WhatsApp ve Tahsilat Al (firmanın **en eski** açık kalemini açar; sipariş ise Ödeme Al, düz kasa kaydı ise Tahsilat penceresi).
- **Ticari Borçlar — Tedarikçiler:** Tedarikçi / Açık kalem / En eski tarih / Bakiye, aynı ilk-10 + toplam yapısı; altında **Vadesi Yaklaşan Ödemeler** alt tablosu (vade / firma / açıklama / tutar; geçmiş kırmızı, 7 gün içi turuncu). Aşama 4'ten sonra buraya personel satırı eklenecek.
- **Önemli:** bakiyeler **cari bazında netleniyor** (aynı firmanın sipariş kalanları + kasa kayıtları birlikte). Bu yüzden buradaki Ticari Alacaklar, Kasa'daki kayıt bazlı "Tahsil Edilecek"ten farklı çıkabilir. Personelli ve firması bağlanmamış eski kayıtlar da listeye giriyor, yoksa net durum eksik kalırdı.
- Yazdır / PDF başlığı "Finansal Durum Raporu" + tarih; butonlar, açılır hareketler ve "Tümünü gör" bağlantıları baskıda gizli. Rapor tabloları için `globals.css` → `.rapor-tablo`, `.rapor-bolum-baslik`.
- Menüde "Genel Durum" **Banka Hesapları'nın altında**; açılış sayfası ve logo Kasa'da kaldı (önce en üste alınıp açılış yapılmıştı, 04.11'de geri alındı).
- Aşama 3'teki bulgu burada da geçerli: firmadan alınan düz Kasa Girişi cariye yansımadığı için bazı müşterilerin alacağı olduğundan büyük görünebilir.

### Borçlar: firma bazında gruplama + "Ödendi olarak işaretle" (localhost'ta test edildi, onaylandı, commit edildi)

- `components/OutstandingList.tsx` içinde `gruplu` bayrağı (şimdilik yalnızca Borçlar'da açık). Aynı tedarikçinin bütün açık kalemleri tek ana satırda: firma, "N kalem" rozeti, tür dökümü ("7 senet · 2 çek"), en yakın vade, toplam. Tıklayınca kalemler girintili alt satır olarak açılıyor; tek kalemi olan firma katlanmıyor. Grup sırası, seçili sütun sıralamasını koruyor. Mobil kartlar da aynı düzende. **Aşama 3'te Alacaklar aynı yapıdan açılacak.**
- Vade tarihli kalemlerde (çek / senet) **"Ödendi olarak işaretle"**: kalan tutarın tamamı hazır gelir, ödeme şekli ve tarihi sorulur, mevcut `tahsilEt` yolundan Kasa'ya Çıkış olarak yazılır. Vadesi olmayan kalemlerde buton eskisi gibi "Ödeme Yap"; "Arşive Gönder" her kalemde duruyor.
- Yeni `lib/belge.ts`: açıklamadan "çek" / "senet" okur (kelime sınırına bakar, "çekildi" gibi sözcüklere takılmaz). **Ayrı alan açılmadı**, çünkü belge no ve banka da aynı açıklama metninde duracak.

### Çek / senet kayıtları girildi (canlı veride, kontrol edildi, onaylandı)

- **Önce salt okuma kontrolü:** `scripts/cek-senet-rapor.mjs` (hiçbir şey yazmaz) ile ERHAN ŞENTÜRK ve MC LED (JOKER LED) bakiyeleri ile firma notları yan yana okundu. **Sonuç: iki firmanın da tedarikçi devir bakiyesi yok**, yani senetler bir devir bakiyesinin ödemesi değil — çift sayma riski yok, kayıtlar doğrudan girildi.
- **Girilen 9 vade tarihli borç kaydı, toplam 644.500 TL:**
  - ERHAN ŞENTÜRK, 2 çek: `Çek · No 6001176 · İŞ BANKASI` 75.000 (vade 06.11.2026), `Çek · No 6001177 · İŞ BANKASI` 90.000 (vade 20.11.2026) = 165.000 TL. Notlardaki **ödenmiş 2 çek bilerek girilmedi.**
  - MC LED (JOKER LED), 7 senet × 68.500 = 479.500 TL; vadeler 30.10.2026, 13.11.2026, 27.11.2026, 11.12.2026, 25.12.2026, 15.01.2027, 29.01.2027. Numara ve banka bilgisi olmadığı için açıklama düz `Senet`. **30.10.2026 vadeli senet ödenmemiş olarak girildi** (kullanıcı kararı), vadesi geçmiş görünüyor.
- Kayıt biçimi: `yon: "giden"`, `durum: "aktif"`, `alinanTutar: 0`, `kaynak: "veresiye"` (uygulamadaki "Yeni Borç" ile aynı), `vadeTarihi` ayrı alanda. **`tarih` = girildiği gün (04.11.2026)**, vade değil — çünkü Borçlar listesi `tarih`e göre ay süzüyor; vade tarihi konsa 2027 vadeli senetler bu ay hiç görünmezdi.
- `scripts/cek-senet-gir.mjs`: kuru çalıştırma varsayılan, `--yaz` ile uygular. Her çalıştırmada (kuru dahil) `kasaKayitlari` + `firmalar` yedeğini `import/` klasörüne alır (`yedek-CEK-SENET-ONCESI-…`). Belge kimlikleri vade + belge no'dan türetilir (`vadeli-<firma>-<vade>-<no>`) ve aynı firma/vade/tutar üçlüsü varsa atlanır — betik ikinci kez çalışsa da çift kayıt olmaz. Firma eşleştirmesi tek sonuca düşmezse hiçbir şey yazmadan durur. Yazmadan sonra Firestore'dan yeniden okuyup firma bazında açık kalem sayısı ve toplamları doğrular.
- Genel Durum'daki "Vadesi Yaklaşan Ödemeler" tablosu bu kayıtlarla doldu; Ticari Borçlar toplamı bunları **bir kez** sayıyor (tedarikçi bakiyesinin içinde), alt tablo yalnızca döküm.
- Not: `scripts/yedek-al.mjs` servis hesabı anahtarı istiyor, o dosya bu bilgisayarda yok; görseller dahil tam yedek için Ayarlar → "Şimdi yedek al" (Drive) kullanılmalı.

### Aşama 2: Transfer + Mahsup (ev bilgisayarında yazıldı, localhost'ta test edildi)

**Veri kurgusu.** `KasaKaydi.tur`: `"transfer" | "mahsup" | "mahsup-komisyon"`. Üçü de `alinanTutar = toplamTutar` ve `durum: "tamamlandi"` ile kaydediliyor; böylece "açık kalem" süzen her yer (Alacaklar, Borçlar, Kasa'nın Tahsil Edilecek / Ödenecek kartları) onları **kendiliğinden** görmezden geliyor. Gerçek davranış iki yerde: `lib/hareketler.ts` (para hareketi) ve yeni **`lib/kayit.ts`** (`cariEtkileri`, `harcamaTutari`, `kayitFirmayaAitMi`, rozet etiketleri).

**Transfer.**
- Tek belge, iki bacak: kaynak `odemeSekli`/`bankaHesapId`, hedef `hedefOdemeSekli`/`hedefBankaHesapId`. `hareketlerOf()` kaynakta çıkış, hedefte giriş üretiyor (`bacak: "kaynak" | "hedef"`), toplam kasa değişmiyor, iki hesabın hareketlerinde görünüyor. `firmaId` yok → cariye, ekstreye, Alacaklar'a hiç girmiyor.
- `components/TransferModal.tsx`: Nakit Kasa + bütün banka hesapları (Kart / POS yok), her yönde; "⇅ Yönü çevir"; listelerde hesap sahibi önde (`hesapEtiketi`); en altta "+ Yeni hesap ekle…" (sahip + banka, eklenince seçili geliyor); kaynak = hedef engelli; bakiye yetersizse turuncu uyarı ama kayıt engellenmiyor. Düzenleme ve "Sil" aynı pencerede (tek belge olduğu için iki bacak birlikte kalkıyor / geri geliyor).
- Açılış yerleri: Kasa'daki İşlem listesi (Transfer… / Mahsup… seçilince ilgili pencere açılıyor, satırın işlemi bozulmuyor), Kasa başlığındaki **Transfer** butonu ve Banka Hesapları sayfasındaki **Transfer** butonu.

**Mahsup (aracılı ödeme).**
- `components/MahsupModal.tsx`: tarih, ödeyen (müşteri), alan (tedarikçi / personel / gider kalemi), çekilen tutar, ödeme şekli (Kredi Kartı + "nereden çekildi" / Banka Havalesi / Nakit — **yalnızca bilgi**), karşı tarafa sayılan tutar (varsayılan: çekilenle aynı), açıklama. Pencerede canlı özet: kimin bakiyesinden ne düşecek, fark varsa komisyon satırı.
- Etki: ödeyenin bakiyesi **çekilen** tutar kadar düşüyor, alanın borcu **sayılan** tutar kadar düşüyor; Nakit / Banka / Kart-POS ve Toplam Kasa değişmiyor (`hareketlerOf` boş dönüyor).
- Alan **gider kalemiyse** gider aynı anda doğup kapandığı için bakiyesi değişmiyor, ekstrede borç + alacak satırı olarak görünüyor ve **Harcama sekmesinde + toplamında** sayılıyor. Alan **personelse** sayılan tutar personel ekstresine **ödeme** olarak düşüyor (`lib/personel.ts`), personel kalanı azalıyor.
- **Komisyon farkı** (örn. 10.000 çekildi, 9.700 sayıldı → 300): `POS KOMİSYONU` gider kalemine (yoksa `komisyonKalemiBulVeyaOlustur` ile oluşturuluyor) `mahsupId` ile bağlı **ayrı** bir gider belgesi yazılıyor. Sayılan tutar düzenlenip fark kapanırsa belge siliniyor, fark yeniden açılırsa yeniden yazılıyor. Silme / geri alma ikisini birlikte taşıyor (`kayitSil(id, ekIds)`, `kayitGeriYukle(id, ekIds)`); Çöp Kutusu'nda komisyon ayrı satır olarak listelenmiyor, mahsupla birlikte dönüyor.
- Başlatma: Kasa'daki "Bugün girilenler" satırlarında ve Alacaklar / Borçlar satırlarında `⋯` → **Mahsup** (alacakta ödeyen, borçta alan taraf önceden seçili), firma ekstresinde **Mahsup** butonu (müşteride ödeyen, tedarikçi/giderde alan taraf seçili).
- Görünüm: iki firmanın ekstresinde "Mahsup · A → C"; Arşiv'de **Transfer** ve **Mahsup** sekmeleri, satırlarda tür rozeti ve mahsupta "A → C" gösterimi; **Gelen / Giden / Net** toplamlarına girmiyorlar (kendi toplamları şeritte ayrıca yazıyor); komisyon ve gider mahsubu Harcama'da. Yazdırma çıktısında Giriş / Çıkış sütunları boş, satırda tür işareti var.

**Doğrulama:** `tsc --noEmit`, `eslint`, `npm run build` temiz; **46 birim testi** çalıştırıldı ve hepsi geçti — transferin iki bacağı ve toplam kasayı değiştirmemesi, aylık kasa dağılımı (nakit −, banka +), mahsupta iki tarafın etkisi, 10.000 = 9.700 + 300 aritmetiği, komisyon belgesinin bakiye bırakmaması ama Harcama'ya girmesi, gider kalemine ve personele mahsup, ekstre satırları ve açıklamaları, normal kayıtların bozulmadığı.

**Aşama 3'e bırakılan:** mahsubun **sipariş kalanına** yansıması (şimdilik yalnızca cari bakiye).

### Aşama 3’ün ilk adımı: tutarsızlık raporu (salt okuma; 06.11.2026’da çalıştırıldı)

- `scripts/tutarsizlik-rapor.mjs` — hiçbir şey yazmaz. Hesap mantığı uygulamayla birebir aynı (`siparisOdemeleri`, `siparisHesap`, `kayitBakiyesi`, `siparisBakiyesi`).
- **A)** Bakiye farkı olan firmalar: `cari bakiye` ile `sipariş kalanı + açık alacak kalemleri − açık borç kalemleri` karşılaştırması, fark ve nedeni (siparişleri aşan ödeme / avans, hangi siparişte ne kadar).
- **B)** Siparişlere dağıtılmamış tahsilatlar — Aşama 3'ün asıl kümesi: firmanın açık siparişi varken siparişe bağlanmamış düz Kasa Girişleri (`toplamTutar = alinanTutar`, `siparisId` yok, veresiye değil), firma başına kayıt listesi, dağıtılabilir tutar ve siparişleri aşıp avansa kalacak kısım.
- **C)** Açık siparişi olmayan ama bağlanmamış tahsilatı olan firmalar (bilgi amaçlı).
- Çalıştırma: `node scripts/tutarsizlik-rapor.mjs` (tamamı için `--hepsi`). **Çıktı alınıp Aşama 3'ün planı buna göre netleştirilecek.**

### Aşama 4: Personel maaş carisi (localhost'ta test edildi, onaylandı, commit edildi)

- **Kart alanları:** Ad Soyad, Maaş türü (Haftalık / Aylık), Maaş tutarı, Saatlik mesai ücreti, Geçmişten devreden alacak + tarihi, Aktif / Pasif. `components/PersonelFormModal.tsx`.
- **Kişisel veriler kaldırıldı:** TC kimlik no, telefon, adres, acil durum kişisi, acil telefon, not — arayüzden çıktı **ve 04.11.2026'da `scripts/personel-alan-temizle.mjs --yaz` ile veritabanından silindi** (`deleteField()`). Betik kuru çalıştırmayla başlar, önce `calisanlar` yedeğini `import/yedek-PERSONEL-ALAN-ONCESI-…` dosyasına alır (silinen değerler **yalnızca o yedekte** kaldı), kişisel değerleri ekrana basmaz, sonunda Firestore'dan yeniden okuyup hiç kalmadığını doğrular. `lib/types.ts`'te bu alanlar isteğe bağlı olarak duruyor (eski yedekten geri yükleme bozulmasın diye).
- **Yeni `personelHareketleri` koleksiyonu:** hak ediş, mesai, ek, kesinti. **Ödemeler burada tutulmuyor** — personele ödeme `personelId` taşıyan bir Kasa Çıkış kaydıdır (`personelOdemeYap`). Böylece Kasa'dan personel seçilerek girilen çıkışlar da aynı ekstreye düşüyor ve para iki kez sayılmıyor (Aşama 3'teki "tek kaynak" kuralının aynısı). `lib/personel.ts` iki kaynağı birleştiriyor.
- **Kalan** = devreden + hak edişler + mesai + ekler − kesintiler − ödemeler.
- **Otomatik hak ediş:** `components/HakEdisOtomatik.tsx`, `app/layout.tsx`'te duruyor (hiçbir şey çizmiyor), uygulama açılışında eksik dönemleri tamamlıyor. Belge kimliği `{personelId}_{dönem}` → aynı dönem ikinci kez yazılamıyor. **Dönem kimliği kararı:** notlarda `2026-W45` yazıyordu, yerine haftanın **Pazartesi tarihi** kullanıldı (`h2026-11-02`) ve aylık için `a2026-11`; ISO hafta numarasının yıl sonu karmaşası olmadan aynı sonucu veriyor. Geriye dönük tamamlama devreden tarihinden başlar (devreden yoksa yalnızca bulunduğumuz dönem), en fazla 26 hafta / 12 ay. Devreden tarihi dönem ortasındaysa o dönem devredene dahil sayılır, bir sonraki dönemden başlar.
- **Mesai Ekle:** tarih + saat → saat × saatlik ücret; tutar elle de girilebilir. **Ek / Kesinti** ekstre sayfasından. Her satır (otomatik hak ediş dahil) `⋯` menüsünden düzenlenip silinebiliyor.
- **Liste:** kart görünümü — maaş türü/tutarı, vurgulu **Kalan**, son ödeme tarihi/tutarı, "Bu hafta / bu ay işlendi" (işlenmediyse tek tıkla işler), Ödeme Yap / Mesai Ekle / Ekstre; `⋯` → Düzenle, Pasif yap, (hiç hareketi ve kasa kaydı yoksa) Sil. Üstte "Personel borcu" şeridi, altta pasif personel ayrı grup.
- **Ekstre `/calisanlar/[id]`:** dört kutu (Devreden, Toplam hak ediş, Toplam ödenen, vurgulu Kalan), tarih aralığı (aralık başı devir satırıyla), Tarih / Açıklama / Hak ediş / Ödeme / yürüyen Bakiye, Yazdır / PDF ("Personel Maaş Ekstresi"). `FirmaLink` artık personel adlarını `/calisanlar/{id}` ekstresine bağlıyor (eskiden liste sayfasına gidiyordu).
- **Genel Durum:** Ticari Borçlar bölümünün altında **Personel** tablosu (aktif personel, maaş türü/tutarı, kalan + toplam). **Karar (04.11):** personel borcu Ticari Borçlar toplamına girmez (ticari borç değil) ama **Net Finansal Durum'dan düşülür** → Net = Hazır değerler + Ticari alacaklar − Ticari borçlar − Personel borcu. Özet şeridindeki açıklama satırı ve Ticari Borçlar kutusunun altındaki "Personel borcu ayrı: ₺X" satırı bunu gösteriyor; yazdırma çıktısı da aynı.
- `lib/yedekBicimi.ts` → tarayıcı yedeği listesine `personelHareketleri` eklendi (yoksa "Bilgisayara İndir" bu koleksiyonu atlardı). Firestore kuralları koleksiyon adı bazlı değil, ek kural gerekmedi.
- **Doğrulama:** `tsc --noEmit`, `eslint`, `npm run build` temiz; dönem ve ekstre mantığı için 32 birim testi çalıştırıldı ve hepsi geçti (Pazartesi bulma ve yıl sonu, dönem kimliği/etiketi, devreden tarihine göre dönem üretimi, aynı dönemin iki kez yazılmaması, pasif/maaşsız personel, 26 hafta / 12 ay sınırı, kalan hesabı, ekstrenin tarih sırası ve yürüyen bakiyesi, pasif personelin toplamdan düşmesi).
- **Kalan tek parça tamamlandı:** Kasa özet şeridindeki "Personel Borcu" kartı 06.11.2026'da eklendi (commit `bf37c2f`).

## 03.11.2026'da yapılanlar

- İş bilgisayarına `git pull` yapıldı; ev bilgisayarının 02.11 commit'leri (`a6e98a9`, `44f5a2b`, `20afc2e`) çekildi. `npm install` bağımlılıklarda değişiklik bulmadı — iki bilgisayar senkron.
- **Vercel dağıtımı ve otomatik Drive yedeği çalışıyor** (ayrıntı aşağıda).

### Aşama 1: Ödeme tarihi (localhost'ta test edildi, onaylandı)

- Yeni `components/TarihAlani.tsx`: tarih girişi + iki uyarı — ileri tarih (turuncu), içinde bulunulan aydan farklı ay (mavi, "Bu kayıt Ekim 2026'ya işlenecek").
- Kullanıldığı yerler: Tahsil Et (Alacaklar), Ödeme Yap (Borçlar), sipariş Ödeme Al, Yeni Alacak / Yeni Borç ve Kasa giriş satırı (orada sadece uyarı satırı, tarih hücresi zaten vardı).
- `lib/db.ts`: `tahsilEt` ve `siparisOdemeAl` artık tarih alıyor. İkisi de `todayISO()` sabitine bağlıydı, yani geçmiş tarih girilse bile kayıt bugüne yazılıyordu. Para hareketi `Odeme.tarih` / `KasaKaydi.tarih` üzerinden yürüdüğü için ay görünümleri, devirler ve toplamlar kendiliğinden doğru aya düşüyor (`aylikKasa` her hareketi kendi tarihine göre sayıyor).
- `lib/format.ts` → `ayaDogru()`: yıl okunuşuna göre doğru ek (2026'**ya**, 2025'**e**, 2027'**ye**); sabit ek yazılsa bazı yıllarda bozuk görünürdü.
- Girişin kendi anı için **yeni alan açılmadı**: `KasaKaydi.createdAt` ve `Odeme.createdAt` zaten o anı tutuyor. Yeni `GirisNotu` parçası, para tarihi ile girildiği gün farklıysa detayda küçük yazıyla gösteriyor ("· 03.11.2026 tarihinde girildi").

### Aşama 1 eki: Ödeme satırı düzelt / sil / geri al (localhost'ta test edildi, onaylandı)

- Ödeme listelerindeki her satırda `⋯` → **Düzenle** / **Sil** (onaylı). Düzenle penceresinde tutar, tarih ve ödeme şekli değişebiliyor.
- İki ödeme türü ayrı ele alındı:
  - **Kayıt detayı → "Sonradan yapılan ödemeler":** ödeme, kaydın `odemeler[]` dizisinde bir satır; kendi belgesi yok. Silinince diziden **çıkarılmıyor**, yerinde `silindi` işaretiyle duruyor — çıkarılsa sonraki satırların indeksleri kayar ve `hesapAta()` ödemeleri indeksle adreslediği için hesapsız havaleleri yanlış satıra bağlar. `hareketlerOf()` işaretli satırı atlıyor, canlı satırların `odemeIndex`'i bozulmuyor.
  - **Sipariş detayı → "Ödemeler":** ödeme kendi başına bir kasa kaydı; silinince kaydın tamamı Çöp Kutusu'nun **ana tablosuna** gidiyor.
- `alinanTutar` türetilmiş değil, saklanan bir alan. Bu yüzden her değişiklikte peşin kısım mevcut değerlerden hesaplanıp (`alinanTutar − canlı ödemeler`) yeniden yazılıyor; peşin + sonraki ödemeler dengesi birebir korunuyor. Durum da yeniden hesaplanıyor: tamamlanmış kayıttan ödeme silinince yine "aktif" olup Alacaklar / Borçlar'a dönüyor, arşivlenmiş kayıt arşivde kalıyor.
- Çöp Kutusu'na **Silinen Ödemeler** bölümü eklendi (30 gün, geri alınabilir; geri alınınca kaydın alınan tutarı ve kasa toplamları yine artıyor).
- Yeni `components/SatirMenu.tsx`: genel `⋯` satır menüsü, 02.11'de düzeltilen desenle (portal + arkada tıklama perdesi, `pointerdown` dinleyicisi değil).

## Sıradaki plan

Her aşamada aynı kurallar: önce kısa plan, veri değiştiren işlemden önce yedek, localhost'ta gösterim, test adımları, onaydan sonra commit + push. Mevcut kayıtlar bozulmayacak.

**Durum (10.11.2026): Aşama 2, 2B, 3, 4, Genel Durum'un sadeleşmesi ve Personel sayfasının yeni düzeni bitti — plandaki bütün aşamalar tamam.** Sırada bekleyen bir aşama yok. Açık tek iş, 10.11'de yazılan geçmiş dağıtım betiğinin **kuru çalıştırması**; geriye aşağıdaki "Bekleyen küçük işler" kaldı (iki bilgisayardaki Firebase anahtar dosyası, Excel `.xlsx` yedeği). Client secret yenileme ve PIN değiştirme 09.11'de listeden çıkarıldı.

### Aşama 2B — Genel Durum · sonradan sadeleştirildi (06.11.2026)

04.11'de yazılan "Finansal Durum Raporu" bölümlerinin tamamı 06.11'de kaldırıldı; sayfa artık yalnızca sipariş durumunu gösteriyor. Ayrıntı yukarıda, "Genel Durum sadeleşti" bölümünde. Aşağıdaki 04.11 kaydı, o bölümlerin nasıl çalıştığını anlatan tarihsel not olarak duruyor (gerekirse geri getirmek için).

### Aşama 2 — Hesaplar arası transfer (virman) + Mahsup · **BİTTİ** (04.11.2026, ev bilgisayarında yeniden yazıldı)

> Ayrıntı yukarıda, 04.11.2026 bölümünde. Aşağıdaki kurgu kararlarının tamamı uygulandı; tek sapma, mahsupta alan tarafın türünün (`karsiTur`) kayda yazılması ve mahsubun **sipariş kalanına** yansımasının Aşama 3'e bırakılması (şimdilik yalnızca cari bakiye).

**Transfer**

- Kasa'daki İşlem seçenekleri: Giriş / Çıkış / **Transfer** / **Mahsup**.
- Kaynak → hedef, Banka Hesapları'ndaki **tüm** hesaplar arasında, **her yönde**, **Nakit Kasa dahil**. Belirli kişilere bağlı değil (Ali Akın / Berkant Ünal yalnızca örnekti).
- Listelerde hesap sahibinin adı önde ("ALİ AKIN · Ziraat"); listelerin altında **"+ Yeni hesap ekle"** — küçük pencerede hesap sahibi + banka adı, eklenince hemen seçilebilir.
- Banka Hesapları sayfasına da Transfer butonu.
- Kurgu: iki ayrı kayıt değil, **tek kayıt**. `tur: "transfer"`; kaynak bacağı mevcut `odemeSekli`/`bankaHesapId`, hedef bacağı yeni `hedefOdemeSekli`/`hedefBankaHesapId`. `hareketlerOf()` bu kayıt için iki hareket üretir (kaynakta −, hedefte +). Toplam kasa kendiliğinden değişmez, iki hesabın hareketlerinde görünür, tek kayıt olduğu için silme/geri getirme zaten atomik. `firmaId` olmadığı için cari / ekstre / Alacaklar'a hiç girmez.
- Arşiv'e Transfer sekmesi; Gelen / Giden / Harcama sekmeleri ve o sekmelerin toplamları `tur !== "transfer"` ile filtrelenecek.
- Kaynak = hedef olamaz. Kaynak hesapta bakiye yetersizse uyarı verilir ama **engellenmez**.

**Mahsup (aracılı ödeme)**

- Durum: müşterinin kartı, borçlu olunan tedarikçinin POS'undan çekiliyor ya da müşteri parayı doğrudan tedarikçinin hesabına atıyor. Para kasaya **hiç girmiyor**; şu an Giriş olarak girilince kasa olduğundan fazla görünüyor.
- Alanlar: Tarih, Ödeyen (müşteri), Alan (tedarikçi / personel / gider kalemi), Tutar, Ödeme şekli (Kredi Kartı + "nereden çekildi" / Banka Havalesi / Nakit), Açıklama, **Karşı tarafa sayılan tutar** (varsayılan aynı tutar).
- Mahsup kaydı **hiç para hareketi üretmeyecek**: Nakit / Banka / Kart-POS ve Toplam Kasa değişmez. "Nereden çekildi" yalnızca bilgi olarak durur.
- İki etki: ödeyenin alacağı düşer (Aşama 3'teki dağıtım kuralıyla, eski siparişten yeniye), alanın borcu düşer. Silinince iki etki birden geri alınır.
- Komisyon farkı (örn. 10.000 çekildi, tedarikçi 9.700 saydı → 300): **iki bağlı belge** olarak yazılacak — mahsup + komisyon gideri, `mahsupId` ile bağlı, birlikte silinir / geri gelir. Böylece Arşiv'deki Harcama sekmesi ve POS komisyonu kaleminin ekstresi hiç değişmeden çalışır; tek belgeye sıkıştırılsa beş ayrı yerde özel durum gerekirdi. **Bu karar 03.11.2026'da onaylandı.**
- Her iki firmanın ekstresinde "Mahsup · A → C" olarak görünecek. Arşiv'de Mahsup sekmesi; Gelen / Giden / Harcama toplamlarına dahil edilmez (komisyon hariç — o Harcama'ya girer).
- Firma ekstresinden, Alacaklar'dan ve Borçlar'dan da Mahsup butonuyla başlatılabilir; ilgili taraf önceden seçili gelir.

### Aşama 2B — Genel Durum sayfası · **BİTTİ** (04.11.2026)

Ayrıntı yukarıda, "04.11.2026'da yapılanlar" bölümünde. Geriye yalnızca çek / senet kayıtlarının girilmesi kaldı (aynı bölümün sonundaki adımlar).

### Aşama 3 — Tahsilatların siparişlere dağıtılması · **BİTTİ** (06.11.2026, iş bilgisayarında)

> Ayrıntı yukarıda, 06.11.2026 bölümünde. Aşağıdaki kurgu kararlarının tamamı uygulandı. **Üç sapma:**
> 1. Kaydetmeden önce **dağıtım önizlemesi ve elle değiştirme yapılmadı** — "pencere değişmesin, sadece `₺X → N siparişe dağıtıldı` bildirimi" kararıyla (06.11).
> 2. Avansın sonraki siparişe düşmesi **onay sormuyor**, otomatik (06.11 kararı).
> 3. Dağıtılmamış eski tahsilatlar için **göç betiği yazılmadı**: tutarsızlık raporu tek bir kalem buldu (HİZMET firmasında 1.200 TL avans), toplu dağıtıma gerek kalmadı. Düz Kasa Girişleri bundan sonra girildikleri anda tahsilat olarak dağıtılıyor; eski kayıtlar dokunulmadan çalışmaya devam ediyor.

- **Önce, hiçbir şey değiştirmeden tutarsızlık raporu:** her firma için (cari bakiye) ile (siparişlerin kalan toplamı + diğer alacaklar) karşılaştırılacak; farkı olan firmalar ve farkın nedeni (hangi tahsilat siparişlere dağıtılmamış) listelenecek. Onaydan sonra, yedek alarak, dağıtılmamış tahsilatlar aynı kuralla (eskiden yeniye) dağıtılacak ve sonuç raporlanacak.
- **Önemli bulgu (03.11.2026):** sorun yalnızca "dağıtım yok" değil. Firmadan alınan düz bir Kasa Girişi şu anda cariye **hiç** yansımıyor — `toplamTutar = alinanTutar` olduğu için "peşin satış" gibi modelleniyor ve ekstrede borç + alacak satırı birbirini sıfırlıyor. Bu yüzden `tur: "tahsilat"` diye ayrı bir kayıt türü gerekiyor: ekstrede yalnızca alacak satırı üretir, bakiyeye dağıtılmamış kısmı kadar etki eder.
- Kurgu: `KasaKaydi.dagitim: [{ hedefTur: "siparis" | "kayit", id, tutar }]`. **Tek kaynak kuralı:** bir kayıt `dagitim` taşıyorsa siparişe katkısı yalnızca ondan gelir, taşımıyorsa eski `siparisId`'den — aynı para iki kez sayılmaz. Yeni `lib/dagitim.ts` tüm dağıtımları tek yerde toplar; `siparisOdemeleri`, `kayitBakiyesi`, `ekstreOlustur`, `cariOzetleri` ve Alacaklar bunu kullanır.
- Firma bazında **Tahsilat Al** (Alacaklar, firma ekstresi, Bugün aranacaklar ve Kasa'da firma seçilip Giriş yapılınca): tutar girilince açık siparişlere **eskiden yeniye** otomatik dağıtılır. Kaydetmeden önce önizleme: hangi siparişe ne kadar düştü, hangisi kapandı, hangisi kısmi kaldı. Kullanıcı dağıtımı elle değiştirebilir (sipariş seçerek ya da tutar girerek).
- Siparişler dışındaki alacak kalemleri (devir bakiyesi vb.) de aynı sırayla dağıtıma girer.
- Fazla ödeme firmanın **avans / alacak bakiyesi** olarak kalır, ekstrede görünür ve o firmanın sonraki siparişine otomatik (onaylı) düşer.
- Tahsilat silinir / çöpe giderse dağıtımı geri alınır; çöpten dönünce tekrar uygulanır.
- Sipariş detayına "Bu siparişe yapılan ödemeler" listesi: tarih, tutar, ödeme şekli, hangi tahsilattan geldiği.
- **Alacaklar firma bazında gruplanacak:** Borçlar'da 04.11'de çalışmaya başlayan yapı (`components/OutstandingList.tsx` → `gruplu` bayrağı) Alacaklar'a da açılacak; aynı firmanın siparişleri (örn. EGESER REKLAM) tek satırda toplanacak, satıra tıklayınca açılacak. Eksik kalan tek parça: **firma satırındaki Tahsilat Al / Ödeme Yap butonu** — firma bazında tahsilat, dağıtım kuralı (eskiden yeniye) bu aşamada yazılınca eklenecek.
- **Mahsup (aracılı ödeme) bu aşamada yapılacak:** kurgusu yukarıdaki Aşama 2 bölümünde duruyor (para hareketi üretmez, iki carinin bakiyesini düşürür, komisyon farkı `mahsupId` ile bağlı ikinci belge olarak yazılır). Ödeyenin alacağının düşürülmesi Aşama 3'ün dağıtım kuralını kullandığı için ikisi birlikte yapılıyor.

### Aşama 4 — Personel maaş carisi · **BİTTİ** (04.11.2026)

Ayrıntı yukarıda, 04.11.2026 bölümünde. Aşağıdaki özgün plan karşılaştırma için duruyor; yapılanla iki farkı var: dönem kimliği ISO hafta numarası yerine haftanın Pazartesi tarihi, ve ödemeler ayrı hareket türü değil, `personelId` taşıyan Kasa kayıtları.

- Personel kartı alanları: Ad Soyad, Maaş türü (Haftalık / Aylık), Maaş tutarı, Saatlik mesai ücreti, Geçmişten devreden alacak (başlangıç bakiyesi + tarihi), Aktif / Pasif.
- **Kaldırılacak alanlar:** TC kimlik no, telefon, adres, acil durum kişisi, acil telefon, not. Önce yedek; sonra arayüzden kaldırma **ve** veritabanından `deleteField()` ile silme (kişisel veri saklamamak için). Kuru çalıştırmalı betik.
- Yeni `personelHareketleri` koleksiyonu (`personelId` ile): Hak ediş (maaş), Mesai, Ek (prim vb.), Kesinti, Ödeme.
- **Otomatik hak ediş:** haftalık personele her Pazartesi, aylık personele her ayın 1'inde maaş tutarı hak ediş olarak eklenir. Idempotentlik belge kimliğiyle kurulacak: `{personelId}_2026-W45` (haftalık) / `{personelId}_2026-11` (aylık) — aynı dönem ikinci kez yazılamaz. Uygulama açılışında eksik dönemler tamamlanır. Personel sayfasında "Bu hafta / bu ay işlendi" bilgisi görünür; hak ediş satırı düzenlenebilir / silinebilir.
- **Mesai Ekle:** tarih + saat → tutar = saat × saatlik mesai ücreti; istenirse tutar elle de girilebilir.
- **Ödeme Yap:** tarih, tutar, ödeme şekli (Nakit / Banka Havalesi + hesap); Kasa'ya `personelId` ile Çıkış olarak yazılır. Kasa'dan personel seçilerek yapılan çıkışlar da aynı ekstreye düşer.
- Kalan = devreden + hak edişler + mesai + ekler − kesintiler − ödemeler. Pozitifse "Personele borç ₺X".
- Liste kartı: Ad Soyad, maaş türü ve tutarı, Kalan (vurgulu), son ödeme tarihi / tutarı; butonlar: Ödeme Yap, Mesai Ekle.
- Ada tıklayınca personel ekstresi: Tarih, Açıklama, Hak ediş, Ödeme, yürüyen Bakiye (tarih sırasıyla); tarih aralığı seçimi; Yazdır / PDF.
- Kasa özet şeridine **"Personel Borcu"** kartı (tüm aktif personelin kalan toplamı), Ödenecek Borç'tan ayrı.
- Mevcut personel kayıtları bozulmayacak; eski alanlar silinmeden önce yedekte kalacak.
- Varsayımlar (onaylandı): haftalık dönem Pazartesi başlar; mesai saat × saatlik ücretle hesaplanır.

## 02.11.2026'da yapılanlar (ikinci tur, localhost'ta test edildi, onaylandı)

- **Daha çok satır görünsün:** Siparişler, Arşiv, Alacaklar, Borçlar artık ekranın kalan yüksekliğini dolduruyor; sayfa kaymıyor, sadece tablo kendi içinde kayıyor (sticky başlık ve Siparişler'in çift kaydırma çubuğu duruyor). Satır/hücre iç boşlukları küçültüldü. Mekanizma: `app/layout.tsx`'te kaydırma `<body>`'den `<main>`'e taşındı; bu 4 sayfanın kökünde `.sayfa-dolu`, tablo alanında `.tablo-doldur` sınıfı var (`globals.css`).
- **Siparişler varsayılan sekme:** Sayfaya her girişte "Tümü" ve bu ay açılıyor; sekme seçimi artık localStorage'da tutulmuyor, sadece sayfadayken korunuyor. Boş sekmede "Tümünü göster" bağlantısı eklendi.
- **Logo → Kasa:** Sol üstteki logo (masaüstü ve mobil menü) tıklanınca Kasa'ya gidiyor; PIN ekranındaki logo tıklanamaz kalıyor.
- **Fatura basitleştirildi:** Fatura sütunu tablodan, "Faturası Kesilmeyen" sekmesi, yazdırma çıktıları ve mobil kartlardan kaldırıldı (veri silinmedi). Ayarlar → "Fatura takibini göster" (varsayılan kapalı) açılırsa sipariş detayında küçük bir "Fatura kesildi" onay kutusu görünüyor.
- **Yazı imleci:** Düzenlenemeyen metinlerde (başlık, rakam vb.) artık yanıp sönen imleç görünmüyor; sadece input/textarea'da görünüyor (`globals.css`, `caret-color`).
- **Firmalar → telefon:**
  - Telefon sütunu doğrudan listede düzenlenebiliyor (Enter kaydeder, Tab bir alttaki firmaya geçer).
  - "Toplu telefon ekle" butonu: Excel'den iki sütun (Firma, Telefon) yapıştırma ya da CSV seçme (Google Kişiler dahil), firma adı otomatik eşleştirme, önizleme (eşleşen / eşleşmeyen / zaten telefonu olan — üzerine yazma onayı ile), toplu kaydetme.
  - Telefonlar hangi biçimde girilirse girilsin ("0532…", "532…", "+90 532…") "0532 123 45 67" biçiminde kaydediliyor (`lib/telefonIceAktar.ts`).

### Vercel dağıtımı düzeldi (çözüldü)
- Sorun e-posta doğrulaması değildi: `CRON_SECRET` ortam değişkeninin değerinde baştaki/sondaki boşluk vardı. Değer düzeltilince build geçti. Son dağıtım **Hazır**, canlı site güncel.
- Otomatik Google Drive yedeği de çalışıyor: son otomatik yedek **02.11.2026 03:06**.

### Veri düzeltmesi: Ekim 2026 üretim durumu (canlı veride)
- Ekim 2026 tarihli, "Bitti" durumundaki 169 sipariş "Teslim Edildi" yapıldı (Kasım ve sonrasına dokunulmadı).
- Önce/sonra: Bitti 169→0, Teslim Edildi 5→174, Teslim Edildi · Parası Alınmadı 1→28 (taşınan siparişlerden 27'sinin kalan ödemesi var — beklenen durum, ödeme durumu değişmedi).
- `scripts/siparis-ekim-teslim.mjs`: Kuru çalıştırma varsayılan; `--yaz` ile uygular. Her çalıştırmada önce `siparisler` koleksiyonunun tam yedeğini `import/` klasörüne alır. PIN'i terminalde sorar (`.env.local` CRLF satır sonlarına karşı dayanıklı okunuyor).

### Kod (localhost'ta test edildi, onaylandı)
- **Kasa sayfası düzeni:** Özet şeridi ve Aylık kasa özeti en üstte (başlığın altında), giriş formu ve Bugün girilenler altta. Sayfa sonundaki Alacaklar/Borçlar önizleme kutuları kaldırıldı (kendi sayfaları var).
- **Banka havalesi gösterimi:** `hesapEtiketi()` artık önce hesap sahibinin adını, yanında bankayı gösteriyor ("MUSTAFA EKİNCİ · KuveytTürk") — Kasa, Arşiv, Ödeme Al/Yap, Sipariş detayı ve Banka Hesapları kartlarının hepsinde ortak. Banka Hesapları kart başlığı da buna göre değişti. Not: "Banka Havalesi" seçilince açılan kutu tarayıcının kendi `<select>`'i olduğu için sıralama düzeldi ama banka adını küçük/soluk gösteremiyor (istenirse özel açılır liste yapılabilir — B raporunda bekliyor).
- **Firma silme/düzenleme:** Firmalar listesinde ve firma ekstresinde "⋯" menüsü (Düzenle, Türünü değiştir, Birleştir, Sil). Kaydı olmayan firma onaylanınca Çöp Kutusu'na gidiyor (30 gün, geri alınabilir, adı anında serbest kalıyor). Kaydı olan firma doğrudan silinemiyor; Birleştir ya da Pasif yap seçeneği sunuluyor (pasif firmalar yeni kayıtlarda çıkmıyor, geçmişte görünmeye devam ediyor).

## 31.10.2026'da yapılanlar

### Aşama 4: Excel aktarımı (canlı veride)
- Eski deneme verisinin tamamı silindi: kasa kayıtları, siparişler, görseller ve firmalar. Yalnızca banka hesabı (KUVEYTTÜRK) ve giriş şifresi kaldı.
- `import/` klasöründeki Excel dosyaları aktarıldı:
  - 150 firma: 122 müşteri, 24 tedarikçi, 4 gider kalemi
  - 242 sipariş ve 374 görsel (her görselin önizlemesiyle)
  - 33 tahsilat notu
  - 19 tedarikçi devir bakiyesi (Borçlar'da, toplam 1.554.689,42 TL)
- Sipariş toplamları: tutar 3.153.250, ödenen 2.289.100, kalan 865.350 TL. Aktarımdan sonra Firestore'dan okunan sayılar kuru çalıştırmayla birebir tuttu.
- Çek ve senetler borç olarak girilmedi. Liste, JOKERLED ve ERHAN ŞENTÜRK firmalarının notunda duruyor.
- Ayrı bırakılan, belki birleştirilecek firmalar: TUNA REKLAM BAYRAM, NEO REKLAM, BEKA KADİR, M-SERHAT REKLAM, TANIŞ REKLAM RECEP, AYDIN REKLAM (SAKARYA KARASU), SR DARICA REKLAM, ÖMER TAMER, TARAY REKLAM. Ayrıntılar `import/kuru-rapor.md` dosyasında. Birleştirmek için uygulamada Firmalar → iki firmayı seç → Birleştir.
- Betikler:
  - `scripts/excel-aktar.mjs`: Varsayılan olarak kuru çalıştırma yapar. `--yaz` ile siler ve aktarır.
  - `scripts/yedek-al.mjs [ETİKET]`: Görseller dahil tam yedeği `import/` klasörüne alır. Var olan bir dosyanın üzerine yazmaz.

### Üretim durumu düzeltmesi (canlı veride)
- "Bekliyor" durumundaki 87 sipariş "Üretimde" yapıldı. Şu an: Üretimde 94, Bitti 148, Bekliyor 0.

### Kod (localhost'ta yapıldı; 02.11'de test edildi ve doğrulandı)
- **Ay mantığı (Siparişler):** Önceki aylardan sadece "Üretimde" olanlar devreder. Bitti ve Teslim Edildi olanlar kendi aylarında kalır. Alacaklar ve firma ekstresi değişmedi.
- **Tablo görünümü:**
  - Görsel önizlemeleri 80 piksel.
  - Ürün / İş sütunu geniş, uzun adlar alt satıra kayar.
  - Tutar ₺17.900,00 biçiminde görünür, düz sayı olarak girilebilir.
  - Kalın ve koyu kaydırma çubuğu var, tablonun üstünde ikincisi de var.
- **Sütun sıralama:** Siparişler, Bugün girilenler, Arşiv, Alacaklar, Borçlar, Firmalar, Banka hareketleri, Çöp Kutusu ve Cari ekstrede çalışır.
  - Başlığa tıklama sırası: ▲ / ▼ / varsayılan.
  - Firma adları Türkçe alfabeye göre sıralanır.
  - Seçilen sıralama her sayfa için hatırlanır.
  - Ekstrede tarih dışında bir sütuna göre sıralanınca Bakiye sütunu gizlenir.
- **Siparişler → Yazdır / PDF:** A4 yatay, ekrandaki ay, sekme, arama ve sıralamayla birebir çıkar. Sipariş detayında ayrıca **Sipariş Formu** var (büyük görsel ve imza alanı).

## 31.10 test listesi: doğrulandı

- 31.10.2026'da bırakılan test listesinin tamamı localhost'ta geçti ve onaylandı: ay mantığı (Kasım'a yalnızca "Üretimde" işlerin devretmesi ve ay rozeti), tablo görünümü ve ₺ tutar biçimi, sütun sıralama (Türkçe alfabe dahil), Siparişler → Yazdır / PDF ve Sipariş Formu.
- Listedeki "Faturası Kesilmeyen" sekmesi 02.11.2026'da kaldırıldığı için o maddedeki sayı artık geçerli değil.

## Bekleyen küçük işler

- **Tutarsızlık raporu:** `node scripts/tutarsizlik-rapor.mjs` (salt okuma) — dağıtım yazıldıktan sonra henüz çalıştırılmadı.
- **Yazmanın bıraktığı iki veri kalemi:** İSTANBUL PASLANMAZ ₺28.000 (eksik alış kaydı) ve sipariş `excel-222` ₺1.200 (aktarımdan gelen fazla ödeme). Ayrıntı yukarıda, "Yazma sonrası beş uyarı" bölümünde.
- **Firebase anahtar dosyası:** `panzehir-84661-firebase-adminsdk-…json` — hem ev hem **iş bilgisayarında** kalıcı olarak silinecek (yedek ve aktarım betikleri için kullanılmıştı, artık gerekmiyor).
- **Excel (.xlsx) yedeğinin canlı denemesi:** Ayarlar → "Şimdi Yedek Al" (görseller dahil işaretsiz), sonuç mesajında Excel kopyasının adı görünmeli. Ayrıntı yukarıda, 10.11 bölümünde. (Kod bitti; isteğe bağlı kalan tek şey Ayarlar'a "Excel'i bilgisayara indir" düğmesi — şu an dosyaya yalnızca Drive'dan ulaşılıyor.)

İsteğe bağlı, acil değil:

- **Banka Havalesi açılır listesi:** hesap sahibi / banka adını özel tasarım bir açılır listeyle (küçük, soluk banka adı) göstermek — tarayıcının native `<select>`'i buna izin vermiyor.

## Yedekler (`import/`, git'e girmez)
- `yedek-DAGITIM-ONCESI-<tarih>-<saat>.json`: `scripts/dagitim-gecmis.mjs` her çalıştırmada (kuru dahil) yazıyor; `firmalar`, `kasaKayitlari`, `siparisler` koleksiyonlarının tam hali.
- `yedek-ONCESI-2026-10-31.json` ve `yedek-ONCESI-2026-10-31-aktarim-oncesi.json`: Excel aktarımından önceki deneme verisi.
- `yedek-URETIM-ONCESI-2026-10-31.json`: Aktarımdan sonra, Üretimde düzeltmesinden önce (32,7 MB, görseller dahil).


---

## 23.12.2026 · Oklif tarzı sadeleştirme (canlıda, adım adım)

Ev bilgisayarından, kullanıcının onayıyla doğrudan `main`'e; her adım ayrı commit, hepsi yayında.
Tasarım örneği: https://claude.ai/artifact/2ki97N6uwJnVrqQfpkoimQ

1. **Personel ayrımı** (ed45c1c) — otomatik hak ediş yazımı kaldırıldı (`HakEdisOtomatik` silindi).
   Bitmiş dönemlerin maaşı `lib/personel.ts personelEkstresi` içinde ekranda hesaplanır (sanal satır);
   eski `hakedis` belgeleri silinmedi, sayılmıyor. Kalan yalnızca bilgi. Personel Alacaklar / Borçlar'dan,
   Kasa'daki Personel Borcu kartından ve Tahsil Edilecek / Ödenecek toplamlarından çıktı.
2. **Yeni görünüm** (ec5d89d) — palet: zemin #f3f4f6, menü #3e4a55, ana renk `--primary` #4e9a6f,
   borç kırmızı #b42318, alacak mavi #1d4ed8. Sol menü "Takip / Yönetim" bölümlü.
3. **Tek bakiye + B/A** (1cf758c) — `bakiyeEtiketi` / `BakiyeHucre`: pozitif = B (bize borçlu),
   negatif = A (bizden alacaklı). Kasa kartları `cariOzetleri` net bakiyesinden.
4. **Cari listesi** (be5f40b) — Firmalar → "Cariler": özet kartları, segmentli sekmeler, baş harf simgesi.
5. **Cari ekstre** (032da8d) — özet kartları, sipariş satırında Ödendi / Kısmi / Açık (`odemeDurumu`).
6. **Ekstreden fiş** (961dda5) — Satış/borç ekle, Tahsilat yap, Alış ekle, Ödeme yap; tahsilat/ödeme
   penceresinde `tahsilatPlani` ile kapanacak kalem önizlemesi (`AmountModal onizleme`).
7. **Kasa ve Banka** (e96016b) — `components/HesapEkstresi.tsx`: hesap bazında ay ay yürüyen bakiye.

**8. adım — muhasebe çekirdeği (fiş defteri), A + B aşaması yapıldı:**
- `lib/cari.ts`: Cari / Hesap / Fis tipleri, `cariBakiyesi` (Σborç − Σalacak), `hesapBakiyesi`,
  `cariEkstresi`, fiş kalıpları (satış, tahsilat, alış, ödeme, gider, personel-odeme, virman, mahsup,
  açılış), `iptalFisi` / `mahsupIptalFisleri` (silme yok), `fisHatasi`, `fifoKapama` / `cariFifo`
  (Ödendi / Kısmi etiketi ekranda, veri yazmaz). Personel: yalnızca ödeme fişi, bakiye tutulmaz.
  Kontroller: `node scripts/cari-test.mjs` (12 kontrol).
- `lib/acilis.ts`: eski veriden açılış bakiyeleri (cari = ekstrenin o tarihteki son satırı, hesap =
  hareketler toplamı). 06.11 yedeğiyle denendi: 162 carinin "bugün" bakiyesi `cariOzetleri` ile birebir.
- `lib/gecis.ts` `acilisYaz`: yalnızca yeni koleksiyonlara (cariler/{eski firma id}, hesaplar,
  fisler/acilis-c-*, acilis-h-*) yazar, `sistem/gecis` ile ikinci kez yazılamaz.
- Sayfa `/gecis` (menü: Yönetim → Yeni sisteme geçiş): tarih seç, tabloyu incele, CSV indir,
  onay kutusu + "Açılışı yaz" (tarih geçmeden yazılamaz).

**Sıradaki (C–E):** fiş girişi ekranı `fisler`e yazsın; Cariler / ekstre / Kasa ve Banka /
Siparişler fişlerden okusun; açılış yazıldıktan sonra eski yazma yolları kapatılsın.

Not: ev bilgisayarında repo'ya `core.autocrlf=true` yazıldı (Windows satır sonları). Push buradan
Git GUI ile yapıldı.
