// Átomos de interfaz compartidos, según DESIGN.md

import Link from 'next/link'
import type { ReactNode } from 'react'

// Bloques de carga/aviso de configuración del sitio estático: viven en
// ui-loading.tsx y se re-exportan aquí para que las páginas los importen
// desde el módulo habitual.
export { LoadingBlock, ConfigNotice } from './ui-loading'

/** Etiqueta mayúscula pequeña (contadores, cabeceras). */
export function Label({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`block text-[11px] font-semibold uppercase tracking-[0.06em] text-tx2 ${className}`}>
      {children}
    </span>
  )
}

/** Título de página. */
export function PageTitle({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.035em] text-tx1 sm:text-[29px]">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-sm text-tx2">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  )
}

/** Tarjeta base. */
export function Card({
  children,
  className = '',
  as: As = 'div',
}: {
  children: ReactNode
  className?: string
  as?: 'div' | 'section' | 'article' | 'li'
}) {
  return (
    <As className={`rounded-xl border border-line bg-bg2 p-4 ct-glass ${className}`}>{children}</As>
  )
}

/** Enlace en forma de tarjeta clicable. */
export function CardLink({
  href,
  children,
  className = '',
}: {
  href: string
  children: ReactNode
  className?: string
}) {
  return (
    <Link
      href={href}
      className={`block rounded-[10px] border border-line bg-bg2 ct-glass p-4 transition-[border-color,background-color,transform] duration-150 hover:border-accent/50 hover:bg-bg3/30 active:scale-[0.995] ${className}`}
    >
      {children}
    </Link>
  )
}

/**
 * Puerta de entrada principal de la portada (dos por página): bloque grande
 * con icono, título, descripción breve y flecha discreta. Toda la superficie
 * es clicable (ver DESIGN.md §Portada).
 */
export function PortalCard({
  href,
  icon,
  title,
  description,
}: {
  href: string
  icon: ReactNode
  title: string
  description: string
}) {
  return (
    <Link
      href={href}
      className="group ct-glass flex min-h-[200px] flex-col justify-between rounded-2xl border border-line bg-bg2 p-6 transition-[border-color,background-color] duration-150 hover:border-accent/60 hover:bg-bg3/25 focus-visible:border-accent md:min-h-[240px]"
    >
      <div>
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-linest bg-bg3 text-tx2 transition-[color,border-color,background-color] duration-150 group-hover:border-accent/40 group-hover:bg-accentdim group-hover:text-accent">
          {icon}
        </span>
        <p className="mt-4 text-[19px] font-semibold leading-7 text-tx1">{title}</p>
        <p className="mt-1.5 max-w-md text-[13.5px] leading-5 text-tx2">{description}</p>
      </div>
      <div className="mt-6 flex items-center justify-between">
        <span className="text-[12.5px] font-medium text-tx3 transition-colors group-hover:text-accent">
          Explorar
        </span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="text-accent transition-transform group-hover:translate-x-0.5"
        >
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </div>
    </Link>
  )
}

/** Opción secundaria compacta de la portada (enlace horizontal con icono). */
export function CompactLink({
  href,
  icon,
  label,
  meta,
}: {
  href: string
  icon: ReactNode
  label: string
  meta?: ReactNode
}) {
  return (
    <Link
      href={href}
      className="group ct-glass flex h-[58px] items-center gap-3 rounded-xl border border-line bg-bg2 px-4 transition-[border-color,background-color] duration-150 hover:border-accent/50 hover:bg-bg3/25 focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
    >
      <span className="shrink-0 text-tx3 transition-colors group-hover:text-accent">{icon}</span>
      <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-tx1">{label}</span>
      {meta !== undefined ? (
        <span className="shrink-0 font-mono text-[12px] text-tx3">{meta}</span>
      ) : null}
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="shrink-0 text-tx3 transition-colors group-hover:text-accenthi"
      >
        <path d="m9 6 6 6-6 6" />
      </svg>
    </Link>
  )
}

/** Chip DEMO para datos de demostración (fácilmente identificables). */
export function DemoBadge() {
  return (
    <span className="inline-flex items-center rounded-md bg-amber/15 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-amber">
      Demo
    </span>
  )
}

/** Insignia genérica pequeña. */
export function Badge({
  children,
  color,
  className = '',
}: {
  children: ReactNode
  color?: string
  className?: string
}) {
  return (
    <span
      className={`inline-flex items-center rounded-md border border-linest bg-bg3 px-1.5 py-0.5 text-[11px] font-medium text-tx2 ${className}`}
      style={color ? { color, borderColor: `${color}44` } : undefined}
    >
      {children}
    </span>
  )
}

/** Estado vacío: peón SVG + texto + acción opcional. */
export function EmptyState({
  title,
  hint,
  actionHref,
  actionLabel,
}: {
  title: string
  hint?: string
  actionHref?: string
  actionLabel?: string
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-line bg-bg2/50 px-6 py-12 text-center">
      <svg width="40" height="40" viewBox="0 0 45 45" aria-hidden="true" className="mb-3 opacity-50">
        <g fill="#6e6b65" stroke="#6e6b65" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" />
        </g>
      </svg>
      <p className="text-sm font-medium text-tx1">{title}</p>
      {hint ? <p className="mt-1 max-w-sm text-[13px] text-tx2">{hint}</p> : null}
      {actionHref && actionLabel ? (
        <Link
          href={actionHref}
          className="mt-4 rounded-lg border border-linest bg-bg3 px-3.5 py-1.5 text-[13px] font-semibold text-tx1 transition-colors hover:border-accent hover:text-accenthi"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  )
}

/** Aviso o error en línea. */
export function Notice({
  kind = 'info',
  children,
}: {
  kind?: 'info' | 'warning' | 'error' | 'success'
  children: ReactNode
}) {
  const styles: Record<string, string> = {
    info: 'border-linest bg-bg3 text-tx2',
    warning: 'border-amber/40 bg-amber/10 text-amber',
    error: 'border-danger/40 bg-danger/10 text-danger',
    success: 'border-accent/40 bg-accent/10 text-accenthi',
  }
  return (
    <div className={`rounded-lg border px-3.5 py-2.5 text-[13px] leading-5 ${styles[kind]}`}>
      {children}
    </div>
  )
}

/** Contenedor de ancho estándar de página. Reserva espacio inferior para
 *  que el botón flotante de Chesserly no cubra el último contenido. */
export function PageContainer({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mx-auto w-full max-w-[1100px] px-4 pb-24 pt-8 lg:px-6 lg:pb-28 ${className}`}>{children}</div>
  )
}

/** Botones base (enlace y botón). */
export function buttonClass(variant: 'primary' | 'secondary' | 'ghost' | 'danger' = 'secondary') {
  const base =
    'inline-flex h-[34px] items-center justify-center gap-1.5 rounded-lg px-3.5 text-[13.5px] font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-45'
  const variants: Record<string, string> = {
    primary: 'bg-accent text-[#10130B] shadow-[0_3px_10px_rgba(134,182,86,0.16),inset_0_1px_0_rgba(255,255,255,0.22)] hover:bg-accenthi hover:shadow-[0_5px_14px_rgba(134,182,86,0.2)]',
    secondary: 'border border-linest bg-gradient-to-b from-white/[0.055] to-white/[0.015] text-tx1 shadow-[0_2px_7px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.045)] hover:border-accent hover:text-accenthi',
    ghost: 'text-tx2 hover:bg-white/[0.06] hover:text-tx1',
    danger: 'border border-danger/40 text-danger hover:bg-danger/15',
  }
  return `${base} ${variants[variant]}`
}

/** Botón de icono cuadrado (controles del reproductor). */
export function iconButtonClass(variant: 'default' | 'accent' = 'default') {
  const base =
    'inline-flex h-9 w-9 items-center justify-center rounded-lg text-tx2 transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40'
  return variant === 'accent'
    ? `${base} bg-accent text-[#10130B] hover:bg-accenthi`
    : `${base} border border-linest bg-bg3 hover:border-accent hover:text-tx1`
}

/** Tabla estándar. */
export function Table({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-x-auto rounded-[10px] border border-line ${className}`}>
      <table className="w-full min-w-[560px] border-collapse text-sm">{children}</table>
    </div>
  )
}

export function Th({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return (
    <th
      className={`border-b border-line px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-tx2 ${className}`}
    >
      {children}
    </th>
  )
}

export function Td({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return <td className={`border-b border-line px-4 py-3 align-middle text-tx1 ${className}`}>{children}</td>
}

/** Migas de pan. */
export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Migas de pan" className="mb-4 flex flex-wrap items-center gap-1.5 text-[13px] text-tx3">
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <span aria-hidden="true">/</span>}
          {item.href ? (
            <Link href={item.href} className="text-tx2 transition-colors hover:text-accenthi">
              {item.label}
            </Link>
          ) : (
            <span className="text-tx3">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}
