import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, WifiOff, X } from 'lucide-react'

export const Button = ({ className = '', variant = 'primary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost' }) => {
  const variants = { primary: 'bg-ocean text-white hover:bg-sky-800', secondary: 'bg-teal-50 text-aqua hover:bg-teal-100', danger: 'bg-red-50 text-red-700 hover:bg-red-100', ghost: 'bg-transparent text-slate-600 hover:bg-slate-100' }
  return <button className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`} {...props} />
}

export const Field = ({ label, hint, className = '', ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) => <label className="block text-sm font-medium text-slate-700">{label}<input className={`mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-100 ${className}`} {...props} />{hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}</label>
export const TextArea = ({ label, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) => <label className="block text-sm font-medium text-slate-700">{label}<textarea className="mt-2 min-h-28 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-100" {...props} /></label>
export const Select = ({ label, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) => <label className="block text-sm font-medium text-slate-700">{label}<select className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-100" {...props}>{children}</select></label>

export const Badge = ({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'green' | 'amber' | 'red' | 'slate' }) => {
  const styles = { blue: 'bg-sky-100 text-sky-800', green: 'bg-emerald-100 text-emerald-800', amber: 'bg-amber-100 text-amber-800', red: 'bg-red-100 text-red-800', slate: 'bg-slate-100 text-slate-700' }
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${styles[tone]}`}>{children}</span>
}

export const EmptyState = ({ title, detail }: { title: string; detail: string }) => <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center"><AlertCircle className="mx-auto mb-3 text-slate-400" /><h3 className="font-bold text-slate-800">{title}</h3><p className="mt-1 text-sm text-slate-500">{detail}</p></div>

export const Modal = ({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) => <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/55 p-4 backdrop-blur-sm" role="dialog" aria-modal="true"><div className="max-h-[92vh] w-full max-w-2xl overflow-auto rounded-3xl bg-white shadow-2xl"><div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4"><h2 className="text-xl font-bold text-ink">{title}</h2><button onClick={onClose} className="rounded-full p-2 hover:bg-slate-100" aria-label="Cerrar"><X size={20} /></button></div><div className="p-6">{children}</div></div></div>

export const DemoNotice = ({ children = 'Datos demostrativos almacenados en la base de datos del servidor (API REST + MariaDB).' }: { children?: ReactNode }) => <div className="flex gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900"><CheckCircle2 className="mt-0.5 shrink-0" size={18} /><div>{children}</div></div>

export const LoadingState = ({ label = 'Cargando información...' }: { label?: string }) => <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-sm text-slate-500" role="status"><Loader2 className="animate-spin text-ocean" size={20} />{label}</div>

export const ErrorState = ({ title = 'No fue posible cargar la información', detail, onRetry }: { title?: string; detail?: string | null; onRetry?: () => void }) => <div className="rounded-2xl border border-red-200 bg-red-50 px-6 py-10 text-center" role="alert"><WifiOff className="mx-auto mb-3 text-red-400" /><h3 className="font-bold text-red-900">{title}</h3>{detail && <p className="mt-1 text-sm text-red-700">{detail}</p>}{onRetry && <button onClick={onRetry} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100"><RefreshCw size={16} />Reintentar</button>}</div>
