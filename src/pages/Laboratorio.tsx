import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useData } from '../context/DataContext'
import { Button, TextArea } from '../components/Common'
import { entrenar } from '../services/laboratorio'
import { LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer } from 'recharts'

export function Laboratorio() {
  const [params] = useSearchParams()
  return <Analisis key={params.get('incidente') ?? ''} />
}

function Analisis() {
  const {incidents, saveCard} = useData()
  const [params,setParams] = useSearchParams()
  const origen = incidents.find(i=>i.id===params.get('incidente'))
  const modelo = useMemo(()=>{
    const antecedentes=incidents.filter(i=>i.status==='resolved')
    return antecedentes.length ? entrenar(antecedentes) : undefined
  },[incidents])
  const resultado = useMemo(() => origen && modelo ? modelo.buscar(origen.symptom) : undefined, [origen, modelo])
  const [mensaje,setMensaje] = useState('')
  const [guardando,setGuardando] = useState(false)
  const [guardada,setGuardada] = useState(false)
  const limpiar = () => {setGuardada(false);setMensaje('')}
  const primero = resultado?.[0]
  const [draft,setDraft] = useState<{cause:string;action:string;manual:boolean}|null>(null)
  async function guardar() {
    const cause = (draft?.cause ?? primero?.incidente.rootCause ?? '').trim()
    const action = (draft?.action ?? primero?.incidente.resolution ?? '').trim()
    if (!origen || !cause || !action || guardando || guardada) return
    const casos = draft?.manual ? [] : resultado ?? []
    setGuardando(true)
    try {
      await saveCard({id:'TC-'+crypto.getRandomValues(new Uint32Array(2)).join('-'), incidentId:origen.id,
        detectedPattern:[`Incidente ${origen.id}: ${origen.symptom}. Patrón registrado: ${origen.metricPattern || 'sin registro'}.`, draft?.manual ? 'Solución redactada por el equipo técnico.' : `Antecedentes: ${casos.map(r=>r.fecha+' '+r.incidente.id).join(', ')}.`].join(' '),
        probableCause:cause,recommendedAction:action,
        confidence:draft?.manual ? 0 : Math.min(1,primero?.score ?? 0),similarCases:casos.length,status:'proposal',validator:'',createdAt:new Date().toISOString()})
      setGuardada(true);setMensaje('Propuesta guardada. Continúa en Tarjetas para revisar la causa y la acción.')
    } catch {setMensaje('No se pudo guardar la propuesta. Comprueba tu sesión y vuelve a intentar.')}
    finally {setGuardando(false)}
  }
  return <section className="admin-card mb-6 space-y-4">
    <h2 className="card-title">Análisis de casos del SGCM</h2>
    <p>Selecciona un incidente para consultar soluciones aplicadas a síntomas similares.</p>
    <label className="block font-bold">Incidente que quieres documentar
      <select className="block w-full border rounded-xl p-3 mt-2" disabled={guardando} value={origen?.id??''} onChange={e=>{limpiar();setParams({incidente:e.target.value})}}>
        <option value="">Selecciona un incidente</option>{incidents.map(i=><option key={i.id} value={i.id}>{i.id} · {i.symptom}</option>)}
      </select></label>
    <Link className="text-ocean underline" to="/admin/incidentes">Registrar un incidente nuevo</Link>
    {origen && <p>La propuesta quedará vinculada a {origen.id}.</p>}
    {!modelo && <Link to="/admin/carga">Cargar antecedentes para comenzar</Link>}
    {modelo && <><details><summary className="cursor-pointer text-ocean">Consultar histórico y umbral de alerta</summary><p>{modelo.registros.length} semanas · {modelo.registros[0].fecha} a {modelo.registros[modelo.registros.length-1].fecha} · Umbral de latencia (media + 3 desviaciones): {modelo.umbral.toFixed(1)} ms</p>
    <figure className="rounded-xl border p-4"><figcaption className="font-semibold">Latencia semanal y umbral de alerta (ms)</figcaption>
      <ResponsiveContainer width="100%" height={210}><LineChart data={modelo.registros}>
        <XAxis dataKey="fecha" minTickGap={75}/><YAxis domain={[0,Math.ceil(modelo.umbral/50)*50]}/><Tooltip/>
        <Line dataKey="latencia" name="Latencia (ms)" dot={false} stroke="#075985"/>
        <ReferenceLine y={modelo.umbral} stroke="#ad6600" strokeDasharray="5 4"/>
      </LineChart></ResponsiveContainer></figure></details>
    </>}
    {resultado && <div className="rounded-xl bg-sky-50 p-4 space-y-3">
    {primero ? <><h3>Casos históricos similares</h3><ul>{resultado.map(r=><li key={r.fecha+r.incidente.id}>{r.fecha} · {r.incidente.id} · {r.texto} · Similitud {Math.round(100*r.score)} %</li>)}</ul>
    <p><strong>Causa propuesta</strong> — {primero.incidente.rootCause}</p><p><strong>Acción para revisar</strong> — {primero.incidente.resolution}</p>
    </>:<p>Sin antecedentes coincidentes para este incidente.</p>}</div>}
    {origen && !guardada && (draft ? <form className="grid gap-4 rounded-xl border p-4" onSubmit={e=>{e.preventDefault();void guardar()}}>
      <h3 className="font-bold">{draft.manual?'Redactar solución propia':'Editar sugerencia'} · {origen.id}</h3>
      <TextArea label="Causa probable" required maxLength={5000} disabled={guardando} value={draft.cause} onChange={e=>setDraft({...draft,cause:e.target.value})}/>
      <TextArea label="Acción recomendada" required maxLength={5000} disabled={guardando} value={draft.action} onChange={e=>setDraft({...draft,action:e.target.value})}/>
      <div className="flex flex-wrap gap-2"><Button disabled={guardando||!draft.cause.trim()||!draft.action.trim()}>Enviar a validación</Button>
      <Button type="button" variant="ghost" disabled={guardando} onClick={()=>setDraft(null)}>Cancelar</Button></div>
    </form> : <div className="flex flex-wrap gap-2">
      {primero && <><Button disabled={guardando} onClick={guardar}>Usar sugerencia</Button>
      <Button variant="secondary" disabled={guardando} onClick={()=>setDraft({cause:primero.incidente.rootCause,action:primero.incidente.resolution,manual:false})}>Editar sugerencia</Button></>}
      <Button variant={primero?'ghost':'primary'} disabled={guardando} onClick={()=>setDraft({cause:'',action:'',manual:true})}>Redactar solución propia</Button>
    </div>)}
    <p role="status">{mensaje}</p>{guardada && <Link className="underline" to="/admin/tarjetas">Revisar tarjetas</Link>}
  </section>
}
