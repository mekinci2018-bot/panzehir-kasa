"use client";

import { useMemo, useState } from "react";
import { Banknote, CreditCard, Landmark, CircleHelp } from "lucide-react";
import { tumHareketler, signed, type Hareket } from "@/lib/hareketler";
import { currentMonthKey, formatDate, formatTL, monthLabel } from "@/lib/format";
import type { BankaHesabi, KasaKaydi } from "@/lib/types";
import FirmaLink from "./FirmaLink";
import MonthNav from "./MonthNav";

// Kasa / banka ekstresi: seçilen hesabın (Nakit kasa, her banka hesabı, Kart / POS) ay ay giriş,
// çıkış ve yürüyen bakiyesi. Yalnızca okur; hareketler Kasa kayıtlarından (lib/hareketler.ts) gelir,
// bu yüzden toplamlar Kasa sayfasındaki Nakit / Banka / Kart kartlarıyla aynıdır.
type HesapAnahtari = "nakit" | "kart" | "secilmemis" | string;

interface HesapTanimi {
  anahtar: HesapAnahtari;
  ad: string;
  ikon: typeof Banknote;
  pasif?: boolean;
}

function hesabinMi(h: Hareket, anahtar: HesapAnahtari, bankaIdleri: Set<string>): boolean {
  if (anahtar === "nakit") return h.odemeSekli === "nakit";
  if (anahtar === "kart") return h.odemeSekli === "kart";
  if (anahtar === "secilmemis") return h.odemeSekli === "havale" && (!h.bankaHesapId || !bankaIdleri.has(h.bankaHesapId));
  return h.odemeSekli === "havale" && h.bankaHesapId === anahtar;
}

export default function HesapEkstresi({ kayitlar, hesaplar }: { kayitlar: KasaKaydi[]; hesaplar: BankaHesabi[] }) {
  const [secili, setSecili] = useState<HesapAnahtari>("nakit");
  const [ay, setAy] = useState(currentMonthKey);

  const hareketler = useMemo(() => tumHareketler(kayitlar), [kayitlar]);
  const bankaIdleri = useMemo(() => new Set(hesaplar.map((h) => h.id)), [hesaplar]);

  const tanimlar: HesapTanimi[] = useMemo(() => {
    const list: HesapTanimi[] = [{ anahtar: "nakit", ad: "Nakit kasa", ikon: Banknote }];
    for (const h of [...hesaplar].sort((a, b) => Number(!!a.pasif) - Number(!!b.pasif))) {
      list.push({ anahtar: h.id, ad: h.banka || h.hesapSahibi || "Banka hesabı", ikon: Landmark, pasif: h.pasif });
    }
    list.push({ anahtar: "kart", ad: "Kart / POS", ikon: CreditCard });
    if (hareketler.some((h) => hesabinMi(h, "secilmemis", bankaIdleri)))
      list.push({ anahtar: "secilmemis", ad: "Hesap seçilmemiş", ikon: CircleHelp });
    return list;
  }, [hesaplar, hareketler, bankaIdleri]);

  const bakiyeler = useMemo(() => {
    const map = new Map<HesapAnahtari, number>();
    for (const t of tanimlar) {
      map.set(t.anahtar, hareketler.filter((h) => hesabinMi(h, t.anahtar, bankaIdleri)).reduce((s, h) => s + signed(h), 0));
    }
    return map;
  }, [tanimlar, hareketler, bankaIdleri]);

  const ekstre = useMemo(() => {
    const ayBasi = `${ay}-01`;
    const sirali = hareketler
      .filter((h) => hesabinMi(h, secili, bankaIdleri))
      .sort((a, b) => (a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0));
    let devreden = 0;
    let giris = 0;
    let cikis = 0;
    let bakiye = 0;
    const satirlar: (Hareket & { bakiye: number })[] = [];
    for (const h of sirali) {
      if (h.tarih < ayBasi) {
        devreden += signed(h);
        bakiye = devreden;
        continue;
      }
      if (h.tarih.slice(0, 7) !== ay) continue;
      bakiye += signed(h);
      if (h.yon === "gelen") giris += h.tutar;
      else cikis += h.tutar;
      satirlar.push({ ...h, bakiye });
    }
    return { devreden, giris, cikis, kapanis: devreden + giris - cikis, satirlar };
  }, [hareketler, secili, ay, bankaIdleri]);

  const seciliAd = tanimlar.find((t) => t.anahtar === secili)?.ad ?? "";

  return (
    <section className="flex flex-col gap-4">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        {tanimlar.map((t) => {
          const aktif = t.anahtar === secili;
          const b = bakiyeler.get(t.anahtar) ?? 0;
          const Ikon = t.ikon;
          return (
            <button
              key={t.anahtar}
              onClick={() => setSecili(t.anahtar)}
              aria-pressed={aktif}
              className={`text-left rounded-2xl border px-4 py-3.5 transition-colors ${
                aktif ? "bg-white border-[var(--primary)] shadow-[0_0_0_3px_var(--focus-ring)]" : "bg-white border-[var(--border)] hover:border-[var(--border-strong)]"
              } ${t.pasif ? "opacity-60" : ""}`}
            >
              <div className="flex items-center gap-2 text-[13px] text-[var(--muted)]">
                <Ikon className="w-4 h-4 shrink-0" strokeWidth={1.8} />
                <span className="truncate">{t.ad}</span>
              </div>
              <div className={`tabular text-[19px] font-bold mt-1 ${b < -0.005 ? "text-[var(--accent-red)]" : ""}`}>{formatTL(b)}</div>
            </button>
          );
        })}
      </div>

      <div className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold">{seciliAd} · hesap ekstresi</h2>
          <MonthNav monthKey={ay} onChange={setAy} />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-[var(--border)] border-b border-[var(--border)]">
          {[
            ["Devreden", ekstre.devreden, ""],
            ["Giriş", ekstre.giris, "text-[var(--accent-green)]"],
            ["Çıkış", ekstre.cikis, "text-[var(--accent-red)]"],
            [`${monthLabel(ay)} sonu`, ekstre.kapanis, "font-bold"],
          ].map(([ad, tutar, renk]) => (
            <div key={ad as string} className="bg-white px-5 py-3">
              <div className="text-[12.5px] text-[var(--muted)]">{ad}</div>
              <div className={`tabular text-[16px] font-semibold mt-0.5 ${renk}`}>{formatTL(tutar as number)}</div>
            </div>
          ))}
        </div>
        {ekstre.satirlar.length === 0 ? (
          <div className="px-5 py-8 text-sm text-center text-[var(--muted)]">{monthLabel(ay)} içinde bu hesapta hareket yok.</div>
        ) : (
          <div className="table-scroll">
            <table className="w-full text-sm data-table">
              <thead>
                <tr>
                  <th className="w-[110px]">Tarih</th>
                  <th>Cari</th>
                  <th>Açıklama</th>
                  <th className="w-[130px] text-right">Giriş</th>
                  <th className="w-[130px] text-right">Çıkış</th>
                  <th className="w-[150px] text-right">Bakiye</th>
                </tr>
              </thead>
              <tbody>
                {ekstre.satirlar.map((h, i) => (
                  <tr key={`${h.kayitId}-${h.odemeIndex ?? "p"}-${h.bacak ?? ""}-${i}`}>
                    <td className="tabular">{formatDate(h.tarih)}</td>
                    <td>
                      <FirmaLink firmaId={h.firmaId} personelId={h.personelId} ad={h.firma || "—"} className="font-medium" />
                    </td>
                    <td className="text-[var(--muted)]">{[h.aciklama, h.kartAciklama].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="num text-[var(--accent-green)] font-medium">{h.yon === "gelen" ? formatTL(h.tutar) : ""}</td>
                    <td className="num text-[var(--accent-red)] font-medium">{h.yon === "giden" ? formatTL(h.tutar) : ""}</td>
                    <td className={`num font-semibold ${h.bakiye < -0.005 ? "text-[var(--accent-red)]" : ""}`}>{formatTL(h.bakiye)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
