"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { applyCleanup, dismissCleanup } from "@/actions/brand-cleanup";
import type { CleanupGroup, Split } from "@/lib/brand-cleanup";
import { brandKey, catalogKey, displayName, splitVariety, STYLES, TYPES } from "@/lib/variety.mjs";

type Props = {
  groups: CleanupGroup[];
  brands: { key: string; name: string; company: string | null }[];
  keys: Record<string, { id: string; label: string }>;
};

const PAGE = 15;

export function BrandCleanup({ groups, brands, keys }: Props) {
  const [shown, setShown] = useState(PAGE);
  const [done, setDone] = useState<Set<string>>(new Set());
  const left = groups.filter((g) => !done.has(g.key));
  if (!left.length) return <EmptyState title="Nothing to clean up">Every brand looks like it&apos;s set up with its root beers under it.</EmptyState>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-500">{left.length === 1 ? "1 group" : `${left.length} groups`} to check. Store brands first.</p>
      {left.slice(0, shown).map((g) => (
        <Group key={g.key} group={g} brands={brands} keys={keys} onDone={() => setDone(new Set([...done, g.key]))} />
      ))}
      {left.length > shown && (
        <button className="btn-secondary" onClick={() => setShown(shown + PAGE)}>
          Show more
        </button>
      )}
    </div>
  );
}

type Row = Split & { id: string; include: boolean };

function Group({ group, brands, keys, onDone }: { group: CleanupGroup; brands: Props["brands"]; keys: Props["keys"]; onDone: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>(group.entries.map((e) => ({ id: e.id, include: true, ...e.suggested })));
  const byKey = useMemo(() => new Map(brands.map((b) => [b.key, b])), [brands]);
  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  // What each row will turn into, and whether it joins an existing brand or entry.
  const notes = rows.map((r, i) => {
    const existing = byKey.get(brandKey(r.brand));
    const brand = existing?.name ?? r.brand;
    const v = splitVariety({ brand, name: r.name, type: r.type, style: r.style });
    const key = catalogKey({ brand, ...v });
    const twin = keys[key];
    const sameInGroup = rows.findIndex((o, j) => o.include && j < i && catalogKey({ brand: byKey.get(brandKey(o.brand))?.name ?? o.brand, ...splitVariety({ brand: o.brand, name: o.name, type: o.type, style: o.style }) }) === key);
    const own = group.entries[i];
    return {
      result: displayName({ brand, ...v }),
      joins: existing && brandKey(own.brand) !== existing.key ? existing.name : null,
      merges: sameInGroup >= 0 ? displayName({ brand, ...v }) : twin && twin.id !== own.id ? twin.label : null,
    };
  });

  function apply() {
    setError(null);
    start(async () => {
      const res = await applyCleanup(rows.filter((r) => r.include).map((r) => ({ id: r.id, company: r.company, brand: r.brand, name: r.name, type: r.type, style: r.style })));
      if ("error" in res && res.error) setError(res.error);
      else {
        onDone();
        router.refresh();
      }
    });
  }

  function dismiss() {
    start(async () => {
      await dismissCleanup(group.key);
      onDone();
    });
  }

  return (
    <section className="card p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="flex-1 font-display text-lg font-semibold text-brew-dark">
          {group.label} <span className="font-normal text-stone-500">({group.entries.length})</span>
        </h2>
        <button className="btn-primary" disabled={pending || !rows.some((r) => r.include)} onClick={apply}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Apply {rows.filter((r) => r.include).length}
        </button>
        <button className="btn-ghost" disabled={pending} onClick={dismiss}>
          Looks fine
        </button>
      </div>
      {error && <p className="mb-2 text-sm text-red-700">{error}</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[64rem] text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="w-8 px-1 py-1"></th>
              <th className="px-1 py-1">Now</th>
              <th className="px-1 py-1">Brewing company</th>
              <th className="px-1 py-1">Brand</th>
              <th className="px-1 py-1">Root beer</th>
              <th className="px-1 py-1">Type</th>
              <th className="px-1 py-1">Style</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const e = group.entries[i];
              const n = notes[i];
              const id = `${group.key}-${i}`;
              return (
                <tr key={r.id} className={`border-t border-crema/60 align-top ${r.include ? "" : "opacity-50"}`}>
                  <td className="px-1 py-2">
                    <input type="checkbox" aria-label={`Include ${e.brand} ${e.name}`} checked={r.include} onChange={(ev) => set(i, { include: ev.target.checked })} />
                  </td>
                  <td className="px-1 py-2">
                    <p className="font-medium">{[e.brand, e.name].filter(Boolean).join(" ")}</p>
                    <p className="text-xs text-stone-500">
                      {e.ratings ? `${e.ratings} rating${e.ratings === 1 ? "" : "s"} · ` : ""}→ {n.result}
                    </p>
                    {n.joins && <p className="text-xs text-sky-700">Joins existing brand {n.joins}</p>}
                    {n.merges && <p className="text-xs text-amber-700">Merges into {n.merges}</p>}
                  </td>
                  <td className="px-1 py-2">
                    <input aria-label="Brewing company" className="input py-1.5" value={r.company} onChange={(ev) => set(i, { company: ev.target.value })} id={`${id}-c`} />
                  </td>
                  <td className="px-1 py-2">
                    <input aria-label="Brand" className="input py-1.5" value={r.brand} onChange={(ev) => set(i, { brand: ev.target.value })} />
                  </td>
                  <td className="px-1 py-2">
                    <input aria-label="Root beer" className="input py-1.5" value={r.name} placeholder="Original" onChange={(ev) => set(i, { name: ev.target.value })} />
                  </td>
                  <td className="px-1 py-2">
                    <select aria-label="Type" className="input min-w-36 py-1.5" value={r.type} onChange={(ev) => set(i, { type: ev.target.value })}>
                      {TYPES.map((t) => <option key={t}>{t}</option>)}
                    </select>
                  </td>
                  <td className="px-1 py-2">
                    <select aria-label="Style" className="input min-w-32 py-1.5" value={r.style} onChange={(ev) => set(i, { style: ev.target.value })}>
                      {STYLES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
