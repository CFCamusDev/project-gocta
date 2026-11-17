import { useState } from 'react'
import { Activity, LogIn, UserPlus, BookOpen, ChevronRight, Gauge, Home, LogOut, Menu, Newspaper, ShieldCheck, X } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useData } from '../context/DataContext'
import { ErrorState } from './Common'
import { AccountMenu, ReaderAuthModal } from './ReaderAuth'
import { useReader } from '../context/ReaderContext'

const publicLinks = [
  ['Inicio', '/#inicio'], ['Nosotros', '/#nosotros'], ['Proyecto', '/#proyecto'], ['Beneficios', '/#beneficios'], ['Blog', '/blog'], ['Contacto', '/#contacto'],
]

export function PublicLayout() {
  const [open, setOpen] = useState(false)
  const { site } = useData()
  const { reader, logout: readerLogout, openAuth } = useReader()
  return <div className="min-h-screen bg-white text-slate-800">
    <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 lg:px-8">
        <Link to="/" className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-ocean to-aqua text-white"><Activity size={23} /></span><span><strong className="block font-display text-lg tracking-[.18em] text-ink">{site.brand}</strong><span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Centro médico · Demo académica</span></span></Link>
        <nav className="hidden items-center gap-1 lg:flex">{publicLinks.map(([label, href]) => <a key={href} href={href} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-sky-50 hover:text-ocean">{label}</a>)}<AccountMenu /></nav>
        <button className="rounded-xl p-2 lg:hidden" onClick={() => setOpen(!open)} aria-label="Abrir menú">{open ? <X /> : <Menu />}</button>
      </div>
      {open && <nav className="border-t border-slate-100 bg-white p-4 lg:hidden">{publicLinks.map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-3 text-sm font-medium hover:bg-slate-50">{label}</a>)}<div className="mt-3 border-t border-slate-100 pt-3">{reader ? <><p className="px-3 text-sm">Sesión: <b className="text-ink">{reader.name}</b></p><button onClick={() => { readerLogout(); setOpen(false) }} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-3 text-sm font-medium hover:bg-slate-50"><LogOut size={17} />Cerrar sesión</button></> : <div className="grid grid-cols-2 gap-2"><button onClick={() => { openAuth('login'); setOpen(false) }} className="flex items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-3 text-sm font-semibold text-white"><LogIn size={17} />Iniciar sesión</button><button onClick={() => { openAuth('register'); setOpen(false) }} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-ink"><UserPlus size={17} />Registrarse</button></div>}<Link onClick={() => setOpen(false)} to="/admin" className="mt-2 flex items-center gap-2 rounded-lg px-3 py-3 text-sm text-slate-500 hover:bg-slate-50"><ShieldCheck size={17} />Acceso administrativo</Link></div></nav>}
    </header>
    <main><Outlet /></main><ReaderAuthModal />
    <footer className="bg-ink text-slate-300"><div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-3 lg:px-8"><div><div className="mb-3 flex items-center gap-2 text-white"><Activity /><b className="tracking-[.2em]">{site.brand}</b></div><p className="text-sm leading-6">Prototipo académico de sitio institucional y Sistema de Gestión del Conocimiento. No administra citas ni historias clínicas.</p></div><div><h3 className="mb-3 font-bold text-white">Explorar</h3><div className="grid gap-2 text-sm"><Link to="/">Sitio público</Link><Link to="/blog">Artículos</Link><Link to="/admin" className="inline-flex items-center gap-2"><ShieldCheck size={15} />Panel administrativo</Link></div></div><div><h3 className="mb-3 font-bold text-white">Alcance</h3><p className="text-sm leading-6">Los datos, alertas e indicadores del panel son demostrativos. El contenido se gestiona mediante un API REST con base de datos MariaDB.</p></div></div><div className="border-t border-white/10 px-4 py-5 text-center text-xs">© 2026 GOCTA · Proyecto universitario de Gestión del Conocimiento</div></footer>
  </div>
}

type Destination = { to: string; label: string }
type Branch = { label: string; icon: typeof Home; pages: Destination[] }

const page = (path: string, label: string): Destination => ({to: '/admin' + path, label})
const overview = page('', 'Resumen general')
const settings = page('/configuracion', 'Configuración')
const navigation: { area: string; branches: Branch[] }[] = [
  { area: 'Gestión web', branches: [
    { label: 'Sitio institucional', icon: Home, pages: [page('/contenido', 'Contenido de portada')] },
    { label: 'Blog', icon: Newspaper, pages: [page('/blog', 'Artículos'), page('/blog/nuevo', 'Nuevo artículo'), page('/categorias', 'Categorías'), page('/comentarios', 'Comentarios')] },
  ] },
  { area: 'Gestión del conocimiento', branches: [
    { label: 'Seguimiento', icon: Gauge, pages: [page('/sgc', 'Cuadro de mando')] },
    { label: 'Gestión de incidentes', icon: Activity, pages: [page('/incidentes', 'Registro de incidentes'), page('/carga', 'Carga masiva'), page('/analisis', 'Analizar un incidente')] },
    { label: 'Conocimiento técnico', icon: BookOpen, pages: [page('/tarjetas', 'Validar tarjetas'), page('/runbook', 'Runbook de soluciones')] },
  ] },
]

export function AdminLayout() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate(); const location = useLocation()
  const { logout, user, adminError, reloadAdmin } = useData()
  const signOut = () => { logout(); navigate('/admin/login') }
  const path = location.pathname.replace(/\/$/, '')
  const editPost = /^\/admin\/blog\/[^/]+\/editar$/.test(path)
  const selected = editPost ? '/admin/blog' : path
  const current = editPost ? 'Editar artículo' : [overview, settings, ...navigation.flatMap(area => area.branches.flatMap(branch => branch.pages))].find(p => p.to === selected)?.label ?? 'Administración'
  function navLink(p: Destination) {
    return <NavLink key={p.to} to={p.to} end onClick={() => setOpen(false)}
      className={`block rounded-lg px-3 py-2 text-sm ${selected === p.to ? 'bg-white text-ink font-bold' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}>{p.label}</NavLink>
  }
  return <div className="min-h-screen bg-slate-100 text-slate-800">
    {open && <button className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden" onClick={() => setOpen(false)} aria-label="Cerrar menú" />}
    <aside className={`fixed inset-y-0 left-0 z-50 w-72 overflow-y-auto bg-ink p-4 text-white transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex items-center justify-between px-2 py-3"><Link to="/admin" className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-aqua"><ShieldCheck /></span><span><b className="block tracking-[.18em]">GOCTA</b><small className="text-slate-400">{user ? `Sesión: ${user.name}` : 'Administración'}</small></span></Link><button className="lg:hidden" onClick={() => setOpen(false)}><X /></button></div>
      <nav key={path} aria-label="Administración" className="mt-4 space-y-5">
        {navLink(overview)}
        {navigation.map(({area,branches}) => <section key={area}>
          <h2 className="mb-2 px-2 text-xs font-bold uppercase tracking-wider text-teal-200">{area}</h2>
          {branches.map(({label,icon: Icon,pages}) => <details key={label} className="group mb-1" open={pages.some(p=>p.to===selected)}>
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg px-2 py-2 text-sm font-semibold hover:bg-white/10">
              <Icon size={17}/>{label}<ChevronRight size={15} className="ml-auto transition-transform group-open:rotate-90"/>
            </summary>
            <div className="ml-4 border-l border-white/20 pl-3">{pages.map(navLink)}</div>
          </details>)}
        </section>)}
        <section><h2 className="px-2 text-xs font-bold uppercase tracking-wider text-teal-200">Sistema</h2>{navLink(settings)}</section>
      </nav>
      <div className="mt-4"><Link to="/" className="mb-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 hover:bg-white/10"><Home size={18} />Ver sitio público</Link><button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 hover:bg-red-500/15 hover:text-red-200"><LogOut size={18} />Cerrar sesión</button></div>
    </aside>
    <div className="lg:pl-72"><header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-8"><button onClick={() => setOpen(true)} className="rounded-lg p-2 lg:hidden"><Menu /></button><div><p className="text-xs font-bold uppercase tracking-wider text-sky-700">Centro Médico GOCTA</p><h1 className="font-display text-lg font-bold text-ink">{current}</h1></div><span className={`ml-auto rounded-full px-3 py-1 text-xs font-bold ${adminError ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{adminError ? 'API sin conexión' : 'API conectada'}</span></header><main className="p-4 lg:p-8">{adminError && <div className="mb-6"><ErrorState detail={adminError} onRetry={() => void reloadAdmin()} /></div>}<Outlet /></main></div>
  </div>
}
