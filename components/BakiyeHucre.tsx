import { formatTL } from "@/lib/format";

// Muhasebe dili: pozitif bakiye = cari bize borçlu (B); negatif = bizden alacaklı (A).
export default function BakiyeHucre({ bakiye }: { bakiye: number }) {
  if (Math.abs(bakiye) < 0.005) return <span className="text-[var(--muted)]">{formatTL(0)}</span>;
  const borclu = bakiye > 0;
  return (
    <span
      className={`font-semibold ${borclu ? "text-[var(--accent-red)]" : "text-[var(--accent-blue)]"}`}
      title={borclu ? "Borçlu: bize borçlu" : "Alacaklı: bizden alacaklı"}
    >
      {formatTL(Math.abs(bakiye))}
      <span className="text-[11px] font-bold ml-1">{borclu ? "B" : "A"}</span>
    </span>
  );
}
