import { useEffect, useRef, useState } from 'react'
import { ChevronDown, LogIn, LogOut, ShieldCheck, UserPlus, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useReader } from '../context/ReaderContext'
import { errorMessage } from '../services/api'
import { Button, Field, Modal } from './Common'

type Mode = 'login' | 'register'

/** Formulario reutilizable de inicio de sesión / registro de lectores. */
export function ReaderAuthForm({ initialMode = 'login', onDone }: { initialMode?: Mode; onDone?: () => void }) {
  const { login, register } = useReader()
  const [mode, setMode] = useState<Mode>(initialMode)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  useEffect(() => setMode(initialMode), [initialMode])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true)
    try {
      const reader = mode === 'register' ? await register(form.name, form.email, form.password) : await login(form.email, form.password)
      toast.success(mode === 'register' ? 'Cuenta creada. Ya puedes comentar en el blog.' : `Bienvenido, ${reader.name}`)
      setForm({ name: '', email: '', password: '' }); onDone?.()
    } catch (err) { toast.error(errorMessage(err)) } finally { setBusy(false) }
  }

  const tab = (value: Mode, label: string, Icon: typeof LogIn) => <button type="button" onClick={() => setMode(value)} aria-pressed={mode === value} className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${mode === value ? 'bg-white text-ink shadow' : 'text-slate-500 hover:text-ink'}`}><Icon size={16} />{label}</button>

  return <div>
    <div className="flex gap-1 rounded-xl bg-slate-100 p-1">{tab('login', 'Iniciar sesión', LogIn)}{tab('register', 'Registrarse', UserPlus)}</div>
    <form onSubmit={submit} className="mt-5 grid gap-4">
      {mode === 'register' && <Field required minLength={2} label="Nombre" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
      <Field required type="email" label="Correo" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <Field required type="password" minLength={mode === 'register' ? 8 : undefined} label="Contraseña" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} hint={mode === 'register' ? 'Mínimo 8 caracteres.' : undefined} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      <Button type="submit" disabled={busy}>{busy ? 'Procesando...' : mode === 'register' ? <><UserPlus size={17} />Crear cuenta</> : <><LogIn size={17} />Ingresar</>}</Button>
    </form>
    <p className="mt-4 text-xs leading-5 text-slate-500">La cuenta de lector sirve para comentar en el blog. No da acceso al panel administrativo.</p>
  </div>
}

/** Modal global de acceso de lectores (abierto desde la cabecera o los comentarios). */
export function ReaderAuthModal() {
  const { authOpen, closeAuth } = useReader()
  if (!authOpen) return null
  return <Modal title={authOpen === 'register' ? 'Crear cuenta de lector' : 'Acceso de lectores'} onClose={closeAuth}><ReaderAuthForm initialMode={authOpen} onDone={closeAuth} /></Modal>
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')

/** Botón de cuenta en la cabecera pública: acceso de lector y enlace discreto al panel. */
export function AccountMenu() {
  const { reader, ready, logout, openAuth } = useReader()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !ref.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [open])

  const item = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50'
  return <div className="relative" ref={ref}>
    <button onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label={reader ? `Cuenta de ${reader.name}` : 'Iniciar sesión o registrarse'}
      className="ml-2 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-3 text-sm font-semibold text-ink transition hover:border-sky-300 hover:bg-sky-50">
      <span className={`grid size-8 place-items-center rounded-lg text-xs font-bold ${reader ? 'bg-gradient-to-br from-ocean to-aqua text-white' : 'bg-sky-100 text-ocean'}`}>{reader ? initials(reader.name) : <UserRound size={17} />}</span>
      <span className="max-w-32 truncate">{!ready ? '...' : reader ? reader.name.split(' ')[0] : 'Ingresar'}</span>
      <ChevronDown size={15} className={`text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-slate-100 bg-white p-2 shadow-2xl">
      {reader ? <>
        <div className="px-3 py-2"><b className="block truncate text-sm text-ink">{reader.name}</b><span className="block truncate text-xs text-slate-500">{reader.email}</span></div>
        <button role="menuitem" className={item} onClick={() => { logout(); setOpen(false); toast.success('Sesión cerrada') }}><LogOut size={17} className="text-slate-400" />Cerrar sesión</button>
      </> : <>
        <p className="px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-wider text-slate-400">Lectores del blog</p>
        <button role="menuitem" className={item} onClick={() => { openAuth('login'); setOpen(false) }}><LogIn size={17} className="text-ocean" />Iniciar sesión</button>
        <button role="menuitem" className={item} onClick={() => { openAuth('register'); setOpen(false) }}><UserPlus size={17} className="text-aqua" />Crear cuenta</button>
      </>}
      <div className="my-2 border-t border-slate-100" />
      <Link role="menuitem" to="/admin" onClick={() => setOpen(false)} className={`${item} text-slate-500`}><ShieldCheck size={17} className="text-slate-400" />Acceso administrativo</Link>
    </div>}
  </div>
}
