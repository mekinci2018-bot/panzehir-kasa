"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Download, ShieldCheck } from "lucide-react";
import { useBankaHesaplari, useFirmalar, useGecisDurumu, useKasaKayitlari, useSiparisler } from "@/lib/hooks";
import { acilisCsv, acilisHesapla } from "@/lib/acilis";
import { acilisYaz } from "@/lib/gecis";
import { formatDate, formatTL, todayISO } from "@/lib/format";
import { FIRMA_TURU_LABEL } from "@/lib/firma";
import PageHeader from "@/components/PageHeader";
import BakiyeHucre from "@/components/BakiyeHucre";
import YukleniyorSatiri from "@/components/YukleniyorSatiri";

// Yeni fiş defterine geçiş: 1) açılış bakiyelerini gör ve Excel'e al, 2) tedarikçi ekstreleriyle
// karşılaştır, 3) açılışı yaz. Eski kayıtlara hiçbir şey yazılmaz.
export default function GecisPage() {
  const { firmalar, loading: fl } = useFirmalar();
  const { kayitlar, loading: kl } = useKasaKayitlari();
  const { siparisler, loading: sl } = useSiparisler();
  const { hesaplar } = useBankaHesaplari();
  const { gecis } = useGecisDurumu();
  const [tarih, setTarih] = useState("2026-12-31");
  const [sadeceAcik, setSadeceAcik] = useState(true);
  const [onay, setOnay] = useState(false);
  const [yaziliyor, setYaziliyor] = useState(false);

  const sonuc = useMemo(
    () => acilisHesapla(tarih, { firmalar, kayitlar, siparisler, bankaHesaplari: hesaplar }),
    [tarih, firmalar, kayitlar, siparisler, hesaplar]
  );
  const gorunen = sadeceAcik ? sonuc.cariler.filter((c) => Math.abs(c.acilis) >= 0.005) : sonuc.cariler;
  const yukleniyor = (fl || kl || sl) && kayitlar.length === 0;
  const tarihGelmedi = tarih > todayISO();

  function indir() {
    const blob = new Blob([acilisCsv(sonuc)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `acilis-bakiyeleri-${tarih}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function yaz() {
    if (!window.confirm(`${formatDate(tarih)} açılışı yeni fiş defterine yazılsın mı? Bu işlem bir kez yapılır.`)) return;
    setYaziliyor(true);
    try {
      const d = await acilisYaz(sonuc);
      alert(`Açılış yazıldı: ${d.cariSayisi} cari, ${d.hesapSayisi} hesap, ${d.fisSayisi} açılış fişi.`);
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "Yazılamadı, lütfen tekrar deneyin.");
    } finally {
      setYaziliyor(false);
    }
  }

  return (
    <div className="page-enter flex flex-col gap-6">
      <PageHeader
        title="Yeni sisteme geçiş"
        description="Tek defterli cari yapısına (fiş) geçiş için açılış bakiyeleri. Eski kayıtlar değişmez, arşiv olarak kalır."
      />

      {gecis ? (
        <div className="card px-5 py-4 flex items-center gap-3 border-[var(--accent-green)]">
          <CheckCircle2 className="w-5 h-5 text-[var(--accent-green)]" />
          <div className="text-sm">
            Açılış <b>{formatDate(gecis.acilisTarihi ?? "")}</b> tarihiyle yazıldı ({gecis.fisSayisi ?? 0} fiş,{" "}
            {gecis.yazildi ? new Date(gecis.yazildi).toLocaleString("tr-TR") : ""}).
          </div>
        </div>
      ) : (
        <ol className="card px-5 py-4 text-[13.5px] flex flex-col gap-1.5 list-decimal list-inside text-[#374151]">
          <li>Açılış tarihini seç (varsayılan 31.12.2026) ve rakamları incele.</li>
          <li>
            <b>Excel&apos;e al</b>, özellikle tedarikçileri kendi ekstreleriyle karşılaştır. Eksik alış varsa önce eski sisteme gir.
          </li>
          <li>Hepsi doğruysa en alttaki onayı işaretle ve <b>Açılışı yaz</b>.</li>
        </ol>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1.5 text-[13px] font-medium text-[var(--muted)]">
          Açılış tarihi
          <input type="date" className="input-field !w-[180px]" value={tarih} onChange={(e) => setTarih(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-[13px] h-10">
          <input type="checkbox" className="w-4 h-4 accent-[var(--primary)]" checked={sadeceAcik} onChange={(e) => setSadeceAcik(e.target.checked)} />
          Yalnızca bakiyesi olan cariler
        </label>
        <button className="btn-secondary inline-flex items-center gap-2 ml-auto" onClick={indir}>
          <Download className="w-4 h-4" /> Excel&apos;e al (CSV)
        </button>
      </div>

      {tarihGelmedi && (
        <p className="text-[13px] text-[var(--accent-orange)] -mt-3">
          Bu tarih henüz gelmedi: rakamlar bugüne kadarki hareketlerden. Açılış ancak tarih geçince yazılabilir.
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="card px-5 py-4">
          <div className="text-[13px] text-[var(--muted)]">Carilerden alacak (B)</div>
          <div className="tabular text-[21px] font-bold text-[var(--accent-red)] mt-1">{formatTL(sonuc.toplam.borclu)}</div>
        </div>
        <div className="card px-5 py-4">
          <div className="text-[13px] text-[var(--muted)]">Carilere borç (A)</div>
          <div className="tabular text-[21px] font-bold text-[var(--accent-blue)] mt-1">{formatTL(sonuc.toplam.alacakli)}</div>
        </div>
        <div className="card px-5 py-4">
          <div className="text-[13px] text-[var(--muted)]">Kasa ve banka toplamı</div>
          <div className="tabular text-[21px] font-bold mt-1">{formatTL(sonuc.toplam.kasa)}</div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--border)] text-sm font-semibold">Hesaplar</div>
        <table className="w-full text-sm data-table">
          <thead>
            <tr>
              <th>Hesap</th>
              <th className="w-[160px] text-right">Açılış · {formatDate(tarih)}</th>
              <th className="w-[160px] text-right">Bugün</th>
            </tr>
          </thead>
          <tbody>
            {sonuc.hesaplar.map((h) => (
              <tr key={h.id}>
                <td className="font-medium">{h.ad}</td>
                <td className="num font-semibold">{formatTL(h.acilis)}</td>
                <td className="num text-[var(--muted)]">{formatTL(h.bugun)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--border)] text-sm font-semibold">
          Cariler · {gorunen.length} / {sonuc.cariler.length}
        </div>
        {yukleniyor ? (
          <YukleniyorSatiri />
        ) : (
          <div className="table-scroll">
            <table className="w-full text-sm data-table">
              <thead>
                <tr>
                  <th>Cari</th>
                  <th className="w-[140px]">Tür</th>
                  <th className="w-[170px] text-right">Açılış · {formatDate(tarih)}</th>
                  <th className="w-[170px] text-right">Bugün</th>
                </tr>
              </thead>
              <tbody>
                {gorunen.map((c) => (
                  <tr key={c.id}>
                    <td className="font-medium">{c.ad}</td>
                    <td className="text-[var(--muted)]">{FIRMA_TURU_LABEL[c.tur as keyof typeof FIRMA_TURU_LABEL] ?? c.tur}</td>
                    <td className="num">
                      <BakiyeHucre bakiye={c.acilis} />
                    </td>
                    <td className="num text-[var(--muted)]">
                      <BakiyeHucre bakiye={c.bugun} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {sonuc.bagsizKayit > 0 && (
        <p className="text-[13px] text-[var(--accent-orange)] -mt-3">
          {sonuc.bagsizKayit} kasa kaydı hiçbir firmaya bağlı değil; açılışa girmez. Cariler sayfasının üstündeki eşleştirmeyle bağlayabilirsin.
        </p>
      )}

      {!gecis && (
        <div className="card px-5 py-4 flex flex-wrap items-center gap-4">
          <ShieldCheck className="w-5 h-5 text-[var(--muted)]" />
          <label className="flex items-center gap-2 text-[13.5px] flex-1 min-w-[260px]">
            <input type="checkbox" className="w-4 h-4 accent-[var(--primary)]" checked={onay} onChange={(e) => setOnay(e.target.checked)} />
            Rakamları kontrol ettim; tedarikçi bakiyeleri kendi ekstreleriyle uyuşuyor.
          </label>
          <button className="btn-primary disabled:opacity-40" disabled={!onay || tarihGelmedi || yaziliyor || yukleniyor} onClick={yaz}>
            {yaziliyor ? "Yazılıyor…" : "Açılışı yaz"}
          </button>
        </div>
      )}
    </div>
  );
}
