import { useState } from 'react'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from 'recharts'
import { episodios, evaluarAnticipacion, pronosticar } from '../services/anticipacion'
import { Button } from '../components/Common'

const fecha=(s:string)=>new Date(s).toLocaleString('es-PE',{timeZone:'America/Lima',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
export function Anticipacion(){
  const [id,setId]=useState(episodios[0].id)
  const [pasos,setPasos]=useState(6)
  const caso=episodios.find(e=>e.id===id)!
  const lecturas=caso.lecturas.slice(0,pasos)
  const prediccion=pronosticar(lecturas)
  const resultados=episodios.map(e=>({...e,...evaluarAnticipacion(e)}))
  const acertadas=resultados.filter(r=>r.anticipacion!==null)
  const margenes=acertadas.map(r=>r.anticipacion!).sort((a,b)=>a-b)
  const mediana=margenes.length?(margenes[Math.floor((margenes.length-1)/2)]+margenes[Math.ceil((margenes.length-1)/2)])/2:0
  return <section className="admin-card space-y-4"><h2 className="card-title">Anticipación de fallos</h2>
    <p>Evaluación temporal con episodios de referencia. Se proyecta el cruce de 800 ms mediante regresión lineal sobre las seis últimas lecturas de cinco minutos. Se confirma una alerta tras dos proyecciones consecutivas con R² de al menos 0,8 y cruce esperado en los próximos 60 minutos.</p>
    <div className="grid gap-3 md:grid-cols-3">{[
      ['Fallos anticipados',acertadas.length+' de '+resultados.filter(r=>r.fallo).length],
      ['Precisión temporal',resultados.some(r=>r.alerta)?Math.round(100*acertadas.length/resultados.filter(r=>r.alerta).length)+' %':'Sin alertas'],
      ['Sensibilidad temporal',Math.round(100*acertadas.length/resultados.filter(r=>r.fallo).length)+' %'],
      ['Anticipación mediana',mediana+' min'],
      ['Alertas sin fallo asociado',String(resultados.filter(r=>r.alerta&&r.anticipacion===null).length)],
    ].map(([label,value])=><div className="rounded-xl bg-sky-50 p-4" key={label}><h3>{label}</h3><b className="text-2xl text-ocean">{value}</b></div>)}</div>
    <label className="block">Episodio histórico · hora de Perú (UTC−5)<select className="block border rounded-xl p-3 w-full" value={id} onChange={e=>{setId(e.target.value);setPasos(6)}}>{episodios.map(e=><option key={e.id} value={e.id}>{e.id} · {e.nombre}</option>)}</select></label>
    <ResponsiveContainer width="100%" height={240}><LineChart data={lecturas.map(l=>({...l,hora:fecha(l.fecha)}))}><XAxis dataKey="hora"/><YAxis domain={[0,'auto']}/><Tooltip/><Line dataKey="latencia" stroke="#075985" dot={false}/><ReferenceLine y={800} label="Umbral 800 ms" stroke="#a16207"/></LineChart></ResponsiveContainer>
    <div className="flex gap-3"><Button disabled={pasos>=caso.lecturas.length} onClick={()=>setPasos(n=>n+1)}>Avanzar 5 minutos</Button><Button variant="ghost" onClick={()=>setPasos(6)}>Reiniciar</Button></div>
    <p role="status">{prediccion?`Cruce previsto a las ${fecha(prediccion.cruce)}, dentro de ${prediccion.minutos.toFixed(1)} min. Ajuste R²: ${prediccion.r2.toFixed(2)}.`:'Las lecturas disponibles aún no sustentan una proyección dentro del horizonte.'}</p>
    <details><summary>Contrastar alertas con fallos</summary><div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Episodio</th><th>Alerta confirmada</th><th>Fallo etiquetado</th><th>Anticipación</th></tr></thead><tbody>{resultados.map(r=><tr key={r.id}><td>{r.id}</td><td>{r.alerta?fecha(r.alerta.fecha):'Sin alerta'}</td><td>{r.fallo?fecha(r.fallo):'Sin fallo'}</td><td>{r.anticipacion===null?'Sin anticipación medida':r.anticipacion+' min'}</td></tr>)}</tbody></table></div></details>
    <p className="text-sm text-slate-500">R² expresa el ajuste de la tendencia observada. La evaluación asocia cada alerta con el fallo del mismo episodio ocurrido en los siguientes 120 minutos. El horizonte de 60 minutos corresponde a la proyección de cruce del umbral. Los resultados temporales corresponden a estos seis episodios.</p></section>
}
