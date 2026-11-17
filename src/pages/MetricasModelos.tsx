import { useMemo } from 'react'
import { useData } from '../context/DataContext'
import { evaluar, intervaloWilson } from '../services/evaluacion'

const porcentaje=(n:number,d:number)=>d?(100*n/d).toLocaleString('es-PE',{maximumFractionDigits:1})+' %':'Sin datos'
function Indicador({titulo,valor,detalle}:{titulo:string;valor:string;detalle:string}){
  return <div className="rounded-xl bg-slate-50 p-4"><h4 className="text-sm font-semibold">{titulo}</h4><p className="text-2xl font-bold text-ocean">{valor}</p><small>{detalle}</small></div>
}
export function MetricasModelos(){
  const {incidents}=useData()
  const datos=useMemo(()=>evaluar(incidents),[incidents])
  if(!datos)return <section className="admin-card"><h2 className="card-title">Evaluación de modelos</h2><p>Se requieren antecedentes resueltos para evaluar.</p></section>
  const {vp,fp,fn,vn,umbral,pruebas}=datos
  const n=pruebas.length,uno=pruebas.filter(p=>p.primero===p.id).length,tres=pruebas.filter(p=>p.top3).length
  return <section className="admin-card space-y-5"><h2 className="card-title">Evaluación de modelos</h2>
    <p>Prueba de referencia con escenarios etiquetados. Los resultados describen este conjunto de prueba. La precisión en operación requiere registrar alertas y contrastarlas con fallos posteriores.</p>
    <h3 className="font-bold">Detección por latencia</h3><p>Se emite una alerta cuando la lectura supera {umbral.toFixed(1)} ms. En 12 ventanas de prueba hubo {vp} alertas acertadas, {fp} falsas alarmas, {fn} fallos sin alerta y {vn} ventanas normales sin alerta.</p>
    <div className="grid gap-3 md:grid-cols-3"><Indicador titulo="Precisión de las alertas" valor={porcentaje(vp,vp+fp)} detalle={`Fallos entre las alertas emitidas · IC 95 % de Wilson: ${intervaloWilson(vp,vp+fp)}`}/>
    <Indicador titulo="Sensibilidad" valor={porcentaje(vp,vp+fn)} detalle="Proporción de fallos que generaron alerta"/>
    <Indicador titulo="F1" valor={porcentaje(2*vp,2*vp+fp+fn)} detalle="Media armónica de precisión y sensibilidad"/></div>
    <h3 className="font-bold">Recuperación de antecedentes · PNL</h3><p>{n} de 14 consultas de referencia tienen su incidente esperado en el catálogo resuelto. Se compara ese código con las tres primeras sugerencias del buscador.</p>
    <div className="grid gap-3 md:grid-cols-3"><Indicador titulo="Acierto en primera posición" valor={porcentaje(uno,n)} detalle={`${uno} de ${n} consultas · IC 95 % de Wilson: ${intervaloWilson(uno,n)}`}/>
    <Indicador titulo="Acierto entre las tres primeras" valor={porcentaje(tres,n)} detalle={`${tres} consultas recuperaron el código esperado`}/>
    <Indicador titulo="Similitud media de la primera sugerencia" valor={porcentaje(pruebas.reduce((s,p)=>s+p.similitud,0),n)} detalle="Afinidad del texto según coseno. Una similitud alta puede acompañar una sugerencia incorrecta."/></div>
    <details><summary className="cursor-pointer text-ocean">Revisar consultas y resultados</summary><div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Consulta</th><th>Esperado</th><th>Primera sugerencia</th><th>Similitud</th></tr></thead><tbody>{pruebas.map(p=><tr key={p.texto}><td>{p.texto}</td><td>{p.id}</td><td>{p.primero??'Sin coincidencias'}</td><td>{porcentaje(p.similitud,1)}</td></tr>)}</tbody></table></div></details>
    <p className="text-sm text-slate-600">El intervalo expresa la incertidumbre del porcentaje en una muestra pequeña. Para medir minutos de anticipación hacen falta horas de alerta y de fallo emparejadas.</p></section>
}
