import { useEffect, useState } from 'react'
import { LogIn, LogOut, MessageSquare, Send, UserPlus, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { api, errorMessage, readerTokenStore } from '../services/api'
import type { PublicComment, Reader } from '../types'
import { formatDate } from '../utils'
import { Button, ErrorState, Field, LoadingState, TextArea } from './Common'

type Mode = 'guest' | 'login' | 'register'

/** Comentarios de un artículo: muestra solo los aprobados y envía nuevos a revisión. */
export function CommentsSection({ slug }: { slug: string }) {
  const [comments, setComments] = useState<PublicComment[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [reader, setReader] = useState<Reader | null>(null)
  const [mode, setMode] = useState<Mode>('guest')
  const [content, setContent] = useState('')
  const [guest, setGuest] = useState({ authorName: '', authorEmail: '' })
  const [website, setWebsite] = useState('') // honeypot
  const [account, setAccount] = useState({ name: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    let active = true; setState('loading')
    api.getComments(slug).then((data) => { if (active) { setComments(data); setState('ready') } })
      .catch((err) => { if (active) { setError(errorMessage(err)); setState('error') } })
    return () => { active = false }
  }, [slug, attempt])

  useEffect(() => {
    if (!readerTokenStore.get()) return
    api.readerMe().then(setReader).catch(() => readerTokenStore.clear())
  }, [])

  const authenticate = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true)
    try {
      const result = mode === 'register' ? await api.readerRegister(account) : await api.readerLogin({ email: account.email, password: account.password })
      readerTokenStore.set(result.token); setReader(result.reader); setAccount({ name: '', email: '', password: '' })
      toast.success(mode === 'register' ? 'Cuenta creada. Ya puedes comentar.' : `Bienvenido, ${result.reader.name}`)
    } catch (err) { toast.error(errorMessage(err)) } finally { setBusy(false) }
  }

  const signOut = () => { readerTokenStore.clear(); setReader(null); setMode('guest') }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true)
    try {
      await api.sendComment(slug, reader ? { content, website } : { ...guest, content, website }, Boolean(reader))
      setContent(''); setSent(true)
      toast.success('Comentario enviado. Será visible cuando el equipo lo apruebe.')
    } catch (err) {
      toast.error(errorMessage(err, 'No se pudo enviar el comentario'))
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

      {reader ? <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 text-sm"><span>Comentando como <b className="text-ink">{reader.name}</b> ({reader.email})</span><Button variant="ghost" onClick={signOut}><LogOut size={16} />Cerrar sesión</Button></div>
        : <div className="mt-5 flex flex-wrap gap-2">{tab('guest', 'Como invitado', UserRound)}{tab('login', 'Iniciar sesión', LogIn)}{tab('register', 'Registrarse', UserPlus)}</div>}

      {!reader && mode !== 'guest' ? <form onSubmit={authenticate} className="mt-5 grid gap-4">
        {mode === 'register' && <Field required label="Nombre" value={account.name} onChange={(e) => setAccount({ ...account, name: e.target.value })} />}
        <Field required type="email" label="Correo" value={account.email} onChange={(e) => setAccount({ ...account, email: e.target.value })} />
        <Field required type="password" minLength={mode === 'register' ? 8 : undefined} label="Contraseña" hint={mode === 'register' ? 'Mínimo 8 caracteres.' : undefined} value={account.password} onChange={(e) => setAccount({ ...account, password: e.target.value })} />
        <Button type="submit" disabled={busy}>{mode === 'register' ? <><UserPlus size={17} />Crear cuenta</> : <><LogIn size={17} />Ingresar</>}</Button>
      </form> : <form onSubmit={submit} className="mt-5 grid gap-4">
        {!reader && <div className="grid gap-4 md:grid-cols-2"><Field required label="Nombre" value={guest.authorName} onChange={(e) => setGuest({ ...guest, authorName: e.target.value })} /><Field required type="email" label="Correo" value={guest.authorEmail} onChange={(e) => setGuest({ ...guest, authorEmail: e.target.value })} /></div>}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={website} onChange={(e) => setWebsite(e.target.value)} />
        <TextArea required minLength={3} maxLength={3000} label="Comentario" value={content} onChange={(e) => setContent(e.target.value)} />
        <Button type="submit" disabled={busy}><Send size={17} />{busy ? 'Enviando...' : 'Enviar comentario'}</Button>
      </form>}
    </div>
  </section>
}
