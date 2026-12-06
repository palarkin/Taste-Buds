import Link from "next/link";
import { requireUser } from "@/lib/session";
import { Avatar } from "@/components/avatar";
import { BottomTabs, Sidebar } from "@/components/nav";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <div className="min-h-dvh">
      <Sidebar user={{ name: user.name, color: user.color }} />

      {/* Phones: a slim translucent title bar; the tab bar does the navigating. */}
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/80 backdrop-blur-xl backdrop-saturate-150 md:hidden">
        <div className="flex h-12 items-center gap-2 px-4">
          <Link href="/log" className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" className="h-7 w-7" />
            <span className="text-[17px] font-semibold tracking-[-0.02em]">Taste Buds</span>
          </Link>
          <Link href="/settings" className="ml-auto flex h-11 w-11 items-center justify-center rounded-full" aria-label="Settings">
            <Avatar name={user.name} color={user.color} size="sm" />
          </Link>
        </div>
      </header>

      <main className="w-full px-4 pb-28 pt-6 md:pl-[calc(248px+2.5rem)] md:pr-10 md:pb-12 md:pt-9">
        <div className="mx-auto max-w-screen-xl">{children}</div>
      </main>
      <BottomTabs />
    </div>
  );
}
