"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import React from "react";
import {
  getTeamChampionshipData, saveTeam, saveTeamPlayers, uploadTeamLogo,
  registerTeamChampionshipPgn, type ChampionshipData, type TeamRow,
} from "@/lib/team-championship";

const rounds = [{id:1,label:"Jornada 1",clock:"3 + 0"},{id:2,label:"Jornada 2",clock:"5 + 0"},{id:3,label:"Jornada 3",clock:"10 + 0"}];
const inputClass = "h-10 w-full rounded-lg border border-line bg-bg3 px-3 text-sm text-tx1 outline-none focus:border-red-500/60";
const buttonClass = "rounded-lg border border-red-500/35 bg-red-950/30 px-3 py-2 text-xs font-bold text-red-200 transition hover:border-red-400/70 hover:bg-red-950/50 disabled:cursor-not-allowed disabled:opacity-40";

export function GranTournamentAdminView() {
  const [data,setData] = useState<ChampionshipData|null>(null);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState<string|null>(null);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [round,setRound] = useState(1);
  const [category,setCategory] = useState(1);
  const [names,setNames] = useState<Record<string,string[]>>({});
  const [lichessUsers,setLichessUsers] = useState<Record<string,string[]>>({});
  const [teamNames,setTeamNames] = useState<Record<string,string>>({});
  const [playerAId,setPlayerAId] = useState("");
  const [playerBId,setPlayerBId] = useState("");
  const [pgn,setPgn] = useState("");

  async function reload() {
    setLoading(true); setError("");
    try {
      const next = await getTeamChampionshipData();
      setData(next);
      setTeamNames(Object.fromEntries(next.teams.map(t=>[t.id,t.name])));
      setNames(Object.fromEntries(next.teams.map(t=>[t.id,Array.from({length:5},(_,i)=>next.players.find(p=>p.teamId===t.id&&p.sortOrder===i+1)?.name??"")])));
      setLichessUsers(Object.fromEntries(next.teams.map(t=>[t.id,Array.from({length:5},(_,i)=>next.players.find(p=>p.teamId===t.id&&p.sortOrder===i+1)?.lichessUsername??"")])));
    } catch(e) { setError(e instanceof Error?e.message:"No se pudieron cargar los datos."); }
    finally { setLoading(false); }
  }
  useEffect(()=>{ void reload(); },[]);

  const team=(cat:number,side:"A"|"B")=>data?.teams.find(t=>t.category===cat&&t.side===side);
  const roster=(teamId:string)=>data?.players.filter(p=>p.teamId===teamId).sort((a,b)=>a.sortOrder-b.sortOrder)??[];
  const teamA=team(category,"A");
  const teamB=team(category,"B");
  const playersA=teamA?roster(teamA.id):[];
  const playersB=teamB?roster(teamB.id):[];
  const registered=data?.games.filter(g=>g.roundNo===round&&g.category===category)??[];
  const selectedA=playersA.find(p=>p.id===playerAId);
  const selectedB=playersB.find(p=>p.id===playerBId);

  async function run(key:string,fn:()=>Promise<void>) {
    setBusy(key); setError(""); setNotice("");
    try { await fn(); setNotice("Guardado correctamente."); await reload(); }
    catch(e) { setError(e instanceof Error?e.message:"No se pudo completar la operación."); }
    finally { setBusy(null); }
  }

  async function onLogo(teamRow:TeamRow,file?:File) {
    if(!file)return;
    await run("logo-"+teamRow.id,async()=>{await uploadTeamLogo(teamRow.id,file);});
  }
  async function onSaveTeam(t:TeamRow) {
    await run("team-"+t.id,async()=>{
      await saveTeam(t.id,teamNames[t.id]??t.name);
      await saveTeamPlayers(t.id,names[t.id]??[],lichessUsers[t.id]??[]);
    });
  }
  async function onRegister() {
    if(!selectedA||!selectedB) {setError("Selecciona el cruce de jugadores en la matriz.");return;}
    if(!pgn.trim()) {setError("Selecciona o pega el PGN de esta partida.");return;}
    await run("match",async()=>{
      await registerTeamChampionshipPgn({roundNo:round,category,playerA:selectedA,playerB:selectedB,rawPgn:pgn});
      setPgn(""); setPlayerAId(""); setPlayerBId("");
    });
  }

  if(loading&&!data)return <main className="mx-auto max-w-[1180px] px-4 py-10"><p className="text-sm text-tx3">Cargando campeonato…</p></main>;
  if(!data)return <main className="mx-auto max-w-[1180px] px-4 py-10"><p className="rounded-xl border border-red-500/30 bg-red-950/20 p-4 text-sm text-red-300">{error||"No se pudo conectar con el campeonato."}</p><button className={buttonClass+" mt-3"} onClick={()=>void reload()}>Reintentar</button></main>;

  return (
    <main className="mx-auto w-full max-w-[1180px] px-4 py-7 lg:px-6">
      <header className="mb-6 rounded-3xl border border-red-500/25 bg-[radial-gradient(ellipse_at_top_right,rgba(220,38,38,.2),transparent_55%),linear-gradient(135deg,#271417,#171416_65%,#241316)] p-5 sm:p-7">
        <Link href="/gran-torneo" className="text-[11px] font-bold text-red-300 hover:underline">← Página pública</Link>
        <p className="mt-4 text-[10px] font-bold uppercase tracking-[.2em] text-red-300">Administración · Módulo independiente</p>
        <h1 className="mt-1 text-2xl font-black text-white sm:text-3xl">Campeonato por Equipos</h1>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:max-w-[540px]">
          <div className="rounded-xl border border-white/10 bg-black/20 p-3"><b className="block text-xl text-white">8</b><span className="text-[10px] text-red-100/70">Equipos</span></div>
          <div className="rounded-xl border border-white/10 bg-black/20 p-3"><b className="block text-xl text-white">{data.games.length}/300</b><span className="text-[10px] text-red-100/70">Partidas</span></div>
          <div className="rounded-xl border border-white/10 bg-black/20 p-3"><b className="block text-xl text-white">{data.players.length}/40</b><span className="text-[10px] text-red-100/70">Titulares</span></div>
        </div>
      </header>

      {error?<div role="alert" className="mb-4 rounded-xl border border-red-500/35 bg-red-950/25 px-4 py-3 text-sm text-red-200">{error}</div>:null}
      {notice?<div role="status" className="mb-4 rounded-xl border border-emerald-500/25 bg-emerald-950/20 px-4 py-3 text-sm text-emerald-200">{notice}</div>:null}

      <nav className="mb-7 flex flex-wrap gap-2">
        <a href="#equipos" className={buttonClass}>1 · Equipos</a>
        <a href="#partidas" className={buttonClass}>2 · Registrar partidas</a>
        <a href="#tabla" className={buttonClass}>3 · Tabla</a>
      </nav>

      <section id="equipos" className="mb-9 scroll-mt-5">
        <div className="mb-3"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-red-400">Configuración</p><h2 className="text-xl font-extrabold text-tx1">Equipos y titulares</h2></div>
        <div className="grid gap-3 xl:grid-cols-2">
          {data.teams.map(t=>{
            const rosterNames=names[t.id]??["","","","",""];
            const rosterUsers=lichessUsers[t.id]??["","","","",""];
            return <article key={t.id} className="rounded-2xl border border-line bg-bg2 p-4">
              <div className="flex items-start gap-3">
                <label className="group relative flex h-[76px] w-[76px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-red-500/40 bg-red-950/20 text-[10px] font-bold text-red-300">
                  {t.logoUrl?<img src={t.logoUrl} alt={`Escudo ${t.name}`} className="h-full w-full object-cover"/>:<span>SUBIR<br/>ESCUDO</span>}
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="absolute inset-0 cursor-pointer opacity-0" onChange={e=>void onLogo(t,e.target.files?.[0])}/>
                </label>
                <div className="min-w-0 flex-1">
                  <p className="text-[9px] font-bold uppercase tracking-[.16em] text-red-400">Categoría {t.category} · Equipo {t.side}</p>
                  <input className={inputClass+" mt-1"} value={teamNames[t.id]??t.name} onChange={e=>setTeamNames(v=>({...v,[t.id]:e.target.value}))} aria-label={`Nombre del equipo ${t.category}${t.side}`}/>
                  <p className="mt-1 text-[10px] text-tx3">PNG, JPG o WebP · máximo 2 MB</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {rosterNames.map((name,i)=><div key={i} className="grid grid-cols-[20px_minmax(0,1fr)] items-start gap-2"><span className="pt-3 text-[10px] font-bold text-red-400">{i+1}.</span><div className="grid gap-1.5 sm:grid-cols-2"><input className={inputClass} value={name} placeholder={`Nombre del titular ${i+1}`} aria-label={`Nombre del titular ${i+1}`} onChange={e=>setNames(v=>({...v,[t.id]:rosterNames.map((n,j)=>j===i?e.target.value:n)}))}/><input className={inputClass} value={rosterUsers[i]??""} placeholder="Usuario de Lichess" aria-label={`Usuario de Lichess del titular ${i+1}`} onChange={e=>setLichessUsers(v=>({...v,[t.id]:rosterUsers.map((n,j)=>j===i?e.target.value:n)}))}/></div></div>)}
              </div>
              <div className="mt-3 flex justify-end"><button className={buttonClass} disabled={busy!==null} onClick={()=>void onSaveTeam(t)}>{busy==="team-"+t.id?"Guardando…":"Guardar equipo"}</button></div>
            </article>;
          })}
        </div>
      </section>

      <section id="partidas" className="mb-9 scroll-mt-5">
        <div className="mb-3"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-red-400">Carga guiada</p><h2 className="text-xl font-extrabold text-tx1">Registrar partidas</h2><p className="mt-1 text-[11px] text-tx3">Elige la jornada, la categoría y el cruce. Cada matriz contiene los 25 enfrentamientos posibles.</p></div>
        <div className="mb-3 grid grid-cols-3 gap-2">
          {rounds.map(r=><button key={r.id} onClick={()=>{setRound(r.id);setPlayerAId("");setPlayerBId("");}} className={`rounded-xl border p-3 text-left ${round===r.id?"border-red-500/60 bg-red-950/30":"border-line bg-bg2"}`}><span className="block text-[9px] font-bold uppercase text-red-400">0{r.id}</span><b className="mt-1 block text-sm text-tx1">{r.label}</b><small className="text-[10px] text-tx3">{r.clock}</small></button>)}
        </div>
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1">{[1,2,3,4].map(c=><button key={c} onClick={()=>{setCategory(c);setPlayerAId("");setPlayerBId("");}} className={`shrink-0 rounded-lg border px-4 py-2 text-xs font-bold ${category===c?"border-red-500/60 bg-red-950/30 text-red-200":"border-line bg-bg2 text-tx2"}`}>Categoría {c}</button>)}</div>
        <div className="rounded-2xl border border-line bg-bg2 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold text-tx1">{category}A vs {category}B</h3><span className="rounded-lg bg-red-950/30 px-3 py-1.5 text-xs font-bold text-red-300">{registered.length}/25 partidas</span></div>
          {playersA.length!==5||playersB.length!==5?<p className="rounded-xl border border-amber-500/25 bg-amber-950/20 p-3 text-xs text-amber-200">Primero completa y guarda los cinco titulares de ambos equipos.</p>:<>
            <div className="mb-4 grid grid-cols-[minmax(72px,1fr)_repeat(5,minmax(0,1fr))] gap-1.5">
              <div className="rounded-md bg-bg3 px-1 py-2 text-center text-[8px] font-bold text-tx3">A ↓ / B →</div>
              {playersB.map(p=><div key={p.id} className="truncate rounded-md bg-red-950/25 px-1 py-2 text-center text-[9px] font-bold text-red-200" title={p.name}>{p.name}</div>)}
              {playersA.map(a=><React.Fragment key={a.id}>
                <div className="flex items-center truncate rounded-md bg-red-950/25 px-2 py-2 text-[9px] font-bold text-red-200" title={a.name}>{a.name}</div>
                {playersB.map(b=>{
                  const match=registered.find(g=>g.playerAId===a.id&&g.playerBId===b.id);
                  const selected=playerAId===a.id&&playerBId===b.id;
                  return <button key={a.id+"-"+b.id} disabled={!!match} onClick={()=>{setPlayerAId(a.id);setPlayerBId(b.id);setPgn("");}} className={`min-h-[46px] rounded-md border px-1 py-2 text-center text-[9px] font-semibold transition ${match?"border-emerald-500/25 bg-emerald-950/20 text-emerald-300":selected?"border-red-400 bg-red-950/50 text-white":"border-line bg-bg3 text-tx2 hover:border-red-500/45"}`} title={`${a.name} vs ${b.name}`}>{match?"✓":selected?"Seleccionado":"＋"}</button>;
                })}
              </React.Fragment>)}
            </div>
            <div className="mb-4 flex flex-wrap gap-3 text-[10px] text-tx3"><span>＋ Pendiente</span><span className="text-emerald-300">✓ Registrada</span><span className="text-red-300">Seleccionada</span></div>
            {selectedA&&selectedB?<div className="rounded-xl border border-red-500/30 bg-red-950/15 p-4">
              <div className="mb-3"><p className="text-[9px] font-bold uppercase tracking-wider text-red-400">Partida seleccionada</p><p className="text-sm font-bold text-tx1">{selectedA.name} <span className="px-1 text-red-400">vs</span> {selectedB.name}</p></div>
              <label className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-tx3">Archivo PGN (una partida)</label>
              <input type="file" accept=".pgn,text/plain" className="mb-3 block w-full text-xs text-tx2 file:mr-3 file:rounded-lg file:border-0 file:bg-red-950/50 file:px-3 file:py-2 file:text-xs file:font-bold file:text-red-200" onChange={async e=>{const f=e.target.files?.[0];if(f)setPgn(await f.text());}}/>
              <textarea className="min-h-28 w-full rounded-lg border border-line bg-bg3 p-3 font-mono text-[11px] text-tx1 outline-none focus:border-red-500/60" placeholder="También puedes pegar aquí el contenido PGN…" value={pgn} onChange={e=>setPgn(e.target.value)}/>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="text-[10px] text-tx3">Se verifican los nombres del PGN y el resultado.</span><button className={buttonClass} disabled={busy!==null||!pgn.trim()} onClick={()=>void onRegister()}>{busy==="match"?"Guardando partida…":"Importar y registrar"}</button></div>
            </div>:<p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-xs text-tx3">Selecciona una casilla libre de la matriz para cargar su PGN.</p>}
          </>}
        </div>
      </section>

      <section id="tabla" className="scroll-mt-5">
        <div className="mb-3"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-red-400">Puntuación automática</p><h2 className="text-xl font-extrabold text-tx1">Tabla general</h2></div>
        <div className="overflow-x-auto rounded-2xl border border-line bg-bg2">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="bg-red-950/25 text-red-200/80"><tr><th className="px-3 py-3">Equipo</th><th className="px-2 py-3 text-center">J1</th><th className="px-2 py-3 text-center">J2</th><th className="px-2 py-3 text-center">J3</th><th className="px-3 py-3 text-right">Total</th><th className="px-3 py-3 text-right">Jugadas</th></tr></thead>
            <tbody className="divide-y divide-line">{data.standings.map(s=><tr key={s.teamId}><td className="px-3 py-3"><b className="text-tx1">{s.name}</b><small className="ml-2 text-tx3">Cat. {s.category} · {s.side}</small></td><td className="px-2 py-3 text-center font-mono text-tx2">{Number(s.j1).toFixed(1).replace(".0","")}</td><td className="px-2 py-3 text-center font-mono text-tx2">{Number(s.j2).toFixed(1).replace(".0","")}</td><td className="px-2 py-3 text-center font-mono text-tx2">{Number(s.j3).toFixed(1).replace(".0","")}</td><td className="px-3 py-3 text-right font-mono font-black text-red-400">{Number(s.total).toFixed(1).replace(".0","")}</td><td className="px-3 py-3 text-right text-tx3">{s.gamesPlayed}/75</td></tr>)}</tbody>
          </table>
        </div>
        <p className="mt-2 text-[10px] text-tx3">Victoria: 1 punto · Empate: ½ punto · Derrota: 0 puntos.</p>
      </section>
    </main>
  );
}
