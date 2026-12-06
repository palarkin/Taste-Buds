import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/session";
import { loadCleanup } from "@/actions/brand-cleanup";
import { EmptyState, PageHeader } from "@/components/ui";
import { BrandCleanup } from "./client";

export const metadata = { title: "Clean up brands" };

export default async function BrandCleanupPage() {
  const user = await requireUser();
  const back = (
    <Link href="/settings" className="btn-ghost py-2">
      <ChevronLeft className="h-4 w-4" /> Settings
    </Link>
  );
  const header = (
    <PageHeader
      title="Clean up brands"
      subtitle="Root beers whose whole name ended up in Brand, like “Aldi Summit Sudz”. Check the suggested split into brewing company, brand and root beer, fix anything that's off, and apply. Ratings, photos and links move with each entry."
      action={back}
    />
  );
  if (!user.isAdmin) {
    return (
      <div className="mx-auto max-w-5xl space-y-5">
        {header}
        <EmptyState title="Admins only">Ask an admin if a brand looks split up.</EmptyState>
      </div>
    );
  }
  const data = await loadCleanup();
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {header}
      <BrandCleanup {...data} />
    </div>
  );
}
