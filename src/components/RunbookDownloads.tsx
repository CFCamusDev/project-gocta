import { useState } from 'react'
import { toast } from 'sonner'
import type { RunbookEntry } from '../types'
import { Button } from './Common'

const headers = ['Tarjeta','Incidente','Módulo','Síntoma','Patrón detectado','Causa validada','Acción recomendada','Responsable','Fecha de validación']

export function RunbookDownloads({entries,disabled}:{entries:RunbookEntry[];disabled:boolean}) {
  const [busy,setBusy] = useState(false)
  const approved = entries.filter(entry=>entry.status==='approved')
  async function download(format:'PDF'|'Excel') {
    setBusy(true)
    try {
      const now = new Date()
      const name = 'GOCTA-Runbook-'+now.toLocaleDateString('sv-SE',{timeZone:'America/Lima'})
      const rows = approved.map(c=>[c.id,c.incidentId,c.incident?.module??'',c.incident?.symptom??'',c.detectedPattern,c.probableCause,c.recommendedAction,c.validator,c.validatedAt??''])
      if(format==='PDF') {
        const [{jsPDF},{autoTable}] = await Promise.all([import('jspdf'),import('jspdf-autotable')])
        const pdf = new jsPDF()
        rows.forEach((row,index)=>{
          if(index) pdf.addPage()
          pdf.setFontSize(18); pdf.text('GOCTA | Runbook de soluciones aprobadas',14,22)
          pdf.setFontSize(10); pdf.text('Ficha '+(index+1)+' de '+rows.length+'   |   '+row[0]+'   |   '+name.slice(-10),14,32)
          autoTable(pdf,{startY:39,head:[['Campo','Conocimiento validado']],body:headers.map((label,i)=>[label,row[i]||'Sin registro']),columnStyles:{0:{cellWidth:46}},headStyles:{fillColor:'#075985'},styles:{overflow:'linebreak',cellPadding:3}})
        })
        pdf.save(name+'.pdf')
      } else {
        const {default:write} = await import('write-excel-file')
        const sheet = [headers,...rows].map((row,i)=>row.map(value=>({type:String,value,...(i===0?{fontWeight:'bold' as const,color:'#FFFFFF',backgroundColor:'#075985'}:{wrap:true})})))
        await write(sheet,{sheet:'Soluciones aprobadas',columns:[22,18,22,45,65,48,65,26,28].map(width=>({width})),stickyRowsCount:1,fileName:name+'.xlsx'})
      }
    }catch{toast.error('No se pudo descargar el runbook. Intenta nuevamente.')}finally{setBusy(false)}
  }
  return <div className="admin-card flex flex-wrap items-center justify-between gap-4"><div><h2 className="card-title">Descargar runbook</h2><p className="text-sm text-slate-600">Se incluyen las soluciones aprobadas que coinciden con la búsqueda y el módulo seleccionados.</p></div>
    <div className="flex gap-2">{(['PDF','Excel'] as const).map(f=><Button key={f} disabled={disabled||busy||!approved.length} onClick={()=>download(f)}>Descargar {f}</Button>)}</div></div>
}
