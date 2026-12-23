// Yeni fiş defterine geçişin YAZMA tarafı. Yalnızca yeni koleksiyonlara yazar
// (cariler, hesaplar, fisler, sistem/gecis); eski koleksiyonlara dokunmaz.
import { doc, getDoc, writeBatch } from "firebase/firestore";
import { getDb, ensureSignedIn } from "./firebase";
import { acilisCariFisi, acilisHesapFisi } from "./cari";
import type { AcilisSonucu } from "./acilis";

export const CARILER = "cariler";
export const HESAPLAR = "hesaplar";
export const FISLER = "fisler";

export interface GecisDurumu {
  acilisTarihi: string;
  yazildi: number;
  cariSayisi: number;
  hesapSayisi: number;
  fisSayisi: number;
}

// Açılışı yazar. İkinci kez yazılamaz: sistem/gecis belgesi varsa durur. Belge kimlikleri sabit
// olduğu için (cariler/{eski firma id}, fisler/acilis-c-{id}) yarıda kalan bir yazma tekrar
// çalıştırıldığında aynı belgelerin üzerine yazar, çift kayıt oluşmaz.
export async function acilisYaz(s: AcilisSonucu): Promise<GecisDurumu> {
  await ensureSignedIn();
  const db = getDb();
  const isaret = doc(db, "sistem", "gecis");
  if ((await getDoc(isaret)).exists()) throw new Error("Açılış zaten yazılmış.");

  const simdi = Date.now();
  const islemler: { yol: [string, string]; veri: Record<string, unknown> }[] = [];
  let no = 0;
  for (const c of s.cariler) {
    islemler.push({
      yol: [CARILER, c.id],
      veri: {
        ad: c.ad,
        tur: c.tur,
        ...(c.telefon ? { telefon: c.telefon } : {}),
        ...(c.pasif ? { pasif: true } : {}),
        createdAt: simdi,
        updatedAt: simdi,
      },
    });
    if (Math.abs(c.acilis) >= 0.005) {
      no += 1;
      islemler.push({
        yol: [FISLER, `acilis-c-${c.id}`],
        veri: { ...acilisCariFisi({ tarih: s.tarih, cariId: c.id, bakiye: c.acilis, aciklama: "Açılış bakiyesi" }), no, createdAt: simdi },
      });
    }
  }
  for (const h of s.hesaplar) {
    islemler.push({
      yol: [HESAPLAR, h.id],
      veri: {
        ad: h.ad,
        tur: h.tur,
        ...(h.iban ? { iban: h.iban } : {}),
        ...(h.pasif ? { pasif: true } : {}),
        createdAt: simdi,
        updatedAt: simdi,
      },
    });
    if (Math.abs(h.acilis) >= 0.005) {
      no += 1;
      islemler.push({
        yol: [FISLER, `acilis-h-${h.id}`],
        veri: { ...acilisHesapFisi({ tarih: s.tarih, hesapId: h.id, bakiye: h.acilis, aciklama: "Açılış bakiyesi" }), no, createdAt: simdi },
      });
    }
  }

  // Firestore toplu yazma sınırı 500; 400'lük parçalar.
  for (let i = 0; i < islemler.length; i += 400) {
    const batch = writeBatch(db);
    for (const { yol, veri } of islemler.slice(i, i + 400)) batch.set(doc(db, yol[0], yol[1]), veri);
    await batch.commit();
  }
  const durum: GecisDurumu = {
    acilisTarihi: s.tarih,
    yazildi: simdi,
    cariSayisi: s.cariler.length,
    hesapSayisi: s.hesaplar.length,
    fisSayisi: no,
  };
  const son = writeBatch(db);
  son.set(isaret, { ...durum, sonFisNo: no });
  await son.commit();
  return durum;
}
