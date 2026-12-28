"use client";
import { useState } from "react";
import Link from "next/link";
import { Notice, buttonClass } from "@/components/ui";
import { getSupabase } from "@/lib/supabase";
import { getDivisions, getTournamentsLight } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";
import { splitPgnGames, parsePgnGame } from "@/lib/pgn/parser";
import { buildImportPayload, isImportable } from "@/lib/import-shared";
import { MAX_IMPORT_GAMES, MAX_PGN_CHARS } from "@/lib/validate";
import { triggerAnalysisWorkflow } from "@/lib/analysis-trigger";

type Item = { file:string; raw:string; parsed:ReturnType<typeof parsePgnGame> };
type ResultRow = { file:string; white:string; black:string; status:"pending"|"imported"|"duplicate"|"invalid"|"failed"; message?:string; id?:number };
const ZIP_LIMIT = 25 * 1024 * 1024;
const TOTAL_LIMIT = 50 * 1024 * 1024;

async function readPgnInput(file:File):Promise<{name:string;text:string}[]> {
  const isPgn=file.name.toLowerCase().endsWith(".pgn") || file.type==="text/plain";
  if(isPgn){ if(file.size>MAX_PGN_CHARS) throw new Error("El PGN supera el límite de tamaño permitido."); return [{name:file.name,text:await file.text()}]; }
  if(file.size>ZIP_LIMIT) throw new Error("El ZIP supera el límite de 25 MB.");
  const bytes=new Uint8Array(await file.arrayBuffer());
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let end=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--){if(view.getUint32(i,true)===0x06054b50){end=i;break;}}
  if(end<0) throw new Error("El archivo no es un ZIP válido.");
  const count=view.getUint16(end+10,true);
  let offset=view.getUint32(end+16,true);
  const out:{name:string;text:string}[]=[];
  let total=0;
  for(let n=0;n<count;n++){
    if(view.getUint32(offset,true)!==0x02014b50) throw new Error("Índice ZIP dañado.");
    const flags=view.getUint16(offset+8,true), method=view.getUint16(offset+10,true);
    const compressedSize=view.getUint32(offset+20,true), plainSize=view.getUint32(offset+24,true);
    const nameLen=view.getUint16(offset+28,true), extraLen=view.getUint16(offset+30,true), commentLen=view.getUint16(offset+32,true);
    const local=view.getUint32(offset+42,true);
    const name=new TextDecoder().decode(bytes.slice(offset+46,offset+46+nameLen));
    offset+=46+nameLen+extraLen+commentLen;
    if(name.endsWith("/")||!name.toLowerCase().endsWith(".pgn")) continue;
    if((flags&1)!==0||plainSize>TOTAL_LIMIT){out.push({name,text:""});continue;}
    total+=plainSize;
    if(total>TOTAL_LIMIT) throw new Error("El ZIP descomprimido supera 50 MB.");
    if(view.getUint32(local,true)!==0x04034b50){out.push({name,text:""});continue;}
    const start=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);
    const packed=bytes.slice(start,start+compressedSize);
    try{
      let plain:Uint8Array;
      if(method===0) plain=packed;
      else if(method===8){
        const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw" as CompressionFormat));
        plain=new Uint8Array(await new Response(stream).arrayBuffer());
      } else {out.push({name,text:""});continue;}
      out.push({name,text:plain.length===plainSize?new TextDecoder("utf-8").decode(plain):""});
    }catch{out.push({name,text:""});}
  }
  return out;
}

export function BulkImportFlow(){
  const options=useAsyncData(async()=>Promise.all([getDivisions(),getTournamentsLight()]).then(([divisions,tournaments])=>({divisions,tournaments})),[]);
  const [division,setDivision]=useState("");
  const [tournament,setTournament]=useState("");
  const [file,setFile]=useState<File|null>(null);
  const [rows,setRows]=useState<ResultRow[]>([]);
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState({done:0,total:0});
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  if(options.phase==="no-config") return <Notice kind="warning">Supabase no está configurado.</Notice>;
  if(options.phase==="error") return <Notice kind="error">{options.message}</Notice>;
  if(options.phase!=="ready") return <p className="text-[13px] text-tx3">Cargando opciones…</p>;
  const tournaments=options.data.tournaments.filter(t=>String(t.divisionId)===division);
  const imported=rows.filter(r=>r.status==="imported").length;
  const duplicated=rows.filter(r=>r.status==="duplicate").length;
  const failed=rows.filter(r=>r.status==="invalid"||r.status==="failed").length;

  async function run(){
    if(!file||!division||!tournament)return;
    setBusy(true);setRows([]);setError("");setNotice("");setProgress({done:0,total:0});
    try{
      const entries=await readPgnInput(file);
      if(!entries.length) throw new Error("No se encontraron archivos .pgn dentro del ZIP.");
      const items:Item[]=[];
      const initial:ResultRow[]=[];
      for(const entry of entries){
        if(!entry.text.trim()){initial.push({file:entry.name,white:"—",black:"—",status:"invalid",message:"Archivo dañado, cifrado o compresión no compatible."});continue;}
        if(entry.text.length>MAX_PGN_CHARS){initial.push({file:entry.name,white:"—",black:"—",status:"invalid",message:"PGN supera 512 KB."});continue;}
        const blocks=splitPgnGames(entry.text);
        if(!blocks.length){initial.push({file:entry.name,white:"—",black:"—",status:"invalid",message:"No contiene partidas PGN."});continue;}
        if(blocks.length>MAX_IMPORT_GAMES){initial.push({file:entry.name,white:"—",black:"—",status:"invalid",message:"Supera el máximo de partidas por archivo."});continue;}
        for(const block of blocks){
          items.push({file:entry.name,raw:block.raw,parsed:parsePgnGame(block)});
          if(items.length>250) throw new Error("El lote supera el máximo de 250 partidas.");
        }
      }
      if(!items.length){setRows(initial);throw new Error("No hay partidas PGN para importar.");}
      const itemRows=items.map(x=>({file:x.file,white:x.parsed.headers.White||"Blancas",black:x.parsed.headers.Black||"Negras",status:(isImportable(x.parsed)?"pending":"invalid") as ResultRow["status"],message:isImportable(x.parsed)?"Pendiente":x.parsed.errors.join(" · ")}));
      setRows([...initial,...itemRows]);setProgress({done:0,total:items.length});
      let done=0;
      for(let i=0;i<items.length;i++){
        const item=items[i], index=initial.length+i;
        if(!isImportable(item.parsed)){done++;setProgress({done,total:items.length});continue;}
        try{
          const payload=await buildImportPayload({parsed:item.parsed,rawPgn:item.raw,divisionId:Number(division),tournamentId:Number(tournament)});
          const {data,error:rpcError}=await getSupabase().rpc("import_game",{p:payload});
          if(rpcError) throw rpcError;
          const result=(data??{}) as {ok?:boolean;duplicate?:boolean;id?:number;error?:string};
          if(result.ok===false&&result.duplicate) setRows(prev=>prev.map((r,j)=>j===index?{...r,status:"duplicate",message:"Ya existe; no se sobrescribió."}:r));
          else if(result.ok===false||!result.id) throw new Error(result.error||"La base no confirmó la importación.");
          else setRows(prev=>prev.map((r,j)=>j===index?{...r,status:"imported",id:result.id,message:"Guardada y añadida a la cola de Stockfish."}:r));
        }catch(e){setRows(prev=>prev.map((r,j)=>j===index?{...r,status:"failed",message:e instanceof Error?e.message:"Error al importar."}:r));}
        done++;setProgress({done,total:items.length});
      }
      const trigger=await triggerAnalysisWorkflow();
      setNotice(trigger.ok?"Lote procesado. Se solicitó el worker de Stockfish.":(trigger.note||"Las partidas quedaron en cola; el worker periódico las recogerá."));
    }catch(e){setError(e instanceof Error?e.message:"No se pudo procesar el ZIP.");}
    finally{setBusy(false);}
  }

  return <div className="flex flex-col gap-5">
    <section className="rounded-[10px] border border-line bg-bg2 p-5">
      <h2 className="text-[15px] font-semibold text-tx1">1 · Elegir división y torneo</h2>
      <p className="mt-1 text-[13px] text-tx2">Todas las partidas importadas quedarán asociadas al torneo que selecciones.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-[12px] font-semibold text-tx2">DIVISIÓN
          <select className="mt-1 h-9 w-full rounded-lg border border-linest bg-bg3 px-3 text-[13px]" value={division} onChange={e=>{setDivision(e.target.value);setTournament("");}}>
            <option value="">Seleccionar división…</option>{options.data.divisions.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <label className="text-[12px] font-semibold text-tx2">TORNEO EXISTENTE
          <select className="mt-1 h-9 w-full rounded-lg border border-linest bg-bg3 px-3 text-[13px]" value={tournament} onChange={e=>setTournament(e.target.value)} disabled={!division}>
            <option value="">Seleccionar torneo…</option>{tournaments.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          {division&&tournaments.length===0?<span className="mt-1 block text-[11px] font-normal text-tx3">No hay torneos en esta división.</span>:null}
        </label>
      </div>
    </section>
    <section className="rounded-[10px] border border-line bg-bg2 p-5">
      <h2 className="text-[15px] font-semibold text-tx1">2 · Subir ZIP o PGN</h2>
      <p className="mt-1 text-[13px] leading-5 text-tx2">Admite ZIP con uno o varios archivos PGN, o un PGN único con múltiples partidas. Máximo 25 MB comprimido, 50 MB descomprimido y 250 partidas por lote. Cada partida se guarda individualmente y entra a la cola de Stockfish.</p>
      <input className="mt-4 block w-full text-[13px] text-tx2" type="file" accept=".zip,.pgn,application/zip,text/plain" onChange={e=>{setFile(e.target.files?.[0]||null);setRows([]);}}/>
      {file?<p className="mt-1 text-[12px] text-tx3">{file.name} · {(file.size/1048576).toFixed(2)} MB</p>:null}
      <div className="mt-4 flex flex-wrap gap-3">
        <button className={buttonClass("primary")} disabled={busy||!file||!division||!tournament} onClick={run}>{busy?"Procesando…":"Analizar e importar archivo"}</button>
        <Link href="/admin/partidas/importar" className={buttonClass("ghost")}>Importación individual</Link>
      </div>
      {busy?<div className="mt-4"><div className="h-2 overflow-hidden rounded-full bg-bginset"><div className="h-full bg-accent" style={{width:(progress.total?progress.done/progress.total*100:0)+"%"}}/></div><p className="mt-1 text-[12px] text-tx3">Procesadas {progress.done} de {progress.total} partidas…</p></div>:null}
    </section>
    {error?<Notice kind="error">{error}</Notice>:null}{notice?<Notice kind="success">{notice}</Notice>:null}
    {rows.length>0?<section className="rounded-[10px] border border-line bg-bg2 p-5">
      <h2 className="text-[15px] font-semibold text-tx1">3 · Resumen del lote</h2>
      <p className="mt-1 text-[13px] text-tx2">{imported} importadas · {duplicated} duplicadas omitidas · {failed} con errores.</p>
      <div className="mt-3 max-h-[500px] overflow-auto rounded-lg border border-line">{rows.map((r,i)=><div key={i} className="border-b border-line px-3 py-2 last:border-0">
        <div className="flex flex-wrap justify-between gap-2 text-[13px]"><span className="font-medium text-tx1">{r.white} vs {r.black}</span><span className="text-[11px] uppercase text-tx3">{r.status==="pending"?"Pendiente":r.status==="imported"?"Importada":r.status==="duplicate"?"Duplicada":r.status==="invalid"?"Inválida":"Error"}</span></div>
        <p className="text-[11.5px] text-tx3">{r.file}{r.message?" · "+r.message:""}</p>
        {r.id?<Link className="text-[12px] text-accent underline" href={"/admin/partidas/ver?id="+r.id}>Abrir partida</Link>:null}
      </div>)}</div>
      <p className="mt-3 text-[12px] text-tx3">Si se interrumpe el navegador, vuelve a seleccionar el mismo ZIP y repite el proceso: las partidas ya guardadas se detectarán como duplicadas y no se insertarán otra vez. La cola de Stockfish es persistente y recupera trabajos interrumpidos.</p>
    </section>:null}
  </div>;
}
