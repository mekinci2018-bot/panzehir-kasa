"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, FileText, Handshake, Plus } from "lucide-react";
import { YazdirButonu, YazdirmaBasligi } from "@/components/Yazdir";
import FirmaIslemMenu from "@/components/FirmaIslemMenu";
import FirmaFormModal from "@/components/FirmaFormModal";
import { useBankaHesaplari, useFirmalar, useKasaKayitlari, useSiparisler, kartOnerileri } from "@/lib/hooks";
import { dagitimToplamlari, kayitKalani, siparisOdemeSatirlari, siparisOdemeleri } from "@/lib/dagitim";
import { tahsilatPlani, tahsilatYap } from "@/lib/tahsilat";
import { addKasaKaydi } from "@/lib/db";
import AmountModal from "@/components/AmountModal";
import VeresiyeModal from "@/components/VeresiyeModal";
import { bildir } from "@/components/Bildirim";
import { odemeDurumu, siparisHesap } from "@/lib/siparis";
import SiparisDetayModal from "@/components/SiparisDetayModal";
import { ekstreOlustur, FIRMA_TURU_LABEL, firmaTuru, type EkstreSatiri } from "@/lib/firma";
import { kayitFirmayaAitMi } from "@/lib/kayit";
import MahsupModal from "@/components/MahsupModal";
import { sirala, useSiralama, type SiraSutunlari } from "@/lib/siralama";
import { SiraTh } from "@/components/SiraBasligi";
import type { KasaKaydi } from "@/lib/types";
import { ODEME_SEKLI_LABEL, currentMonthKey, formatDate, formatTL, shiftMonthKey, todayISO } from "@/lib/format";
import { hareketlerOf } from "@/lib/hareketler";
import EmptyState from "@/components/EmptyState";
import YukleniyorSatiri from "@/components/YukleniyorSatiri";
import BakiyeHucre from "@/components/BakiyeHucre";
import KayitDetayModal from "@/components/KayitDetayModal";

type AralikTuru = "tumu" | "buAy" | "gecenAy" | "buYil" | "ozel";

const ARALIKLAR: { tur: AralikTuru; label: string }[] = [
  { tur: "tumu", label: "Tümü" },
  { tur: "buAy", label: "Bu ay" },
  { tur: "gecenAy", label: "Geçen ay" },
  { tur: "buYil", label: "Bu yıl" },
  { tur: "ozel", label: "Özel" },
];

function ayAraligi(ay: string) {
  const [y, m] = ay.split("-").map(Number);
  return { bas: `${ay}-01`, bit: `${ay}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}` };
}

// "" means open-ended on that side.
function hazirAralik(tur: AralikTuru): { bas: string; bit: string } {
  const bugun = todayISO();
  if (tur === "buAy") return ayAraligi(currentMonthKey());
  if (tur === "gecenAy") return ayAraligi(shiftMonthKey(currentMonthKey(), -1));
  if (tur === "buYil") return { bas: `${bugun.slice(0, 4)}-01-01`, bit: `${bugun.slice(0, 4)}-12-31` };
  return { bas: "", bit: "" };
}

const EKSTRE_SUTUNLARI: SiraSutunlari<EkstreSatiri> = {
  tarih: (s) => s.tarih,
  aciklama: (s) => s.aciklama,
  borc: (s) => s.borc || null,
  alacak: (s) => s.alacak || null,
};

const HARCAMA_SUTUNLARI: SiraSutunlari<KasaKaydi> = {
  tarih: (k) => k.tarih,
  aciklama: (k) => k.aciklama,
  odeme: (k) => ODEME_SEKLI_LABEL[k.odemeSekli],
  tutar: (k) => (k.yon === "giden" ? k.toplamTutar : -k.toplamTutar),
};

function DevredenSatiri({ tarih, bakiye }: { tarih: string; bakiye: number }) {
  return (
    <tr className="bg-[#f8f8fa]">
      <td className="tabular">{formatDate(tarih)}</td>
      <td className="font-medium">Devreden bakiye</td>
      <td></td>
      <td className="num"></td>
      <td className="num"></td>
      <td className="num">
        <BakiyeHucre bakiye={bakiye} />
      </td>
    </tr>
  );
}

export default function CariEkstrePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { firmalar, loading: firmaLoading } = useFirmalar();
  const { kayitlar, silinenler: silinenKayitlar, loading } = useKasaKayitlari();
  const { hesaplar } = useBankaHesaplari();
  const { siparisler, silinenler: silinenSiparisler } = useSiparisler();
  const tumKayitlar = useMemo(() => [...kayitlar, ...silinenKayitlar], [kayitlar, silinenKayitlar]);
  const tumSiparisler = useMemo(() => [...siparisler, ...silinenSiparisler], [siparisler, silinenSiparisler]);
  const [detayId, setDetayId] = useState<string | null>(null);
  const [siparisDetayId, setSiparisDetayId] = useState<string | null>(null);
  const [duzenle, setDuzenle] = useState(false);
  const [mahsupAcik, setMahsupAcik] = useState(false);
  // Ekstreden fiş: borç/alacak kalemi (veresiye) ya da tahsilat/ödeme (açık kalemlere eskiden yeniye).
  const [kalemFisi, setKalemFisi] = useState<"gelen" | "giden" | null>(null);
  const [paraFisi, setParaFisi] = useState<"gelen" | "giden" | null>(null);
  const [aralik, setAralik] = useState<{ tur: AralikTuru; bas: string; bit: string }>({ tur: "tumu", bas: "", bit: "" });
  const aralikta = (tarih: string) => (!aralik.bas || tarih >= aralik.bas) && (!aralik.bit || tarih <= aralik.bit);
  const { sira, sirala: siraDegistir } = useSiralama("ekstre");
  const { sira: harcamaSira, sirala: harcamaSiraDegistir } = useSiralama("harcama-dokumu");

  const firma = firmalar.find((f) => f.id === id);
  // Mahsup iki firmanın ekstresinde de görünür: karşı taraf olarak bağlı kayıtlar da bu listeye girer.
  const firmaKayitlari = useMemo(() => kayitlar.filter((k) => kayitFirmayaAitMi(k, id)), [kayitlar, id]);
  const firmaSiparisleri = useMemo(() => siparisler.filter((s) => s.firmaId === id), [siparisler, id]);
  const odemeler = useMemo(() => siparisOdemeleri(kayitlar), [kayitlar]);
  const satirlar = useMemo(
    () => ekstreOlustur(firmaKayitlari, firmaSiparisleri, odemeler, id),
    [firmaKayitlari, firmaSiparisleri, odemeler, id]
  );

  // The running balance is computed over all history; a range shows its slice, opening with the
  // balance carried in from before it.
  const aralikSatirlari = satirlar.filter((s) => aralikta(s.tarih));
  const devreden = aralik.bas ? ([...satirlar].reverse().find((s) => s.tarih < aralik.bas)?.bakiye ?? 0) : 0;
  // Sorting only reorders the rows; each row keeps its running balance from the date order. Sorted by
  // anything but the date, that balance no longer reads top to bottom, so the column is hidden.
  const gosterilenSatirlar = sirala(aralikSatirlari, sira, EKSTRE_SUTUNLARI);
  const bakiyeGorunur = !sira || sira.sutun === "tarih";
  const devredenYeri = !aralik.bas || !bakiyeGorunur ? null : sira?.yon === "azalan" ? "alt" : "ust";

  // Ciro: sales and orders in the range. Order payments are Kasa records too, so they count as
  // collections only, on the day the money came in.
  const toplamlar = (() => {
    let ciro = 0;
    let tahsilat = 0;
    for (const k of firmaKayitlari) {
      if (k.yon !== "gelen") continue;
      if (!k.siparisId && aralikta(k.tarih)) ciro += k.toplamTutar;
      for (const h of hareketlerOf(k)) if (aralikta(h.tarih)) tahsilat += h.tutar;
    }
    for (const s of firmaSiparisleri) {
      if (!aralikta(s.tarih)) continue;
      ciro += s.tutar;
      tahsilat += s.oncekiOdenen ?? 0;
    }
    const bakiye = aralikSatirlari.length ? aralikSatirlari[aralikSatirlari.length - 1].bakiye : devreden;
    let borc = 0;
    let alacak = 0;
    for (const s of aralikSatirlari) {
      borc += s.borc;
      alacak += s.alacak;
    }
    return { ciro, tahsilat, bakiye, borc, alacak };
  })();

  const aralikMetni = aralik.bas || aralik.bit
    ? `${aralik.bas ? formatDate(aralik.bas) : "Başlangıç"} – ${aralik.bit ? formatDate(aralik.bit) : "Bugün"}`
    : "Tüm hareketler";

  // Sipariş satırlarının yanındaki Ödendi / Kısmi / Açık etiketi ve açık sipariş özeti.
  const siparisDurumlari = useMemo(() => {
    const map = new Map<string, { durum: ReturnType<typeof odemeDurumu>; kalan: number; oran: number }>();
    for (const sp of firmaSiparisleri) {
      const h = siparisHesap(sp, odemeler);
      map.set(sp.id, { durum: odemeDurumu(sp, h), kalan: h.kalan, oran: sp.tutar > 0 ? Math.min(1, h.odenen / sp.tutar) : 1 });
    }
    return map;
  }, [firmaSiparisleri, odemeler]);
  const acikSiparisler = firmaSiparisleri.filter((sp) => (siparisDurumlari.get(sp.id)?.kalan ?? 0) > 0.005);
  const enEskiAcik = acikSiparisler.reduce<string | null>((m, sp) => (!m || sp.tarih < m ? sp.tarih : m), null);

  const detay = detayId ? kayitlar.find((k) => k.id === detayId) : undefined;
  const siparisDetay = siparisDetayId ? siparisler.find((s) => s.id === siparisDetayId) : undefined;
  const gider = firma ? firmaTuru(firma) === "gider" : false;

  // Expense items have no cari: just what was spent in the range, newest first.
  const harcamalar = sirala(
    [...firmaKayitlari]
      .filter((k) => aralikta(k.tarih))
      .sort((a, b) => (a.tarih === b.tarih ? b.createdAt - a.createdAt : a.tarih < b.tarih ? 1 : -1)),
    harcamaSira,
    HARCAMA_SUTUNLARI
  );
  const toplamHarcama = harcamalar.reduce((s, k) => s + (k.yon === "giden" ? k.toplamTutar : -k.toplamTutar), 0);

  // Tahsilat / ödeme penceresinde: girilen tutar hangi kalemleri kapatır, ne kadarı avans kalır.
  function paraOnizleme(tutar: number, yon: "gelen" | "giden") {
    if (!firma) return null;
    const plan = tahsilatPlani(
      { firmaId: firma.id, firma: firma.ad, tarih: todayISO(), tutar, odemeSekli: "nakit", yon },
      { kayitlar, siparisler }
    );
    const kayitToplamlari = dagitimToplamlari(kayitlar).kayit;
    const dagitilan = plan.reduce((t, p) => t + p.tutar, 0);
    const avans = tutar - dagitilan;
    return (
      <div className="rounded-xl bg-[#f7f8f9] border border-[var(--border)] px-4 py-3 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 text-[12.5px]">
          <span className="font-semibold text-[#374151]">{yon === "gelen" ? "Kapanacak kalemler" : "Düşülecek borçlar"}</span>
          <span className="text-[var(--muted)]">{yon === "gelen" ? "eskiden yeniye" : "vadesi yakından, sonra eskiden yeniye"}</span>
        </div>
        {plan.length === 0 && <div className="text-[13px] text-[var(--muted)]">Açık kalem yok; tutarın tamamı avans olarak kalır.</div>}
        {plan.map((p) => {
          const sp = p.hedefTur === "siparis" ? siparisler.find((x) => x.id === p.id) : undefined;
          const k = p.hedefTur === "kayit" ? kayitlar.find((x) => x.id === p.id) : undefined;
          const ad = sp ? sp.urun || "Sipariş" : k?.aciklama || "Kalem";
          const onceki = sp ? siparisHesap(sp, odemeler).kalan : k ? kayitKalani(k, kayitToplamlari) : p.tutar;
          const sonra = Math.max(0, onceki - p.tutar);
          return (
            <div key={`${p.hedefTur}-${p.id}`} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-3 text-[13px]">
                <span className="truncate font-medium">{ad}</span>
                <span className={`tabular font-semibold shrink-0 ${sonra < 0.005 ? "text-[var(--accent-green)]" : "text-[#8a4b08]"}`}>
                  {formatTL(p.tutar)} · {sonra < 0.005 ? "kapanır" : `${formatTL(sonra)} kalan`}
                </span>
              </div>
              <span className="h-1.5 rounded-full bg-[#e3e7eb] overflow-hidden" aria-hidden="true">
                <span
                  className={`block h-full ${sonra < 0.005 ? "bg-[var(--primary)]" : "bg-[var(--accent-orange)]"}`}
                  style={{ width: `${onceki > 0 ? Math.round(((onceki - sonra) / onceki) * 100) : 100}%` }}
                />
              </span>
            </div>
          );
        })}
        {avans > 0.005 && (
          <div className="text-[12.5px] text-[var(--accent-blue)] font-medium">
            {formatTL(avans)} açık kaleme sığmıyor, avans olarak kalır.
          </div>
        )}
      </div>
    );
  }

  if (!firma) {
    return (
      <div className="card">
        {firmaLoading ? (
          <YukleniyorSatiri />
        ) : (
          <EmptyState icon={FileText} title="Firma bulunamadı" description="Bu firma silinmiş ya da başka bir firmayla birleştirilmiş olabilir." />
        )}
      </div>
    );
  }

  return (
    <div className="page-enter flex flex-col gap-6 print:gap-4">
      <YazdirmaBasligi
        baslik={gider ? "Harcama Dökümü" : "Cari Hesap Ekstresi"}
        altBaslik={firma.ad}
        donem={aralikMetni}
        filtreler={[FIRMA_TURU_LABEL[firmaTuru(firma)], firma.telefon ? `Tel: ${firma.telefon}` : ""].filter(Boolean)}
      />

      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div className="flex flex-col gap-3">
          <nav className="text-[13px] text-[var(--muted)] flex items-center gap-1.5" aria-label="Konum">
            <Link href="/firmalar" className="hover:text-[var(--foreground)]">Cariler</Link>
            <span aria-hidden="true">/</span>
            <span className="text-[var(--foreground)] font-medium">{firma.ad}</span>
          </nav>
          <div className="flex items-center gap-4">
            <span
              aria-hidden="true"
              className="w-14 h-14 rounded-2xl bg-[var(--primary-soft)] text-[var(--accent-green)] flex items-center justify-center text-[19px] font-bold shrink-0"
            >
              {firma.ad.split(" ").filter(Boolean).slice(0, 2).map((k) => k[0]).join("").toLocaleUpperCase("tr-TR")}
            </span>
            <div>
              <h1 className="text-[26px] font-bold tracking-[-0.02em] flex items-center gap-2">
                {firma.ad}
                {firma.pasif && <span className="badge bg-[#f1f1f4] text-[var(--muted)]">Pasif</span>}
              </h1>
              <div className="flex flex-wrap gap-2 mt-1.5">
                {[FIRMA_TURU_LABEL[firmaTuru(firma)], firma.telefon, firma.not].filter(Boolean).map((e) => (
                  <span key={e} className="px-2.5 py-1 rounded-full bg-white border border-[var(--border)] text-[12.5px] text-[#374151]">
                    {e}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 print:hidden">
          {/* Mahsup: bu firma müşteriyse ödeyen, tedarikçi / gider kalemiyse alan taraf olarak gelir. */}
          <button
            className="btn-secondary inline-flex items-center gap-1.5"
            onClick={() => setMahsupAcik(true)}
            title="Aracılı ödeme: müşteri parayı doğrudan tedarikçiye ödedi"
          >
            <Handshake className="w-4 h-4" /> Mahsup
          </button>
          <YazdirButonu dosyaAdi={`${gider ? "Harcama Dökümü" : "Cari Ekstre"} - ${firma.ad}`} />
          <FirmaIslemMenu
            firma={firma}
            firmalar={firmalar}
            kayitlar={tumKayitlar}
            siparisler={tumSiparisler}
            onEdit={() => setDuzenle(true)}
            onDeleted={() => router.push("/firmalar")}
          />
        </div>
      </div>

      {mahsupAcik && firma && (
        <MahsupModal
          baslangic={
            firmaTuru(firma) === "musteri"
              ? { odeyen: { firmaId: firma.id, firma: firma.ad } }
              : { alan: { firmaId: firma.id, firma: firma.ad } }
          }
          onClose={() => setMahsupAcik(false)}
        />
      )}

      {duzenle && (
        <FirmaFormModal
          firma={firma}
          firmalar={firmalar}
          bagliKayitlar={firmaKayitlari}
          bagliSiparisIds={firmaSiparisleri.map((s) => s.id)}
          onClose={() => setDuzenle(false)}
        />
      )}

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <div className="inline-flex rounded-[9px] border border-[var(--border-strong)] p-0.5 bg-[#f6f6f8] text-[13px]">
          {ARALIKLAR.map(({ tur, label }) => (
            <button
              key={tur}
              className={`px-3 py-1 rounded-[7px] font-medium transition-colors ${
                aralik.tur === tur ? "bg-white shadow-sm text-[var(--foreground)]" : "text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
              onClick={() => setAralik(tur === "ozel" ? { ...aralik, tur } : { tur, ...hazirAralik(tur) })}
            >
              {label}
            </button>
          ))}
        </div>
        {aralik.tur === "ozel" ? (
          <div className="flex items-center gap-1.5">
            <input type="date" className="input-field !py-1 !w-[150px] !text-[13px]" value={aralik.bas} onChange={(e) => setAralik({ ...aralik, bas: e.target.value })} />
            <span className="text-[var(--muted)]">–</span>
            <input type="date" className="input-field !py-1 !w-[150px] !text-[13px]" value={aralik.bit} min={aralik.bas || undefined} onChange={(e) => setAralik({ ...aralik, bit: e.target.value })} />
          </div>
        ) : (
          <span className="text-[13px] text-[var(--muted)] tabular">{aralikMetni}</span>
        )}
      </div>

      {gider ? (
        <>
          <div className="card px-5 py-4 flex items-center justify-between gap-4">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted)]">Toplam harcama · {aralikMetni}</div>
            <div className="tabular text-lg font-semibold">{formatTL(toplamHarcama)}</div>
          </div>
          <div className="card overflow-hidden">
            {loading && harcamalar.length === 0 ? (
              <YukleniyorSatiri />
            ) : harcamalar.length === 0 ? (
              <EmptyState icon={FileText} title="Harcama yok" description="Bu dönemde bu kaleme bağlı kasa kaydı yok." />
            ) : (
              <div className="table-scroll print:max-h-none print:overflow-visible">
                <table className="w-full text-sm data-table">
                  <thead>
                    <tr>
                      <SiraTh sutun="tarih" sira={harcamaSira} onSirala={harcamaSiraDegistir} className="w-[110px]">Tarih</SiraTh>
                      <SiraTh sutun="aciklama" sira={harcamaSira} onSirala={harcamaSiraDegistir}>Açıklama</SiraTh>
                      <SiraTh sutun="odeme" sira={harcamaSira} onSirala={harcamaSiraDegistir} className="w-[200px]">Ödeme</SiraTh>
                      <SiraTh sutun="tutar" sira={harcamaSira} onSirala={harcamaSiraDegistir} className="w-[150px] text-right">Tutar</SiraTh>
                    </tr>
                  </thead>
                  <tbody>
                    {harcamalar.map((k) => (
                      <tr key={k.id} className="cursor-pointer print:cursor-auto" onClick={() => setDetayId(k.id)}>
                        <td className="tabular">{formatDate(k.tarih)}</td>
                        <td>{k.aciklama || "—"}</td>
                        <td className="text-[var(--muted)]">{[ODEME_SEKLI_LABEL[k.odemeSekli], k.kartAciklama].filter(Boolean).join(" · ")}</td>
                        <td className={`num font-medium ${k.yon === "gelen" ? "text-[var(--accent-green)]" : ""}`}>
                          {k.yon === "gelen" ? "+" : ""}
                          {formatTL(k.toplamTutar)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
      <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 print:grid-cols-4">
        <div className="card px-5 py-4">
          <div className="text-[13px] text-[var(--muted)]">Toplam borç</div>
          <div className="tabular text-[21px] font-bold mt-1">{formatTL(toplamlar.borc)}</div>
          <div className="text-[12px] text-[var(--muted)] mt-0.5">Ciro {formatTL(toplamlar.ciro)}</div>
        </div>
        <div className="card px-5 py-4">
          <div className="text-[13px] text-[var(--muted)]">Toplam alacak</div>
          <div className="tabular text-[21px] font-bold mt-1 text-[var(--accent-blue)]">{formatTL(toplamlar.alacak)}</div>
          <div className="text-[12px] text-[var(--muted)] mt-0.5">Tahsilat {formatTL(toplamlar.tahsilat)}</div>
        </div>
        <div className="card px-5 py-4">
          <div className="text-[13px] text-[var(--muted)]">Açık sipariş</div>
          <div className="tabular text-[21px] font-bold mt-1">{acikSiparisler.length} kalem</div>
          <div className="text-[12px] text-[var(--muted)] mt-0.5">
            {enEskiAcik ? `En eskisi ${formatDate(enEskiAcik)}` : "Hepsi ödendi"}
          </div>
        </div>
        <div
          className={`rounded-2xl border px-5 py-4 ${
            toplamlar.bakiye > 0.005
              ? "bg-[#fff6f5] border-[#f7d9d6]"
              : toplamlar.bakiye < -0.005
                ? "bg-[#f4f7ff] border-[#d8e2fb]"
                : "bg-white border-[var(--border)]"
          }`}
        >
          <div className="text-[13px] text-[var(--muted)]">
            {aralik.bit && aralik.bit < todayISO() ? `${formatDate(aralik.bit)} bakiyesi` : "Bakiye"}
            {toplamlar.bakiye > 0.005 ? " · bize borçlu" : toplamlar.bakiye < -0.005 ? " · bizden alacaklı" : ""}
          </div>
          <div className="text-[21px] font-bold mt-1">
            <BakiyeHucre bakiye={toplamlar.bakiye} />
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading && satirlar.length === 0 ? (
          <YukleniyorSatiri />
        ) : satirlar.length === 0 ? (
          <EmptyState icon={FileText} title="Henüz hareket yok" description="Bu firmaya bağlı sipariş ya da kasa kaydı olduğunda burada tarih sırasıyla listelenir." />
        ) : aralikSatirlari.length === 0 && !aralik.bas ? (
          <div className="px-5 py-8 text-sm text-center text-[var(--muted)]">Bu dönemde hareket yok.</div>
        ) : (
          <div className="table-scroll print:max-h-none print:overflow-visible">
            <table className="w-full text-sm data-table">
              <thead>
                <tr>
                  <SiraTh sutun="tarih" sira={sira} onSirala={siraDegistir} className="w-[110px]">Tarih</SiraTh>
                  <SiraTh sutun="aciklama" sira={sira} onSirala={siraDegistir}>Açıklama</SiraTh>
                  <th className="w-[150px]">Durum</th>
                  <SiraTh sutun="borc" sira={sira} onSirala={siraDegistir} className="w-[140px] text-right">Borç</SiraTh>
                  <SiraTh sutun="alacak" sira={sira} onSirala={siraDegistir} className="w-[140px] text-right">Alacak</SiraTh>
                  {bakiyeGorunur && <th className="w-[170px] text-right">Bakiye</th>}
                </tr>
              </thead>
              <tbody>
                {devredenYeri === "ust" && <DevredenSatiri tarih={aralik.bas} bakiye={devreden} />}
                {gosterilenSatirlar.map((s) => (
                  <tr key={s.key} className="cursor-pointer print:cursor-auto" onClick={() => (s.siparis ? setSiparisDetayId(s.kayitId) : setDetayId(s.kayitId))}>
                    <td className="tabular">{formatDate(s.tarih)}</td>
                    <td>
                      <span className="inline-flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`w-2 h-2 rounded-full shrink-0 ${s.borc ? "bg-[var(--accent-red)]" : "bg-[var(--accent-blue)]"}`}
                        />
                        {s.aciklama}
                      </span>
                    </td>
                    <td>{s.siparis && s.key.endsWith("-s") ? <DurumEtiketi d={siparisDurumlari.get(s.kayitId)} /> : null}</td>
                    <td className="num">{s.borc ? formatTL(s.borc) : ""}</td>
                    <td className="num text-[var(--accent-blue)] font-medium">{s.alacak ? formatTL(s.alacak) : ""}</td>
                    {bakiyeGorunur && (
                      <td className="num">
                        <BakiyeHucre bakiye={s.bakiye} />
                      </td>
                    )}
                  </tr>
                ))}
                {devredenYeri === "alt" && <DevredenSatiri tarih={aralik.bas} bakiye={devreden} />}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {!bakiyeGorunur && (
        <p className="text-[11px] text-[var(--accent-orange)] -mt-3 print:mt-0">
          Bakiye sütunu yalnızca tarih sırasında gösterilir; görmek için Tarih başlığına tıklayın ya da sıralamayı kaldırın.
        </p>
      )}
      <p className="text-[11px] text-[var(--muted-soft)] -mt-3 print:mt-0">
        Borç: firmanın borçlandığı tutar (satış ya da firmaya yaptığımız ödeme). Alacak: firmanın ödediği ya da bizden alacaklandığı tutar.
        Bakiye &ldquo;B&rdquo; ise firma bize borçlu, &ldquo;A&rdquo; ise biz firmaya borçluyuz. Durum etiketi tahsilatlardan eskiden yeniye hesaplanır.
      </p>

      <div className="card px-3 py-3 flex flex-wrap items-center gap-2.5 print:hidden">
        <span className="text-[12.5px] text-[var(--muted)] px-2">Yeni fiş</span>
        {(firmaTuru(firma) === "tedarikci"
          ? (["alis", "odeme", "satis", "tahsilat"] as const)
          : (["satis", "tahsilat", "alis", "odeme"] as const)
        ).map((tur, i) => {
          const one = i < 2;
          const ayar = {
            satis: { etiket: "Satış / borç ekle", ikon: Plus, renk: "bg-[var(--accent-red)]", ac: () => setKalemFisi("gelen") },
            tahsilat: { etiket: "Tahsilat yap", ikon: ArrowDownLeft, renk: "bg-[var(--accent-blue)]", ac: () => setParaFisi("gelen") },
            alis: { etiket: "Alış ekle", ikon: Plus, renk: "bg-[var(--accent-blue)]", ac: () => setKalemFisi("giden") },
            odeme: { etiket: "Ödeme yap", ikon: ArrowUpRight, renk: "bg-[var(--accent-red)]", ac: () => setParaFisi("giden") },
          }[tur];
          const Ikon = ayar.ikon;
          return (
            <button
              key={tur}
              onClick={ayar.ac}
              className={`h-11 px-4 rounded-[11px] text-[14px] inline-flex items-center gap-2 transition-opacity ${
                one ? `${ayar.renk} text-white font-semibold shadow-sm hover:opacity-90` : "bg-white border border-[var(--border-strong)] text-[var(--foreground)] hover:bg-[#f6f7f8]"
              }`}
            >
              <Ikon className="w-4 h-4" strokeWidth={2.2} /> {ayar.etiket}
            </button>
          );
        })}
      </div>

      {kalemFisi && (
        <VeresiyeModal
          title={kalemFisi === "gelen" ? `Satış / borç ekle — ${firma.ad}` : `Alış ekle — ${firma.ad}`}
          varsayilanFirma={{ firmaId: firma.id, firma: firma.ad }}
          onClose={() => setKalemFisi(null)}
          onConfirm={async (f) => {
            await addKasaKaydi({
              tarih: f.tarih,
              firma: f.firma,
              firmaId: f.firmaId,
              personelId: f.personelId,
              aciklama: f.aciklama,
              toplamTutar: f.tutar,
              alinanTutar: 0,
              odemeSekli: "nakit",
              yon: kalemFisi,
              kaynak: "veresiye",
              vadeTarihi: f.vadeTarihi || undefined,
            });
            setKalemFisi(null);
          }}
        />
      )}

      {paraFisi && (
        <AmountModal
          title={paraFisi === "gelen" ? `Tahsilat — ${firma.ad}` : `Ödeme — ${firma.ad}`}
          kalan={Math.abs(toplamlar.bakiye)}
          hesaplar={hesaplar}
          kartOnerileri={kartOnerileri(kayitlar)}
          defaultSecim={{ odemeSekli: "nakit", bankaHesapId: "", kartAciklama: "" }}
          onayEtiketi="Kaydet"
          onizleme={(tutar) => paraOnizleme(tutar, paraFisi)}
          onClose={() => setParaFisi(null)}
          onConfirm={async (tutar, secim, tarih) => {
            try {
              const { mesaj } = await tahsilatYap(
                { firmaId: firma.id, firma: firma.ad, tarih, tutar, ...secim, yon: paraFisi },
                { kayitlar, siparisler }
              );
              bildir(mesaj);
              setParaFisi(null);
            } catch (err) {
              console.error(err);
              alert("Kaydedilemedi, lütfen tekrar deneyin.");
            }
          }}
        />
      )}
      </>
      )}

      {siparisDetay && (
        <SiparisDetayModal
          key={siparisDetay.id}
          siparis={siparisDetay}
          odemeSatirlari={siparisOdemeSatirlari(siparisDetay.id, kayitlar)}
          odemeler={odemeler}
          hesaplar={hesaplar}
          kartOnerileri={kartOnerileri(kayitlar)}
          onClose={() => setSiparisDetayId(null)}
        />
      )}

      {detay && (
        <KayitDetayModal
          key={detay.id}
          kayit={detay}
          hesaplar={hesaplar}
          kartOnerileri={kartOnerileri(kayitlar)}
          onClose={() => setDetayId(null)}
        />
      )}
    </div>
  );
}

function DurumEtiketi({ d }: { d?: { durum: string; kalan: number; oran: number } }) {
  if (!d) return null;
  if (d.durum === "odendi")
    return <span className="inline-flex px-2.5 py-1 rounded-full bg-[var(--accent-green-soft)] text-[var(--accent-green)] text-[12px] font-semibold">Ödendi</span>;
  if (d.durum === "kapatildi")
    return <span className="inline-flex px-2.5 py-1 rounded-full bg-[#f1f2f4] text-[var(--muted)] text-[12px] font-semibold">Kapatıldı</span>;
  if (d.durum === "kismi")
    return (
      <span className="inline-flex flex-col gap-1">
        <span className="self-start px-2.5 py-1 rounded-full bg-[var(--accent-orange-soft)] text-[#8a4b08] text-[12px] font-semibold tabular">
          {formatTL(d.kalan)} kalan
        </span>
        <span className="h-1 w-24 rounded-full bg-[#f1e3bf] overflow-hidden" aria-hidden="true">
          <span className="block h-full bg-[var(--accent-orange)]" style={{ width: `${Math.round(d.oran * 100)}%` }} />
        </span>
      </span>
    );
  return <span className="inline-flex px-2.5 py-1 rounded-full bg-[#f1f2f4] text-[#4b5563] text-[12px] font-semibold">Açık</span>;
}
