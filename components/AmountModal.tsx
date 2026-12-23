"use client";

import { useState } from "react";
import { formatTL, todayISO } from "@/lib/format";
import type { BankaHesabi } from "@/lib/types";
import OdemeSekliSelect, { type OdemeSecimi } from "./OdemeSekliSelect";
import TarihAlani from "./TarihAlani";

// Takes a payment, and with defaultTutar/defaultTarih also edits one that was already taken.
export default function AmountModal({
  title,
  kalan,
  hesaplar,
  kartOnerileri,
  defaultSecim,
  defaultTutar,
  defaultTarih,
  kalanGoster = true,
  onayEtiketi = "Onayla",
  onizleme,
  onClose,
  onConfirm,
}: {
  title: string;
  kalan: number;
  hesaplar: BankaHesabi[];
  kartOnerileri?: string[];
  defaultSecim: OdemeSecimi;
  defaultTutar?: number; // starting amount; the remainder when absent
  defaultTarih?: string; // starting date; today when absent
  kalanGoster?: boolean;
  onayEtiketi?: string;
  // Kaydetmeden önce girilen tutarın ne yapacağını gösteren kutu (ör. hangi siparişleri kapatacağı).
  onizleme?: (tutar: number) => React.ReactNode;
  onClose: () => void;
  onConfirm: (amount: number, secim: OdemeSecimi, tarih: string) => void;
}) {
  const [value, setValue] = useState(String(defaultTutar ?? kalan));
  const [secim, setSecim] = useState<OdemeSecimi>(defaultSecim);
  const [tarih, setTarih] = useState(defaultTarih || todayISO());

  function confirm() {
    const amount = Number(value);
    if (amount > 0 && tarih) onConfirm(amount, secim, tarih);
  }

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-md p-6">
        <h3 className="font-semibold text-base mb-1">{title}</h3>
        {kalanGoster && (
          <p className="text-sm text-[var(--muted)] mb-5">
            Kalan tutar: <span className="num text-[var(--foreground)]">{formatTL(kalan)}</span>
          </p>
        )}

        <label className="field-label">Tutar</label>
        <input
          type="number"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && confirm()}
          className="input-field num text-lg"
        />

        <div className="mt-4">
          <TarihAlani value={tarih} onChange={setTarih} />
        </div>

        <label className="field-label mt-4">Ödeme şekli</label>
        <OdemeSekliSelect value={secim} hesaplar={hesaplar} kartOnerileri={kartOnerileri} onChange={setSecim} size="md" />

        {onizleme && Number(value) > 0 && <div className="mt-4">{onizleme(Number(value))}</div>}

        <div className="flex gap-2 mt-6 justify-end">
          <button className="btn-secondary" onClick={onClose}>
            Vazgeç
          </button>
          <button className="btn-primary" onClick={confirm}>
            {onayEtiketi}
          </button>
        </div>
      </div>
    </div>
  );
}
