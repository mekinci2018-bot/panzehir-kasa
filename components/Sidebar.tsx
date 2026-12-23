"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Gauge,
  Wallet,
  ArrowDownToLine,
  ArrowUpFromLine,
  Archive,
  Landmark,
  Users,
  Menu,
  X,
  Lock,
  Trash2,
  Building2,
  ClipboardList,
  Settings,
  Repeat2,
} from "lucide-react";
import { logout } from "@/lib/firebase";
import Logo from "./Logo";
import InstallButton from "./InstallButton";
import YedekDurumSatiri from "./YedekDurumSatiri";

// İki bölüm: günlük takip ve yönetim (Oklif tarzı).
const NAV_BOLUMLERI = [
  {
    baslik: "Takip",
    ogeler: [
      { href: "/kasa", label: "Kasa", icon: Wallet },
      { href: "/siparisler", label: "Siparişler", icon: ClipboardList },
      { href: "/firmalar", label: "Cariler", icon: Building2 },
      { href: "/alacaklar", label: "Alacaklar", icon: ArrowDownToLine },
      { href: "/verecekler", label: "Borçlar", icon: ArrowUpFromLine },
      { href: "/arsiv", label: "Arşiv", icon: Archive },
    ],
  },
  {
    baslik: "Yönetim",
    ogeler: [
      { href: "/banka-bilgileri", label: "Kasa ve Banka", icon: Landmark },
      { href: "/genel-durum", label: "Sipariş Durumu", icon: Gauge },
      { href: "/calisanlar", label: "Personel", icon: Users },
      { href: "/gecis", label: "Yeni sisteme geçiş", icon: Repeat2 },
      { href: "/cop-kutusu", label: "Çöp Kutusu", icon: Trash2 },
      { href: "/ayarlar", label: "Ayarlar", icon: Settings },
    ],
  },
];

function NavLinks({ pathname, onNavigate }: { pathname: string | null; onNavigate?: () => void }) {
  return (
    <nav className="flex-1 min-h-0 overflow-y-auto px-4 py-2 flex flex-col gap-1">
      {NAV_BOLUMLERI.map((bolum, i) => (
        <div key={bolum.baslik} className={`flex flex-col gap-1 ${i > 0 ? "mt-4" : ""}`}>
          <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--sidebar-text)]/60">
            {bolum.baslik}
          </div>
          {bolum.ogeler.map((item) => {
            const active = pathname === item.href || pathname?.startsWith(item.href + "/");
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 h-10 px-3 rounded-[10px] text-[14px] transition-colors ${
                  active
                    ? "bg-[var(--primary)] text-white font-semibold shadow-sm"
                    : "text-[var(--sidebar-text)] hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.8} />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function LockButton() {
  return (
    <div className="px-4 pt-2 pb-4 border-t border-white/[0.08] mt-2">
      <button
        onClick={() => logout()}
        className="w-full flex items-center gap-3 h-10 px-3 rounded-[10px] text-[13.5px] text-[var(--sidebar-text)]/80 hover:bg-white/[0.04] hover:text-white transition-colors"
      >
        <Lock className="w-[16px] h-[16px] shrink-0" strokeWidth={1.75} />
        Kilitle
      </button>
    </div>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="md:hidden print:hidden sticky top-0 z-40 h-14 bg-[var(--sidebar-bg)] flex items-center justify-between px-4">
        <Logo compact />
        <button
          className="w-9 h-9 flex items-center justify-center rounded-lg text-white/80 hover:bg-white/10"
          onClick={() => setOpen(true)}
          aria-label="Menüyü aç"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {open && (
        <div className="md:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="drawer-in absolute inset-y-0 left-0 w-72 bg-[var(--sidebar-bg)] flex flex-col">
            <div className="px-4 py-4 flex items-center justify-between">
              <Logo compact onClick={() => setOpen(false)} />
              <button
                className="w-9 h-9 flex items-center justify-center rounded-lg text-white/80 hover:bg-white/10"
                onClick={() => setOpen(false)}
                aria-label="Menüyü kapat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="h-px bg-white/[0.06] mx-4" />
            <NavLinks pathname={pathname} onNavigate={() => setOpen(false)} />
            <YedekDurumSatiri onNavigate={() => setOpen(false)} />
            <InstallButton />
            <LockButton />
          </aside>
        </div>
      )}

      <aside className="hidden md:flex print:hidden w-[232px] shrink-0 h-screen sticky top-0 bg-[var(--sidebar-bg)] flex-col">
        <div className="px-7 pt-7 pb-5">
          <Logo />
          <div className="text-[10.5px] text-[var(--sidebar-text)]/70 mt-3 uppercase tracking-[0.18em]">
            Kasa ve Cari
          </div>
        </div>
        <NavLinks pathname={pathname} />
        <YedekDurumSatiri />
        <InstallButton />
        <LockButton />
      </aside>
    </>
  );
}
