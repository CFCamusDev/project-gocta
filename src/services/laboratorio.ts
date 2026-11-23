import type { Incident } from '../types'

// Una lectura de latencia y un ticket sintéticos por semana durante cinco años.
export function entrenar(catalogo: Incident[]) {
  const bases = catalogo.filter(i => /^INC-0[1-7]$/.test(i.id))
  const casos = (bases.length ? bases : catalogo).slice().sort((a,b) => a.id.localeCompare(b.id))
  if (!casos.length) throw new Error('Se necesita al menos un incidente del catálogo INC-01 a INC-07.')
  const registros = Array.from({length: 261}, (_, n) => {
    const incidente = casos[n % casos.length]
    const fecha = new Date(Date.UTC(2021,0,4 + n*7)).toISOString().slice(0,10)
    const texto = [incidente.symptom, n%2 ? incidente.logPattern : incidente.module].join(' ')
    return {fecha, incidente, texto, latencia: 150 + (n*43 % 101)}
  })
  const tokens = (s:string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9]+/g)?.filter(w => w.length > 2 && !['los','las','por','del','una','con'].includes(w)) ?? []
  const documentos = [...registros,...catalogo.filter(i=>!casos.includes(i)&&!registros.some(r=>i.id==='HIST-'+r.fecha)).map(incidente=>({incidente,fecha:incidente.createdAt.slice(0,10),texto:incidente.symptom+' '+incidente.logPattern}))]
  const frecuencia = new Map<string,number>()
  for (const r of documentos) for (const t of new Set(tokens(r.texto))) frecuencia.set(t,(frecuencia.get(t) ?? 0)+1)
  function vector(s:string) {
    const v = new Map<string,number>()
    for (const t of tokens(s)) v.set(t,(v.get(t) ?? 0)+1)
    for (const [t,count] of v) v.set(t,count*(1+Math.log((1+documentos.length)/(1+(frecuencia.get(t) ?? 0)))))
    return v
  }
  const norma = (v:Map<string,number>) => Math.hypot(...v.values())
  const indice = documentos.map(r => ({...r,v:vector(r.texto)}))
  const media = registros.reduce((s,r) => s+r.latencia,0)/registros.length
  const sigma = Math.sqrt(registros.reduce((s,r) => s+(r.latencia-media)**2,0)/registros.length)
  return {registros, umbral:media+3*sigma, buscar(texto:string) {
    const q = vector(texto)
    const vistos = new Set<string>()
    return indice.map(({v,...r}) => ({...r, score:[...q].reduce((s,[t,w]) => s+w*(v.get(t) ?? 0),0)/(norma(q)*norma(v)||1)}))
      .filter(r => r.score>0).sort((a,b) => b.score-a.score || b.fecha.localeCompare(a.fecha))
      .filter(r => {
        const key=r.incidente.module+'|'+r.incidente.rootCause
        if(vistos.has(key))return false
        vistos.add(key);return true
      }).slice(0,3)
  }}
}
