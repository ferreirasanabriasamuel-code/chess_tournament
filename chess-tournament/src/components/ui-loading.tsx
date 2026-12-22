// ---------------------------------------------------------------------------
// Bloques de carga / aviso de configuración para las páginas cliente del sitio
// estático. Separados de ui.tsx para poder añadirlos sin reescribir todo el
// archivo original.
// ---------------------------------------------------------------------------

/** Marcador de posición animado mientras llegan los datos (Suspense/carga). */
export function LoadingBlock({ label = 'Cargando datos…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-line bg-bg2/50 px-6 py-12 text-center" role="status" aria-live="polite">
      <svg className="mb-3 h-5 w-5 animate-spin text-tx3" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <p className="text-[13px] text-tx2">{label}</p>
    </div>
  )
}

/** Aviso de build sin proyecto Supabase configurado (no es un error). */
export function ConfigNotice() {
  return (
    <div className="rounded-[10px] border border-amber/40 bg-amber/10 px-4 py-3.5 text-[13px] leading-5 text-amber">
      <p className="font-semibold">Supabase no está configurado en este build.</p>
      <p className="mt-1">
        Define <span className="font-mono">NEXT_PUBLIC_SUPABASE_URL</span> y{' '}
        <span className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> como variables/secretos de
        Actions y vuelve a publicar; ver <span className="font-mono">docs/SUPABASE.md</span>. Mientras
        tanto, el sitio se publica sin datos.
      </p>
    </div>
  )
}
