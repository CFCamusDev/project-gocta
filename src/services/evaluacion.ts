import type { Incident } from '../types'
import { entrenar } from './laboratorio'

// Consultas redactadas por separado de los tickets usados para construir el índice.
const consultas = [
  ['INC-01','La web se queda lenta en hora pico'],['INC-01','Timeout de conexión a la BD'],
  ['INC-02','Nunca llegó el SMS de confirmación'],['INC-02','Correo de confirmación pendiente'],
  ['INC-03','Se congela al agendar una cita'],['INC-03','Bloqueo cuando admisión registra citas'],
  ['INC-04','El navegador avisa que el sitio no es seguro'],['INC-04','El certificado dejó de ser válido'],
  ['INC-05','El consumo de memoria sigue subiendo'],['INC-05','La aplicación se cuelga después de varios días'],
  ['INC-06','No queda espacio para escribir logs'],['INC-06','Almacenamiento del servidor lleno'],
  ['INC-07','El hosting reinició el servidor'],['INC-07','Desaparecieron todos los logs de golpe'],
]

// Ventanas independientes del histórico. La etiqueta indica si ocurrió un fallo
// después de la lectura. Incluyen picos benignos y fallos sin latencia elevada.
const ventanas: [number,boolean][] = [
  [155,false],[202,false],[270,false],[315,false],[220,false],[193,false],
  [240,true],[350,true],[610,true],[420,true],[280,true],[1250,true],
]

export function evaluar(incidentes:Incident[]) {
  const catalogo=incidentes.filter(i=>i.status==='resolved')
  if (!catalogo.length) return null
  const modelo=entrenar(catalogo)
  let vp=0,fp=0,fn=0,vn=0
  for(const [latencia,fallo] of ventanas){
    if(latencia>modelo.umbral){if(fallo)vp++;else fp++}
    else if(fallo)fn++
    else vn++
  }
  const pruebas=consultas.filter(([id])=>catalogo.some(i=>i.id===id)).map(([id,texto])=>{
    const candidatos=modelo.buscar(texto)
    return {id,texto,primero:candidatos[0]?.incidente.id,similitud:candidatos[0]?.score??0,top3:candidatos.some(r=>r.incidente.id===id)}
  })
  return {vp,fp,fn,vn,umbral:modelo.umbral,pruebas}
}

export function intervaloWilson(aciertos:number,total:number) {
  if(!total)return 'Sin datos'
  const p=aciertos/total,z=1.96,d=1+z*z/total
  const centro=(p+z*z/(2*total))/d
  const margen=z*Math.sqrt(p*(1-p)/total+z*z/(4*total*total))/d
  return [centro-margen,centro+margen].map(v=>Math.round(v*100)+' %').join(' – ')
}
