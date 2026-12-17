import { redirect } from "next/navigation";
import { isAuthed } from "@/lib/auth";
import { AdminNav, LogoutButton } from "@/components/AdminNav";

// Todas las páginas bajo (protected) requieren sesión válida.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAuthed())) {
    redirect("/admin/login")
  }
  return (
    <div className="min-h-screen bg-bg0">
      {/* Barra superior del panel: visualmente diferenciada de la interfaz pública */}
      <div className="border-b border-line bg-bg1">
        <div className="mx-auto flex h-12 max-w-[1100px] items-center justify-between gap-4 px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="shrink-0 rounded-md border border-amber/40 bg-amber/10 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-amber">
              Admin
            </span>
            <AdminNav />
          </div>
          <LogoutButton />
        </div>
      </div>
      {children}
    </div>
  )
}
