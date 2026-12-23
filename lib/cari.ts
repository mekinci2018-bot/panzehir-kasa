// Yeni muhasebe çekirdeği: tek defter (fiş) yapısı.
//
// Her para ya da borç hareketi bir FİŞTİR ve bir cariye borç ya da alacak yazar. Bakiye her zaman
// Σborç − Σalacak; avans, kapama, dağıtım ayrı kavram değildir, bu toplamın sonucudur.
// Kasa / banka bakiyesi de tek yoldan gelir: Σgiriş − Σçıkış.
//
// Değişmez kurallar (docs: DEVAM_NOTLARI.md, "Yeni cari yapısı"):
//   1. Bakiye yalnızca `cariBakiyesi` ile okunur; ikinci bir hesap yazılmaz.
//   2. Hesap bakiyesi yalnızca `hesapBakiyesi` ile okunur.
//   3. Silme yok: yanlış fiş `iptalFisi` ile ters kayıtla kapatılır, ikisi de ekstrede görünür.
//   4. "Hangi sipariş ödendi" ayrı bir görünümdür: `fifoKapama` ekranda hesaplar, veri yazmaz.
//   5. Personel cari listelerinde görünmez; personele yalnızca ödeme fişi kesilir (maaş bilgi olarak
//      Personel sayfasında hesaplanır).
//
// Bu dosya saf hesaptır: Firestore'a dokunmaz.

export type CariTuru = "musteri" | "tedarikci" | "gider" | "personel" | "ortak";

export interface Cari {
  id: string; // geçişte eski firmalar / calisanlar belgesinin kimliğiyle aynı
  ad: string;
  tur: CariTuru;
  telefon?: string;
  vergiNo?: string;
  vadeGunu?: number;
  limit?: number;
  pasif?: boolean;
  createdAt: number;
  updatedAt: number;
}

export type HesapTuru = "nakit" | "banka" | "pos" | "kredi-karti" | "cek-portfoy";

export interface Hesap {
  id: string; // "nakit", "kart-pos" ya da eski bankaHesaplari belgesinin kimliği
  ad: string;
  tur: HesapTuru;
  iban?: string;
  pasif?: boolean;
  createdAt: number;
  updatedAt: number;
}

export type FisTuru =
  | "acilis" // geçişte bir kez: cari ya da hesap devir bakiyesi
  | "satis" // müşteriye B
  | "tahsilat" // müşteriye A, hesaba giriş
  | "alis" // tedarikçiye A
  | "odeme" // tedarikçiye B, hesaptan çıkış
  | "gider" // gider kalemine B ve A (peşin), hesaptan çıkış
  | "personel-odeme" // personele ödeme: hesaptan çıkış (cari bakiyesi tutulmaz)
  | "virman" // hesaptan hesaba, cari yok
  | "mahsup" // ödeyen cariye A, alan cariye B, hesap yok
  | "iade" // satışın / alışın tersi
  | "iptal"; // başka bir fişin tam tersi

export type HesapYonu = "giris" | "cikis";

export interface Fis {
  id: string;
  no: number; // sıra numarası (ekranda "Fiş 1402")
  tarih: string; // YYYY-MM-DD
  tur: FisTuru;
  aciklama: string;
  // Cari tarafı (yoksa 0): borç = cari bize borçlandı, alacak = cari alacaklandı.
  cariId?: string;
  borc: number;
  alacak: number;
  // Mahsupta ikinci cari: karşı cari (alan taraf) bu tutar kadar borçlanır.
  karsiCariId?: string;
  // Hesap tarafı: hangi hesaba ne kadar girdi / çıktı. Virmanda çıkan hesap hesapId, giren karsiHesapId.
  hesapId?: string;
  hesapYonu?: HesapYonu;
  hesapTutari?: number;
  karsiHesapId?: string;
  vade?: string; // çek / senet / vadeli satış
  siparisId?: string; // satış fişinin siparişi
  iptalEdilenFisId?: string; // iptal fişinde: neyi geri aldığı
  iptalEdildi?: boolean; // orijinal fişte: iptal edildiği (bilgi; bakiyeyi iptal fişi düzeltir)
  kullanici?: string;
  createdAt: number;
}

const KURUS = 0.005;
export const yuvarla = (n: number) => Math.round(n * 100) / 100;

function tarihte(f: Pick<Fis, "tarih">, tarih?: string) {
  return !tarih || f.tarih <= tarih;
}

// ---- Cari ----

// Pozitif: cari bize borçlu (B). Negatif: bizden alacaklı (A). Mahsupta karşı cari borçlanır.
export function cariBakiyesi(fisler: Fis[], cariId: string, tarih?: string): number {
  let b = 0;
  for (const f of fisler) {
    if (!tarihte(f, tarih)) continue;
    if (f.cariId === cariId) b += f.borc - f.alacak;
    if (f.tur === "mahsup" && f.karsiCariId === cariId) b += f.alacak;
  }
  return yuvarla(b);
}

export function cariBakiyeleri(fisler: Fis[], tarih?: string): Map<string, number> {
  const map = new Map<string, number>();
  const ekle = (id: string, t: number) => map.set(id, (map.get(id) ?? 0) + t);
  for (const f of fisler) {
    if (!tarihte(f, tarih)) continue;
    if (f.cariId) ekle(f.cariId, f.borc - f.alacak);
    if (f.tur === "mahsup" && f.karsiCariId) ekle(f.karsiCariId, f.alacak);
  }
  for (const [k, v] of map) map.set(k, yuvarla(v));
  return map;
}

export interface CariEkstreSatiri {
  fis: Fis;
  borc: number;
  alacak: number;
  bakiye: number;
}

// Tarih sırasıyla yürüyen bakiye. Aynı gün içinde fiş numarası sırası korunur.
export function cariEkstresi(fisler: Fis[], cariId: string): CariEkstreSatiri[] {
  const ilgili = fisler
    .filter((f) => f.cariId === cariId || (f.tur === "mahsup" && f.karsiCariId === cariId))
    .sort(fisSirasi);
  let bakiye = 0;
  return ilgili.map((f) => {
    const karsi = f.cariId !== cariId;
    const borc = karsi ? f.alacak : f.borc;
    const alacak = karsi ? 0 : f.alacak;
    bakiye = yuvarla(bakiye + borc - alacak);
    return { fis: f, borc, alacak, bakiye };
  });
}

export function fisSirasi(a: Fis, b: Fis): number {
  if (a.tarih !== b.tarih) return a.tarih < b.tarih ? -1 : 1;
  return a.no - b.no;
}

// ---- Hesap (kasa / banka) ----

// Bir fişin bir hesaba etkisi: + giriş, − çıkış.
export function hesapEtkisi(f: Fis, hesapId: string): number {
  if (!f.hesapTutari) return 0;
  let e = 0;
  if (f.hesapId === hesapId) e += f.hesapYonu === "cikis" ? -f.hesapTutari : f.hesapTutari;
  // Karşı hesap yalnızca virmanda (ve virmanın iptalinde) dolu: oraya giriş.
  if (f.karsiHesapId === hesapId) e += f.hesapTutari;
  return e;
}

export function hesapBakiyesi(fisler: Fis[], hesapId: string, tarih?: string): number {
  let b = 0;
  for (const f of fisler) if (tarihte(f, tarih)) b += hesapEtkisi(f, hesapId);
  return yuvarla(b);
}

// ---- İptal ----

// Yanlış fişin tam tersi: cari ve hesap etkisi sıfırlanır, iki fiş de ekstrede görünür.
// Mahsup için `mahsupIptalFisleri` kullanılır (iki cariyi birden geri almak gerekir).
export function iptalFisi(f: Fis, no: number, tarih: string, kullanici?: string): Omit<Fis, "id"> {
  return {
    no,
    tarih,
    tur: "iptal",
    aciklama: `İptal · Fiş ${f.no}${f.aciklama ? " · " + f.aciklama : ""}`,
    ...(f.cariId ? { cariId: f.cariId } : {}),
    borc: f.alacak,
    alacak: f.borc,
    ...(f.hesapId && f.hesapTutari
      ? {
          hesapId: f.hesapId,
          hesapYonu: f.hesapYonu === "cikis" ? ("giris" as const) : ("cikis" as const),
          hesapTutari: f.hesapTutari,
        }
      : {}),
    ...(f.tur === "virman" && f.karsiHesapId && f.hesapId
      ? // Virmanın tersi: giren hesaptan çıkar, çıkan hesaba girer.
        { hesapId: f.karsiHesapId, hesapYonu: "cikis" as const, karsiHesapId: f.hesapId }
      : {}),
    iptalEdilenFisId: f.id,
    ...(kullanici ? { kullanici } : {}),
    createdAt: Date.now(),
  };
}

// Mahsup iptalinde karşı carinin borcu da geri alınmalı: iptal fişi mahsup değil, bu yüzden karşı
// cari ayrıca alacaklandırılır. Bunun için mahsup, iki fişle (ödeyen ve alan) iptal edilir.
export function mahsupIptalFisleri(f: Fis, no: number, tarih: string): Omit<Fis, "id">[] {
  if (f.tur !== "mahsup") return [iptalFisi(f, no, tarih)];
  const ortak = { tarih, tur: "iptal" as const, iptalEdilenFisId: f.id, createdAt: Date.now() };
  return [
    { ...ortak, no, aciklama: `İptal · Fiş ${f.no} (ödeyen)`, cariId: f.cariId, borc: f.alacak, alacak: 0 },
    { ...ortak, no: no + 1, aciklama: `İptal · Fiş ${f.no} (alan)`, cariId: f.karsiCariId, borc: 0, alacak: f.alacak },
  ];
}

// ---- Doğrulama ----

export function fisHatasi(f: Omit<Fis, "id" | "no" | "createdAt">): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.tarih)) return "Tarih geçersiz";
  if (f.borc < 0 || f.alacak < 0) return "Borç ve alacak eksi olamaz";
  if ((f.hesapTutari ?? 0) < 0) return "Hesap tutarı eksi olamaz";
  const cariVar = f.borc > KURUS || f.alacak > KURUS;
  const hesapVar = (f.hesapTutari ?? 0) > KURUS;
  if (!cariVar && !hesapVar) return "Tutar girilmedi";
  if (cariVar && !f.cariId) return "Cari seçilmedi";
  if (hesapVar && !f.hesapId) return "Hesap seçilmedi";
  switch (f.tur) {
    case "tahsilat":
      if (f.hesapYonu !== "giris") return "Tahsilat hesaba giriş olmalı";
      break;
    case "odeme":
    case "gider":
    case "personel-odeme":
      if (f.hesapYonu !== "cikis") return "Ödeme hesaptan çıkış olmalı";
      break;
    case "virman":
      if (!f.karsiHesapId || f.karsiHesapId === f.hesapId) return "Virmanda iki farklı hesap gerekir";
      if (cariVar) return "Virman cariye yazılmaz";
      break;
    case "mahsup":
      if (!f.karsiCariId || f.karsiCariId === f.cariId) return "Mahsupta iki farklı cari gerekir";
      if (hesapVar) return "Mahsup kasadan geçmez";
      break;
  }
  return null;
}

// ---- Fiş kalıpları: ekranların kullanacağı tek yol ----

interface Temel {
  tarih: string;
  aciklama?: string;
  kullanici?: string;
}

export function satisFisi(t: Temel & { cariId: string; tutar: number; siparisId?: string; vade?: string }) {
  return taslak(t, "satis", { cariId: t.cariId, borc: t.tutar, alacak: 0, siparisId: t.siparisId, vade: t.vade });
}

export function tahsilatFisi(t: Temel & { cariId: string; tutar: number; hesapId: string }) {
  return taslak(t, "tahsilat", { cariId: t.cariId, borc: 0, alacak: t.tutar, hesapId: t.hesapId, hesapYonu: "giris", hesapTutari: t.tutar });
}

export function alisFisi(t: Temel & { cariId: string; tutar: number; vade?: string }) {
  return taslak(t, "alis", { cariId: t.cariId, borc: 0, alacak: t.tutar, vade: t.vade });
}

export function odemeFisi(t: Temel & { cariId: string; tutar: number; hesapId: string }) {
  return taslak(t, "odeme", { cariId: t.cariId, borc: t.tutar, alacak: 0, hesapId: t.hesapId, hesapYonu: "cikis", hesapTutari: t.tutar });
}

// Gider peşindir: gider kalemine borç ve alacak aynı anda yazılır (bakiye 0), harcama toplamı görünür.
export function giderFisi(t: Temel & { cariId: string; tutar: number; hesapId: string }) {
  return taslak(t, "gider", { cariId: t.cariId, borc: t.tutar, alacak: t.tutar, hesapId: t.hesapId, hesapYonu: "cikis", hesapTutari: t.tutar });
}

export function personelOdemeFisi(t: Temel & { personelId: string; tutar: number; hesapId: string }) {
  return taslak(t, "personel-odeme", {
    cariId: t.personelId,
    borc: 0,
    alacak: 0,
    hesapId: t.hesapId,
    hesapYonu: "cikis",
    hesapTutari: t.tutar,
  });
}

export function virmanFisi(t: Temel & { kaynakHesapId: string; hedefHesapId: string; tutar: number }) {
  return taslak(t, "virman", { borc: 0, alacak: 0, hesapId: t.kaynakHesapId, hesapYonu: "cikis", hesapTutari: t.tutar, karsiHesapId: t.hedefHesapId });
}

// Ödeyen cari bizim yerimize alan cariye ödedi: ödeyene A, alana B. Kasadan para geçmez.
export function mahsupFisi(t: Temel & { odeyenCariId: string; alanCariId: string; tutar: number }) {
  return taslak(t, "mahsup", { cariId: t.odeyenCariId, borc: 0, alacak: t.tutar, karsiCariId: t.alanCariId });
}

export function acilisCariFisi(t: Temel & { cariId: string; bakiye: number }) {
  return taslak(t, "acilis", {
    cariId: t.cariId,
    borc: t.bakiye > 0 ? yuvarla(t.bakiye) : 0,
    alacak: t.bakiye < 0 ? yuvarla(-t.bakiye) : 0,
  });
}

export function acilisHesapFisi(t: Temel & { hesapId: string; bakiye: number }) {
  return taslak(t, "acilis", {
    borc: 0,
    alacak: 0,
    hesapId: t.hesapId,
    hesapYonu: t.bakiye >= 0 ? "giris" : "cikis",
    hesapTutari: yuvarla(Math.abs(t.bakiye)),
  });
}

type FisTaslagi = Omit<Fis, "id" | "no" | "createdAt">;

function taslak(t: Temel, tur: FisTuru, alanlar: Partial<FisTaslagi> & { borc: number; alacak: number }): FisTaslagi {
  // Firestore undefined kabul etmez: boş alanlar hiç yazılmaz.
  const temiz = Object.fromEntries(Object.entries(alanlar).filter(([, v]) => v !== undefined)) as typeof alanlar;
  return {
    tarih: t.tarih,
    tur,
    aciklama: t.aciklama?.trim() ?? "",
    ...(t.kullanici ? { kullanici: t.kullanici } : {}),
    ...temiz,
  };
}

// ---- Siparişlerin "ödendi" görünümü (FIFO) ----

export interface FifoSatis {
  id: string; // sipariş kimliği
  tarih: string;
  tutar: number;
}

export interface FifoDurum {
  odenen: number;
  kalan: number;
  durum: "odendi" | "kismi" | "acik";
}

// Carinin toplam alacak tarafı (tahsilat, iade, açılıştaki alacak…) eski satıştan yeniye düşülür.
// Bakiyeyi etkilemez; yalnızca Siparişler'deki etiket içindir. `onOdenmis` açılıştan önce
// kapanmış kısmı (ör. açılış bakiyesine giren siparişin ödenmiş bölümü) verir.
export function fifoKapama(satislar: FifoSatis[], toplamOdeme: number): Map<string, FifoDurum> {
  const sirali = [...satislar].sort((a, b) => (a.tarih !== b.tarih ? (a.tarih < b.tarih ? -1 : 1) : a.id < b.id ? -1 : 1));
  let kalanPara = Math.max(0, toplamOdeme);
  const map = new Map<string, FifoDurum>();
  for (const s of sirali) {
    const odenen = yuvarla(Math.min(s.tutar, kalanPara));
    kalanPara = yuvarla(kalanPara - odenen);
    const kalan = yuvarla(s.tutar - odenen);
    map.set(s.id, { odenen, kalan, durum: kalan <= KURUS ? "odendi" : odenen <= KURUS ? "acik" : "kismi" });
  }
  return map;
}

// Bir müşterinin FIFO'ya giren ödemesi: satış dışı bütün alacaklar eksi satış dışı borçlar
// (ör. açılış borcu önce kapanır). Açılıştaki borç, en eski "satış" gibi davranır.
export function cariFifo(fisler: Fis[], cariId: string): Map<string, FifoDurum> {
  const satislar: FifoSatis[] = [];
  let odeme = 0;
  // İptal edilmiş satış listeden düşer; onu iptal eden fiş de ödeme sayılmaz.
  const iptalEdilenSatislar = new Set(
    fisler.filter((f) => f.cariId === cariId && f.tur === "satis" && f.iptalEdildi).map((f) => f.id)
  );
  for (const f of fisler) {
    if (f.cariId !== cariId) continue;
    if (iptalEdilenSatislar.has(f.id)) continue;
    if (f.tur === "iptal" && f.iptalEdilenFisId && iptalEdilenSatislar.has(f.iptalEdilenFisId)) continue;
    if (f.tur === "satis" && f.siparisId) satislar.push({ id: f.siparisId, tarih: f.tarih, tutar: f.borc });
    else if (f.tur === "acilis" && f.borc > 0) satislar.push({ id: `acilis:${f.id}`, tarih: "0000-00-00", tutar: f.borc });
    else odeme += f.alacak - f.borc;
  }
  return fifoKapama(satislar, odeme);
}
