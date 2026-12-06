"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { CardImage, Thumb } from "@/components/ui";

// One brand with several root beers: a single row (or card) with the count and a chevron.
// Tapping anywhere on it shows its root beers underneath. The variation rows are rendered on the
// server and passed in as children.

function Count({ n }: { n: number }) {
  return <span className="ml-1.5 whitespace-nowrap font-normal text-stone-500">({n})</span>;
}

function Chevron({ open }: { open: boolean }) {
  return <ChevronDown className={`h-5 w-5 shrink-0 text-stone-500 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />;
}

function Company({ name }: { name: string | null }) {
  return name ? <span className="block truncate text-xs font-normal text-stone-500">{name}</span> : null;
}

export function BrandGroupRows({
  brand,
  company,
  count,
  thumbUrl,
  columns,
  defaultOpen = false,
  children,
}: {
  brand: string;
  company: string | null;
  count: number;
  thumbUrl: string | null;
  columns: number;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <>
      <tr className="relative cursor-pointer border-b border-black/[0.06] transition-colors duration-100 hover:bg-[#f5f5f7] active:bg-[#ebebf0]" onClick={() => setOpen(!open)}>
        <td colSpan={columns} className="px-4 py-3 align-middle">
          <div className="flex items-center gap-2.5">
            <Thumb url={thumbUrl} alt="" className="h-9 w-9 rounded-lg" />
            <button
              type="button"
              className="min-w-0 flex-1 text-left font-medium text-ink"
              aria-expanded={open}
              onClick={(e) => {
                e.stopPropagation();
                setOpen(!open);
              }}
            >
              {brand}
              <Count n={count} />
              <Company name={company} />
              <span className="sr-only">{open ? ", hide its root beers" : ", show its root beers"}</span>
            </button>
            <Chevron open={open} />
          </div>
        </td>
      </tr>
      {open && children}
    </>
  );
}

export function BrandGroupCard({
  brand,
  company,
  count,
  thumbUrl,
  defaultOpen = false,
  children,
}: {
  brand: string;
  company: string | null;
  count: number;
  thumbUrl: string | null;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const header = (
    <button type="button" className="flex w-full items-center gap-3 p-3.5 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
      <Thumb url={thumbUrl} alt="" className="h-12 w-12 rounded-xl" />
      <span className="min-w-0 flex-1 font-semibold leading-snug text-ink">
        {brand}
        <Count n={count} />
        <Company name={company} />
      </span>
      <Chevron open={open} />
    </button>
  );
  if (!open) {
    return (
      <li className="card overflow-hidden transition hover:-translate-y-0.5 hover:border-sassafras/60 hover:shadow-md">
        <button type="button" className="flex h-full w-full flex-col text-left" aria-expanded={false} onClick={() => setOpen(true)}>
          <CardImage url={thumbUrl} alt={brand} />
          <span className="flex w-full flex-1 items-start gap-2 p-3.5">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold leading-snug text-ink">
                {brand}
                <Count n={count} />
              </span>
              <span className="mt-0.5 block truncate text-xs text-stone-500">{company ?? `${count} root beers`}</span>
            </span>
            <Chevron open={false} />
          </span>
        </button>
      </li>
    );
  }
  return (
    <li className="card col-span-full overflow-hidden">
      {header}
      <ul className="grid grid-cols-2 gap-3 border-t border-crema bg-cream/40 p-3 md:grid-cols-3 md:gap-4 2xl:grid-cols-4">{children}</ul>
    </li>
  );
}
