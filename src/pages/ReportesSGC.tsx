import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { toast } from 'sonner'
import { useData } from '../context/DataContext'
import { Button } from '../components/Common'

const estados = {proposal:'Propuesta',review:'En revisión',corrected:'Corregida',approved:'Aprobada',rejected:'Rechazada'}
type Tabla = (string | number)[][]

export function ReportesSGC() {
  const {incidents,cards,alerts,adminLoading,adminError} = useData()
  const [busy,setBusy] = useState(false)
  const documentos = new Set(cards.filter(c=>c.status==='approved').map(c=>c.incidentId))
  const porModulo = [...new Set(incidents.map(i=>i.module))].sort().map(module=>{
    const grupo=incidents.filter(i=>i.module===module)
    const cerrados=grupo.filter(i=>i.status==='resolved')
    return {module,total:grupo.length,documentados:grupo.filter(i=>documentos.has(i.id)).length,
      promedio:cerrados.length ? Math.round(cerrados.reduce((s,i)=>s+i.resolutionMinutes,0)/cerrados.length*10)/10 : null}
  })
  async function exportar(formato:'PDF'|'Excel') {
    setBusy(true)
    try {
      const fecha=new Date()
      const nombre='GOCTA-SGC-'+fecha.toISOString().slice(0,10)
      const resumen:Tabla=[['Indicador','Valor'],['Incidentes registrados',incidents.length],['Incidentes resueltos',incidents.filter(i=>i.status==='resolved').length],['Incidentes con solución aprobada',documentos.size],['Tarjetas registradas',cards.length],['Tarjetas por validar',cards.filter(c=>!['approved','rejected'].includes(c.status)).length],['Alertas activas',alerts.filter(a=>a.active).length]]
      const modulos:Tabla=[['Módulo','Incidentes','Con solución aprobada','Resolución media (min)'],...porModulo.map(m=>[m.module,m.total,m.documentados,m.promedio??'Sin resueltos'])]
      if(formato==='PDF'){
        const [{jsPDF},{autoTable}]=await Promise.all([import('jspdf'),import('jspdf-autotable')])
        const pdf=new jsPDF()
        pdf.setTextColor('#102a43');pdf.setFontSize(20);pdf.text('GOCTA | Gestión del conocimiento',14,21)
        pdf.setFontSize(11);pdf.text('Reporte del catálogo al '+fecha.toLocaleString('es-PE'),14,31)
        for(const [index,tabla] of [resumen,modulos].entries()){
          autoTable(pdf,{startY:index===0?40:undefined,head:[tabla[0]],body:tabla.slice(1),headStyles:{fillColor:'#075985'},margin:{bottom:18}})
        }
        for(let p=1;p<=pdf.getNumberOfPages();p++){pdf.setPage(p);pdf.setFontSize(9);pdf.text('SGC · Página '+p,14,288)}
        pdf.save(nombre+'.pdf')
      }else{
        const {default:write}=await import('write-excel-file')
        const detalle:Tabla=[['Código','Módulo','Síntoma','Estado','Resolución (min)','Causa','Acción'],...incidents.map(i=>[i.id,i.module,i.symptom,i.status==='resolved'?'Resuelto':'Pendiente',i.resolutionMinutes,i.rootCause,i.resolution])]
        const tarjetas:Tabla=[['Tarjeta','Incidente','Estado','Causa','Acción','Responsable'],...cards.map(c=>[c.id,c.incidentId,estados[c.status],c.probableCause,c.recommendedAction,c.validator])]
        const tablas=[resumen,modulos,detalle,tarjetas]
        const hojas=tablas.map(t=>t.map((row,i)=>row.map(v=>({...typeof v==='number'?{type:Number,value:v}:{type:String,value:v},...(i===0?{fontWeight:'bold' as const,backgroundColor:'#075985',color:'#FFFFFF'}:{})}))))
        await write(hojas,{sheets:['Resumen','Módulos','Incidentes','Tarjetas'],columns:tablas.map(t=>t[0].map((_,i)=>({width:Math.min(60,Math.max(14,...t.slice(0,100).map(r=>String(r[i]).length+2)))}))),fileName:nombre+'.xlsx'})
      }
    }catch{toast.error('No se pudo generar el reporte. Intenta nuevamente.')}finally{setBusy(false)}
  }
  return <section className="space-y-6"><div className="admin-card flex flex-wrap items-center justify-between gap-4"><div><h2 className="card-title">Reportes del SGC</h2><p className="text-sm text-slate-600">Resumen por módulo en PDF o detalle de incidentes y tarjetas en Excel.</p></div><div className="flex gap-2">{(['PDF','Excel'] as const).map(f=><Button key={f} disabled={busy||adminLoading||!!adminError} onClick={()=>exportar(f)}>Descargar {f}</Button>)}</div></div>
    <div className="grid gap-6 lg:grid-cols-2">{(['promedio','documentados'] as const).map(k=><article className="admin-card min-w-0" key={k}><h2 className="card-title">{k==='promedio'?'Tiempo medio de resolución por módulo':'Incidentes con solución aprobada por módulo'}</h2><p className="text-sm text-slate-500">{k==='promedio'?'Minutos por incidente resuelto':'Cada incidente cuenta una vez, aunque tenga varias tarjetas aprobadas.'}</p>
    {porModulo.length?<ResponsiveContainer width="100%" height={250}><BarChart data={porModulo}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="module" fontSize={10}/><YAxis allowDecimals={k==='promedio'}/><Tooltip/><Bar dataKey={k} name={k==='promedio'?'Minutos':'Incidentes documentados'} fill={k==='promedio'?'#075985':'#0f766e'}/></BarChart></ResponsiveContainer>:<p className="py-8">Sin incidentes registrados.</p>}</article>)}</div></section>
}
