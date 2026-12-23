import type { OdemeSekli } from "./types";

export const ODEME_SEKLI_LABEL: Record<OdemeSekli, string> = {
  nakit: "Nakit",
  kart: "Kredi Kartı",
  havale: "Banka Havalesi",
};

export function formatTL(amount: number): string {
  return (
    "₺" +
    new Intl.NumberFormat("tr-TR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)
  );
}

// Reads an amount typed plainly ("17900", "17900.5") or in Turkish format ("₺17.900,00", "17.900").
export function tutarOku(metin: string): number {
  let v = metin.replace(/[₺\s]/g, "");
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, "");
  return Number(v) || 0;
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}.${m}.${y}`;
}

export function todayISO(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Local calendar day of a timestamp, as YYYY-MM-DD.
export function isoDayOf(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Muhasebe dili: pozitif bakiye = cari bize borçlu (B, Borçlu); negatif = bizden alacaklı (A, Alacaklı).
export function bakiyeEtiketi(bakiye: number): string {
  if (Math.abs(bakiye) < 0.005) return formatTL(0);
  return `${formatTL(Math.abs(bakiye))} ${bakiye > 0 ? "B" : "A"}`;
}

export function monthKeyOf(iso: string): string {
  return iso.slice(0, 7); // YYYY-MM
}

const AYLAR = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];

export function monthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return `${AYLAR[m - 1]} ${y}`;
}

// Dative suffix by how the year's last digit is read (altı → altıya, beş → beşe), so a warning
// reads naturally: "Ekim 2026'ya işlenecek".
const YIL_EKI: Record<string, string> = { "0": "a", "1": "e", "2": "ye", "3": "e", "4": "e", "5": "e", "6": "ya", "7": "ye", "8": "e", "9": "a" };

export function ayaDogru(monthKey: string): string {
  const etiket = monthLabel(monthKey);
  return `${etiket}'${YIL_EKI[etiket.slice(-1)] ?? "a"}`;
}

export function currentMonthKey(): string {
  return todayISO().slice(0, 7);
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return "İyi geceler";
  if (hour < 12) return "Günaydın";
  if (hour < 18) return "İyi günler";
  return "İyi akşamlar";
}

export function longDateTR(): string {
  return new Date().toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    weekday: "long",
  });
}

export type VadeDurumu = "gecti" | "yaklasiyor" | "normal";

// Overdue once the due date has passed; "yaklasiyor" when due today or within 7 days.
export function vadeDurumu(vadeTarihi: string): VadeDurumu {
  const gecen = daysSince(vadeTarihi);
  if (gecen > 0) return "gecti";
  if (gecen >= -7) return "yaklasiyor";
  return "normal";
}

export function daysSince(iso: string): number {
  const then = new Date(iso + "T00:00:00");
  const now = new Date();
  return Math.floor((now.getTime() - then.getTime()) / (1000 * 60 * 60 * 24));
}
