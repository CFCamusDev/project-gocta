export interface Lectura { fecha:string; latencia:number }
export interface Episodio { id:string; nombre:string; lecturas:Lectura[]; fallo:string|null }

// Serie independiente de la preparación del catálogo; incluye controles sin fallo.
export const episodios: Episodio[] = [
  {id:'TEMP-01',nombre:'Degradación gradual',pendiente:8,falloMin:100},
  {id:'TEMP-02',nombre:'Degradación rápida',pendiente:12,falloMin:75},
  {id:'TEMP-03',nombre:'Pico transitorio',pendiente:0,falloMin:null},
  {id:'TEMP-04',nombre:'Servicio estable',pendiente:0,falloMin:null},
  {id:'TEMP-05',nombre:'Interrupción abrupta',pendiente:0,falloMin:90},
  {id:'TEMP-06',nombre:'Degradación moderada',pendiente:6,falloMin:120},
].map((s,i)=>{
  const inicio=Date.UTC(2025,10,i+1,8)
  return {id:s.id,nombre:s.nombre,fallo:s.falloMin===null?null:new Date(inicio+s.falloMin*60000).toISOString(),
    lecturas:Array.from({length:Math.floor((s.falloMin??120)/5)},(_,n)=>({
      fecha:new Date(inicio+n*5*60000).toISOString(),
      latencia:180+s.pendiente*n*5+(s.id==='TEMP-03'&&n===8?650:0),
    }))}
})

// Ajuste lineal por mínimos cuadrados usando únicamente las seis últimas lecturas.
export function pronosticar(lecturas:Lectura[],umbral=800,horizonte=60) {
  if(lecturas.length<6)return null
  const ventana=lecturas.slice(-6)
  const inicio=Date.parse(ventana[0].fecha)
  const xs=ventana.map(l=>(Date.parse(l.fecha)-inicio)/60000)
  const ys=ventana.map(l=>l.latencia)
  const mx=xs.reduce((s,x)=>s+x,0)/6,my=ys.reduce((s,y)=>s+y,0)/6
  const pendiente=xs.reduce((s,x,i)=>s+(x-mx)*(ys[i]-my),0)/xs.reduce((s,x)=>s+(x-mx)**2,0)
  if(pendiente<=0)return null
  const estimado=my+pendiente*(xs[5]-mx)
  const minutos=(umbral-estimado)/pendiente
  if(minutos<=0||minutos>horizonte)return null
  const total=ys.reduce((s,y)=>s+(y-my)**2,0)
  const residual=ys.reduce((s,y,i)=>s+(y-(my+pendiente*(xs[i]-mx)))**2,0)
  return {fecha:ventana[5].fecha,minutos,pendiente,r2:total?Math.max(0,1-residual/total):0,
    cruce:new Date(Date.parse(ventana[5].fecha)+minutos*60000).toISOString()}
}

export function evaluarAnticipacion(episodio:Episodio) {
  for(let n=6;n<episodio.lecturas.length;n++){
    const previa=pronosticar(episodio.lecturas.slice(0,n))
    const actual=pronosticar(episodio.lecturas.slice(0,n+1))
    if(previa&&actual&&previa.r2>=0.8&&actual.r2>=0.8){
      const margen=episodio.fallo?(Date.parse(episodio.fallo)-Date.parse(actual.fecha))/60000:null
      return {alerta:actual,anticipacion:margen&&margen>0&&margen<=120?margen:null}
    }
  }
  return {alerta:null,anticipacion:null}
}
