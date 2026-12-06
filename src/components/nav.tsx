"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import { BookOpen, ChevronRight, LayoutGrid, MapPin, Plus, Settings, Trophy, Upload } from "lucide-react";
import { Avatar } from "@/components/avatar";

type Item = { href: string; label: string; icon: ComponentType<{ className?: string }> };

const MAIN: Item[] = [
  { href: "/log", label: "My Log", icon: BookOpen },
  { href: "/directory", label: "Directory", icon: LayoutGrid },
  { href: "/map", label: "Map", icon: MapPin },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
];

const MORE: Item[] = [
  { href: "/import", label: "Import", icon: Upload },
  { href: "/settings", label: "Settings", icon: Settings },
];

function useActive() {
  const path = usePathname();
  return (href: string) => (href === "/log" ? path === "/log" || /^\/log\/(?!new)/.test(path) : path.startsWith(href));
}

function SideLink({ item, active }: { item: Item; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium transition-colors duration-100 ${
        active ? "bg-brew/10 text-brew" : "text-ink hover:bg-black/[0.04] active:bg-black/[0.07]"
      }`}
    >
      <item.icon className={`h-[18px] w-[18px] shrink-0 ${active ? "text-brew" : "text-secondary group-hover:text-ink"}`} />
      {item.label}
    </Link>
  );
}

/** Desktop sidebar: a translucent material layer the page scrolls beside. */
export function Sidebar({ user }: { user: { name: string; color: string } }) {
  const isActive = useActive();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-black/[0.06] bg-sidebar/85 backdrop-blur-xl backdrop-saturate-150 md:flex">
      <Link href="/log" className="flex items-center gap-2.5 px-5 pb-4 pt-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" className="h-8 w-8" />
        <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Taste Buds</span>
      </Link>

      <div className="px-3">
        <Link href="/log/new" className="btn-primary w-full">
          <Plus className="h-4 w-4" /> Log a root beer
        </Link>
      </div>

      <nav aria-label="Main" className="mt-4 flex flex-1 flex-col gap-0.5 overflow-y-auto px-3">
        {MAIN.map((i) => (
          <SideLink key={i.href} item={i} active={isActive(i.href)} />
        ))}
        <div className="mx-3 my-3 h-px bg-black/[0.06]" role="separator" />
        {MORE.map((i) => (
          <SideLink key={i.href} item={i} active={isActive(i.href)} />
        ))}
      </nav>

      <Link href="/settings" className="m-3 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-black/[0.04] active:bg-black/[0.07]">
        <Avatar name={user.name} color={user.color} />
        <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-ink">{user.name}</span>
        <ChevronRight className="h-4 w-4 text-secondary" />
      </Link>
    </aside>
  );
}

function Tab({ t, active }: { t: Item; active: boolean }) {
  return (
    <Link
      href={t.href}
      aria-current={active ? "page" : undefined}
      className={`flex flex-1 flex-col items-center gap-0.5 pb-1 pt-2 text-[10px] font-medium ${active ? "text-brew" : "text-secondary"}`}
    >
      <t.icon className="h-6 w-6" />
      {t.label}
    </Link>
  );
}

/** Phone tab bar, translucent like iOS. */
export function BottomTabs() {
  const isActive = useActive();
  const [a, b, c, d] = MAIN;
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.08] bg-white/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 md:hidden">
      <div className="mx-auto flex max-w-md items-end">
        <Tab t={a} active={isActive(a.href)} />
        <Tab t={b} active={isActive(b.href)} />
        <Link href="/log/new" className="flex flex-1 flex-col items-center pb-1 pt-1.5" aria-label="Log a root beer">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brew text-white shadow-[0_2px_8px_rgba(0,122,255,0.35)] transition active:scale-95">
            <Plus className="h-6 w-6" />
          </span>
        </Link>
        <Tab t={c} active={isActive(c.href)} />
        <Tab t={d} active={isActive(d.href)} />
      </div>
    </nav>
  );
}
