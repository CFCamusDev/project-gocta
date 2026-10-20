import { useEffect, useState } from 'react'
import { LogIn, LogOut, MessageSquare, Send, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { api, errorMessage } from '../services/api'
import { useReader } from '../context/ReaderContext'
import type { PublicComment } from '../types'
import { formatDate } from '../utils'
import { Button, ErrorState, Field, LoadingState, TextArea } from './Common'
import { ReaderAuthForm } from './ReaderAuth'

type Mode = 'guest' | 'account'

// Mismas reglas que el backend (backend/src/routes/comments.ts) para detectar errores antes de enviar.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const validate = (content: string, guest?: { authorName: string; authorEmail: string }) => {
  if (guest) {
    if (guest.authorName.trim().length < 2) return 'El nombre debe tener al menos 2 caracteres.'
    if (!EMAIL_RE.test(guest.authorEmail.trim())) return 'Ingresa un correo válido, por ejemplo nombre@dominio.com.'
  }
  const text = content.trim()
  if (text.length < 3) return 'El comentario debe tener al menos 3 caracteres (sin contar espacios).'
  if (text.length > 3000) return 'El comentario no puede superar los 3000 caracteres.'
  return null
}

const fieldLabels: Record<string, string> = { authorName: 'Nombre', authorEmail: 'Correo', content: 'Comentario' }
const describe = (err: unknown) => {
  const e = err as { status?: number; code?: string; details?: { fieldErrors?: Record<string, string[]> } }
  const fields = e.details?.fieldErrors
  if (fields) return Object.entries(fields).map(([k, v]) => `${fieldLabels[k] ?? k}: ${v.join(', ')}`).join(' · ')
  if (e.status === 404) return 'Este artículo ya no acepta comentarios (no está publicado).'
  if (e.status === 401) return 'Tu sesión de lector expiró. Vuelve a iniciar sesión o comenta como invitado.'
  return errorMessage(err, 'No se pudo enviar el comentario')
}

/** Comentarios de un artículo: muestra solo los aprobados y envía nuevos a revisión. */
export function CommentsSection({ slug }: { slug: string }) {
  const [comments, setComments] = useState<PublicComment[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const { reader, logout } = useReader()
  const [mode, setMode] = useState<Mode>('guest')
  const [content, setContent] = useState('')
  const [guest, setGuest] = useState({ authorName: '', authorEmail: '' })
  const [trap, setTrap] = useState('') // honeypot anti-spam
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    let active = true; setState('loading')
    api.getComments(slug).then((data) => { if (active) { setComments(data); setState('ready') } })
      .catch((err) => { if (active) { setError(errorMessage(err)); setState('error') } })
    return () => { active = false }
  }, [slug, attempt])

  const signOut = () => { logout(); setMode('guest') }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setSent(false)
    const invalid = validate(content, reader ? undefined : guest)
    if (invalid) { setFormError(invalid); return }
    setFormError(null); setBusy(true)
    try {
      const body = reader ? { content: content.trim(), website: trap } : { authorName: guest.authorName.trim(), authorEmail: guest.authorEmail.trim(), content: content.trim(), website: trap }
      await api.sendComment(slug, body, Boolean(reader))
      setContent(''); setSent(true)
      toast.success('Comentario enviado. Será visible cuando el equipo lo apruebe.')
    } catch (err) {
      const message = describe(err)
      setFormError(message); toast.error(message)
      if ((err as { status?: number }).status === 401) signOut()
    } finally { setBusy(false) }
  }

  const tab = (value: Mode, label: string, Icon: typeof LogIn) => <button type="button" onClick={() => setMode(value)} className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${mode === value ? 'bg-ocean text-white' : 'text-slate-600 hover:bg-slate-100'}`}><Icon size={16} />{label}</button>

  return <section className="mx-auto max-w-3xl border-t border-slate-200 px-4 py-14" aria-labelledby="comentarios">
    <h2 id="comentarios" className="flex items-center gap-2 text-2xl font-bold text-ink"><MessageSquare className="text-ocean" />Comentarios {state === 'ready' && <span className="text-base font-medium text-slate-400">({comments.length})</span>}</h2>

    <div className="mt-6 space-y-4">
      {state === 'loading' && <LoadingState label="Cargando comentarios..." />}
      {state === 'error' && <ErrorState detail={error} onRetry={() => setAttempt((n) => n + 1)} />}
      {state === 'ready' && !comments.length && <p className="rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">Aún no hay comentarios publicados. ¡Sé el primero en participar!</p>}
      {comments.map((comment) => <article key={comment.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
        <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-full bg-sky-100 text-ocean"><UserRound size={18} /></span><div><b className="block text-ink">{comment.authorName}</b><small className="text-slate-400">{formatDate(comment.createdAt)}</small></div></div>
        <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-700">{comment.content}</p>
      </article>)}
    </div>

    <div className="mt-10 rounded-3xl border border-slate-200 bg-slate-50 p-6">
      <h3 className="text-lg font-bold text-ink">Deja tu comentario</h3>
      <p className="mt-1 text-sm text-slate-500">Los comentarios se revisan antes de publicarse. Tu correo no se mostrará públicamente.</p>
      {sent && <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800" role="status">¡Gracias! Tu comentario quedó pendiente de revisión.</p>}
      {formError && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">No se registró el comentario. {formError}</p>}

      {reader ? <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 text-sm"><span>Comentando como <b className="text-ink">{reader.name}</b> ({reader.email})</span><Button variant="ghost" onClick={signOut}><LogOut size={16} />Cerrar sesión</Button></div>
        : <div className="mt-5 flex flex-wrap gap-2">{tab('guest', 'Como invitado', UserRound)}{tab('account', 'Con mi cuenta', LogIn)}</div>}

      {!reader && mode === 'account' ? <div className="mt-5 rounded-2xl bg-white p-5"><ReaderAuthForm /></div> : <form onSubmit={submit} className="mt-5 grid gap-4">
        {!reader && <div className="grid gap-4 md:grid-cols-2"><Field required minLength={2} maxLength={120} label="Nombre" autoComplete="name" value={guest.authorName} onChange={(e) => setGuest({ ...guest, authorName: e.target.value })} /><Field required type="email" maxLength={200} label="Correo" autoComplete="email" value={guest.authorEmail} onChange={(e) => setGuest({ ...guest, authorEmail: e.target.value })} /></div>}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>No completar<input type="text" name="gocta_hp_field" tabIndex={-1} autoComplete="off" data-lpignore="true" data-1p-ignore="true" value={trap} onChange={(e) => setTrap(e.target.value)} /></label></div>
        <TextArea required maxLength={3000} label={`Comentario (${content.trim().length}/3000)`} value={content} onChange={(e) => setContent(e.target.value)} />
        <Button type="submit" disabled={busy}><Send size={17} />{busy ? 'Enviando...' : 'Enviar comentario'}</Button>
      </form>}
    </div>
  </section>
}
