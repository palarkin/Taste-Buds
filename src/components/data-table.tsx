import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronDown, ChevronsUpDown, ChevronUp } from "lucide-react";

// List view shared by My Log and the Directory: a rounded container, a quiet header row with
// sortable column names, roomy rows and hairline dividers.
// The table scrolls sideways inside its own container on narrow screens, never the whole page.

export function DataTable({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-black/[0.08] bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-left text-[14px]" aria-label={label}>
          {children}
        </table>
      </div>
    </div>
  );
}

export function Thead({ children }: { children: ReactNode }) {
  return (
    <thead className="bg-[#fafafa] text-[13px] font-medium text-secondary">
      <tr className="border-b border-black/[0.08]">{children}</tr>
    </thead>
  );
}

/** Column header. With `href` it becomes a sort link; `active` shows the current sort direction. */
export function Th({
  children,
  href,
  active,
  dir = "desc",
  className = "",
  align = "left",
}: {
  children?: ReactNode;
  href?: string;
  active?: boolean;
  dir?: "asc" | "desc";
  className?: string;
  align?: "left" | "right" | "center";
}) {
  const alignCls = align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";
  const Arrow = !active ? ChevronsUpDown : dir === "asc" ? ChevronUp : ChevronDown;
  return (
    <th scope="col" className={`whitespace-nowrap px-4 py-3 font-medium ${alignCls} ${className}`} aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined}>
      {href ? (
        <Link href={href} scroll={false} className={`group inline-flex items-center gap-1 transition-colors hover:text-ink ${active ? "text-ink" : ""}`}>
          {children}
          <Arrow className={`h-3.5 w-3.5 ${active ? "text-ink" : "text-[#aeaeb2] group-hover:text-secondary"}`} />
        </Link>
      ) : (
        children
      )}
    </th>
  );
}

/** Row whose first link covers the whole row (the row is the click target). */
export function Tr({ children }: { children: ReactNode }) {
  return <tr className="relative border-b border-black/[0.06] transition-colors duration-100 last:border-0 hover:bg-[#f5f5f7] active:bg-[#ebebf0]">{children}</tr>;
}

export function Td({ children, className = "", align = "left" }: { children?: ReactNode; className?: string; align?: "left" | "right" | "center" }) {
  const alignCls = align === "right" ? "text-right" : align === "center" ? "text-center" : "";
  return <td className={`px-4 py-3.5 align-middle ${alignCls} ${className}`}>{children}</td>;
}

/** Link that stretches over the whole row. */
export function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-medium text-ink after:absolute after:inset-0 after:content-['']">
      {children}
    </Link>
  );
}
