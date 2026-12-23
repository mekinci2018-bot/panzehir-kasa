// Yeni fiş defterine geçiş: eski verilerden (kasaKayitlari + siparisler) açılış bakiyelerini çıkarır.
//
// Cari bakiyesi, cari ekstresinin (lib/firma.ts ekstreOlustur) seçilen tarihe kadarki son
// satırıdır; yani ekranda görülen ekstreyle birebir aynıdır. Hesap bakiyesi, kasa hareketlerinin
// (lib/hareketler.ts) o tarihe kadarki toplamıdır; Kasa ve Banka sayfasıyla aynıdır.
// Saf hesap: hiçbir şey yazmaz.
import { siparisOdemeleri } from "./dagitim";
import { ekstreOlustur, firmaTuru } from "./firma";
import { signed, tumHareketler } from "./hareketler";
import { kayitFirmayaAitMi } from "./kayit";
import type { CariTuru, HesapTuru } from "./cari";
import type { BankaHesabi, Firma, KasaKaydi, Siparis } from "./types";

export interface AcilisCari {
  id: string; // eski firma kimliği; yeni carinin kimliği de bu olur
  ad: string;
  tur: CariTuru;
  telefon?: string;
  pasif?: boolean;
  acilis: number; // seçilen tarihteki bakiye (+ B, − A)
  bugun: number; // bugünkü bakiye (karşılaştırma için)
}

export interface AcilisHesap {
  id: string; // "nakit", "kart-pos", "havale-secilmemis" ya da eski banka hesabı kimliği
  ad: string;
  tur: HesapTuru;
  iban?: string;
  pasif?: boolean;
  acilis: number;
  bugun: number;
}

export interface AcilisSonucu {
  tarih: string;
  cariler: AcilisCari[];
  hesaplar: AcilisHesap[];
  bagsizKayit: number; // firmaya bağlanmamış eski serbest metin kayıt sayısı (açılışa girmez)
  toplam: { borclu: number; alacakli: number; kasa: number };
}

const yuvarla = (n: number) => Math.round(n * 100) / 100;

export function acilisHesapla(
  tarih: string,
  veri: { firmalar: Firma[]; kayitlar: KasaKaydi[]; siparisler: Siparis[]; bankaHesaplari: BankaHesabi[] }
): AcilisSonucu {
  const { firmalar, kayitlar, siparisler, bankaHesaplari } = veri;
  const odemeler = siparisOdemeleri(kayitlar);

  const cariler: AcilisCari[] = firmalar.map((f) => {
    const satirlar = ekstreOlustur(
      kayitlar.filter((k) => kayitFirmayaAitMi(k, f.id)),
      siparisler.filter((s) => s.firmaId === f.id),
      odemeler,
      f.id
    );
    let acilis = 0;
    for (const s of satirlar) if (s.tarih <= tarih) acilis = s.bakiye;
    const bugun = satirlar.length ? satirlar[satirlar.length - 1].bakiye : 0;
    return {
      id: f.id,
      ad: f.ad,
      tur: firmaTuru(f),
      ...(f.telefon ? { telefon: f.telefon } : {}),
      ...(f.pasif ? { pasif: true } : {}),
      acilis: yuvarla(acilis),
      bugun: yuvarla(bugun),
    };
  });

  const bankaIdleri = new Set(bankaHesaplari.map((b) => b.id));
  const anahtar = (h: ReturnType<typeof tumHareketler>[number]) =>
    h.odemeSekli === "nakit"
      ? "nakit"
      : h.odemeSekli === "kart"
        ? "kart-pos"
        : h.bankaHesapId && bankaIdleri.has(h.bankaHesapId)
          ? h.bankaHesapId
          : "havale-secilmemis";
  const acilisMap = new Map<string, number>();
  const bugunMap = new Map<string, number>();
  for (const h of tumHareketler(kayitlar)) {
    const a = anahtar(h);
    bugunMap.set(a, (bugunMap.get(a) ?? 0) + signed(h));
    if (h.tarih <= tarih) acilisMap.set(a, (acilisMap.get(a) ?? 0) + signed(h));
  }
  const hesap = (id: string, ad: string, tur: HesapTuru, ek: Partial<AcilisHesap> = {}): AcilisHesap => ({
    id,
    ad,
    tur,
    ...ek,
    acilis: yuvarla(acilisMap.get(id) ?? 0),
    bugun: yuvarla(bugunMap.get(id) ?? 0),
  });
  const hesaplar: AcilisHesap[] = [
    hesap("nakit", "Nakit kasa", "nakit"),
    ...bankaHesaplari.map((b) =>
      hesap(b.id, [b.banka, b.aciklama].filter(Boolean).join(" · ") || "Banka hesabı", "banka", {
        ...(b.iban ? { iban: b.iban } : {}),
        ...(b.pasif ? { pasif: true } : {}),
      })
    ),
    hesap("kart-pos", "Kart / POS", "pos"),
  ];
  if (acilisMap.has("havale-secilmemis") || bugunMap.has("havale-secilmemis")) {
    hesaplar.push(hesap("havale-secilmemis", "Banka (hesap seçilmemiş)", "banka"));
  }

  let borclu = 0;
  let alacakli = 0;
  for (const c of cariler) {
    if (c.acilis > 0) borclu += c.acilis;
    else alacakli += -c.acilis;
  }
  const kasa = hesaplar.reduce((t, h) => t + h.acilis, 0);
  const bagsizKayit = kayitlar.filter((k) => !k.firmaId && !k.personelId && !k.tur && k.firma.trim()).length;

  return {
    tarih,
    cariler: cariler.sort((a, b) => a.ad.localeCompare(b.ad, "tr")),
    hesaplar,
    bagsizKayit,
    toplam: { borclu: yuvarla(borclu), alacakli: yuvarla(alacakli), kasa: yuvarla(kasa) },
  };
}

// Excel'de açılan CSV (noktalı virgül, Türkçe ondalık).
export function acilisCsv(s: AcilisSonucu): string {
  const tl = (n: number) => n.toFixed(2).replace(".", ",");
  const satir = (alanlar: (string | number)[]) => alanlar.map((a) => `"${String(a).replace(/"/g, '""')}"`).join(";");
  const out = [satir(["Bölüm", "Ad", "Tür", `Açılış (${s.tarih})`, "B/A", "Bugün"])];
  for (const c of s.cariler) out.push(satir(["Cari", c.ad, c.tur, tl(Math.abs(c.acilis)), c.acilis > 0 ? "B" : c.acilis < 0 ? "A" : "", tl(c.bugun)]));
  for (const h of s.hesaplar) out.push(satir(["Hesap", h.ad, h.tur, tl(h.acilis), "", tl(h.bugun)]));
  return "\ufeff" + out.join("\r\n");
}
