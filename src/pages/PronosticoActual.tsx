import { useMemo, useState } from 'react'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from 'recharts'
import { Button } from '../components/Common'

const fecha=(t:number)=>new Date(t).toLocaleString('es-PE',{timeZone:'America/Lima',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const horaPeru=(t:number)=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:'America/Lima',hour:'2-digit',hourCycle:'h23'}).format(t))

export function PronosticoActual(){
  const [ahora,setAhora]=useState(()=>Date.now())
  const [horizonte,setHorizonte]=useState(120)
  const [pendiente,setPendiente]=useState(4)
  // Referencia reproducible; el escenario de tendencia es elegido por el usuario.
  const historico=useMemo(()=>Array.from({length:100},(_,i)=>{
    const fecha=ahora-(180-i*1.8)*86400000
    const hora=horaPeru(fecha)
    return {fecha,latencia:180+(hora>=8&&hora<=12?120:hora>=17&&hora<=20?70:0)+(i*17%35)}
  }),[ahora])
  const puntos=Array.from({length:horizonte/5+1},(_,i)=>{
    const t=ahora+i*5*60000,h=horaPeru(t)
    const cercanos=historico.filter(r=>horaPeru(r.fecha)===h)
    const grupo=cercanos.length?cercanos:historico
    const base=grupo.reduce((s,r)=>s+r.latencia,0)/grupo.length
    return {fecha:t,etiqueta:fecha(t),proyeccion:Math.round(base+pendiente*i*5),registros:grupo.length}
  })
  const cruce=puntos.find(p=>p.proyeccion>=800)
  return <section className="admin-card space-y-4"><h2 className="card-title">Pronóstico desde la hora actual</h2>
    <p>Escenario proyectado a partir de 100 lecturas de referencia distribuidas en los últimos 180 días. Se usa el promedio de la misma hora de Perú y una tendencia seleccionada. La hora inicial corresponde al momento de generar el pronóstico.</p>
    <div className="grid gap-4 md:grid-cols-2"><label>Horizonte<select className="block w-full border rounded-xl p-3" value={horizonte} onChange={e=>setHorizonte(Number(e.target.value))}><option value={60}>Próxima hora</option><option value={120}>Próximas dos horas</option></select></label>
    <label>Tendencia del escenario<select className="block w-full border rounded-xl p-3" value={pendiente} onChange={e=>setPendiente(Number(e.target.value))}><option value={0}>Estable</option><option value={4}>Degradación gradual · 4 ms/min</option><option value={8}>Degradación rápida · 8 ms/min</option></select></label></div>
    <Button onClick={()=>setAhora(Date.now())}>Generar pronóstico con la hora actual</Button>
    <p>Generado el {fecha(ahora)} · America/Lima (UTC−5). Horizonte hasta {fecha(ahora+horizonte*60000)}.</p>
    <ResponsiveContainer width="100%" height={260}><LineChart data={puntos}><XAxis dataKey="etiqueta" fontSize={10} minTickGap={80}/><YAxis domain={[0,'auto']}/><Tooltip/><ReferenceLine y={800} stroke="#a16207" label="Umbral 800 ms"/><Line dataKey="proyeccion" name="Latencia proyectada (ms)" stroke="#075985" dot={false}/></LineChart></ResponsiveContainer>
    <p role="status">{cruce?`El escenario cruza 800 ms aproximadamente el ${fecha(cruce.fecha)}, dentro de ${Math.round((cruce.fecha-ahora)/60000)} minutos.`:'El escenario mantiene la latencia por debajo de 800 ms durante el horizonte elegido.'}</p>
    <details><summary>Consultar base y método</summary><p>La estimación suma al promedio histórico de cada hora la tendencia multiplicada por los minutos transcurridos. Las lecturas de referencia y la tendencia elegida sustentan este escenario. Para un pronóstico operativo deben sustituirse por lecturas observadas y una pendiente estimada de mediciones recientes.</p><p>Período de referencia desde {fecha(historico[0].fecha)} hasta {fecha(historico[99].fecha)}.</p></details>
  </section>
}
