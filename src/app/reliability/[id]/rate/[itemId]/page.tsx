"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import LandmarkCanvas from "@/components/LandmarkCanvas";
import { PageHero } from "@/components/ui";
import { useBreadcrumb } from "@/components/AppShell";
import { api, imageUrl } from "@/lib/client/api";
import { LANDMARK_BY_ID, MAPPING_VERSION } from "@/lib/landmarks/catalog";
import { VIEW_LABELS } from "@/lib/modules/registry";
import type { Landmark, Point, ViewId } from "@/lib/types";

interface Item { id: string; code: string; image_id: string; width: number; height: number; view: ViewId; study_name: string; required: string[]; mine: { round: number; created_at: string }[] }

export default function RatePage() { return <Suspense fallback={<p className="text-muted">Loading…</p>}><Rate /></Suspense>; }

function Rate() {
  const { id, itemId } = useParams<{ id: string; itemId: string }>();
  const round = useSearchParams().get("round") === "2" ? 2 : 1;
  const [it, setIt] = useState<Item | null>(null);
  const [lms, setLms] = useState<Landmark[]>([]);
  const [placing, setPlacing] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    api<Item>(`/api/reliability/${id}/items/${itemId}`).then((d) => { setIt(d); setPlacing(d.required[0] ?? null); }).catch((e) => setMsg(e.message));
  }, [id, itemId]);
  useBreadcrumb(it ? [{ label: "Reliability", href: "/reliability" }, { label: it.study_name, href: `/reliability/${id}` }, { label: `${it.code} · round ${round}` }] : null);
  if (!it) return <p className={msg ? "text-red-700" : "text-muted"}>{msg || "Loading…"}</p>;

  const left = it.required.filter((r) => !lms.find((l) => l.id === r));
  const already = it.mine.some((m) => m.round === round);

  function place(p: Point) {
    if (!placing) return;
    const def = LANDMARK_BY_ID[placing];
    setLms((prev) => [...prev.filter((l) => l.id !== def.id), {
      id: def.id, name: def.name, abbreviation: def.abbreviation, side: def.side, view: it!.view, x: p.x, y: p.y, confidence: 1, visibility: "visible",
      source: "clinician", modelVersion: "manual", mappingVersion: MAPPING_VERSION,
    }]);
    const nextLeft = left.filter((x) => x !== def.id);
    setPlacing(nextLeft[0] ?? null);
  }
  function move(lid: string, p: Point) { setLms((prev) => prev.map((l) => (l.id === lid ? { ...l, x: p.x, y: p.y } : l))); }
  async function save() {
    setMsg("");
    try { await api(`/api/reliability/${id}/items/${itemId}/ratings`, { method: "POST", json: { round, landmarks: lms } }); setDone(true); }
    catch (e) { setMsg((e as Error).message); }
  }
  const cur = placing ? LANDMARK_BY_ID[placing] : null;

  return (
    <div className="space-y-4">
      <PageHero title={<>Blinded rating · {it.code}</>} subtitle={<>{VIEW_LABELS[it.view]} · round {round} {round === 2 ? "(repeat)" : ""}. Place each point yourself. Automatic points, other raters&apos; points and your earlier rating are hidden.</>} />
      {done || already ? (
        <div className="card space-y-2">
          <p className="font-semibold">{done ? "Saved. Thank you." : `You have already rated ${it.code} in round ${round}.`}</p>
          <Link className="btn-primary inline-flex" href={`/reliability/${id}`}>Back to the study</Link>
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,1fr)]">
          <LandmarkCanvas src={imageUrl(it.image_id)} width={it.width} height={it.height} landmarks={lms} editable placing={placing}
            onPlace={place} onMove={move} selected={selected} onSelect={setSelected} className="lg:mx-auto lg:max-h-[calc(100dvh-190px)]" />
          <div className="card space-y-3 text-sm">
            <h2 className="h2">Points ({it.required.length - left.length} of {it.required.length})</h2>
            {cur ? <p className="rounded-2xl bg-[#f6f3fc] p-3"><b>Now place: {cur.name}</b><br /><span className="text-xs text-muted">{cur.definition}</span></p>
              : <p className="text-emerald-800">All points placed. Drag any point to adjust, then save.</p>}
            <div className="flex flex-wrap gap-1">{it.required.map((rid) => {
              const d = LANDMARK_BY_ID[rid]; const set = lms.some((l) => l.id === rid);
              return <button key={rid} type="button" title={d.name} onClick={() => setPlacing(rid)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${placing === rid ? "border-brand bg-brand text-white" : set ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-line bg-white text-brand-deep"}`}>{d.abbreviation}{d.side !== "midline" ? ` ${d.side}` : ""}</button>;
            })}</div>
            <button className="btn-primary w-full" disabled={left.length > 0} onClick={save}>Save rating</button>
            {msg && <p className="text-xs text-red-700">{msg}</p>}
            <p className="text-xs text-muted">Measurements are worked out on the server from your points, with the photo&apos;s own calibration, so every rater is compared on the same scale.</p>
          </div>
        </div>
      )}
    </div>
  );
}
