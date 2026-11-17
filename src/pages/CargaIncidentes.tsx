import { useState } from 'react'
import { api } from '../services/api'
import { useData } from '../context/DataContext'
import { Button } from '../components/Common'
import { entrenar } from '../services/laboratorio'

const ejemplo = [{id:'INC-CARGA-01',module:'notificaciones',metricPattern:'Latencia elevada',logPattern:'Timeout SMS',httpCode:'502',symptom:'Confirmación pendiente',rootCause:'Proveedor temporalmente indisponible',resolution:'Reintentar el envío',resolutionMinutes:20,status:'RESOLVED'}]

export function CargaIncidentes() {
  const {reloadAdmin,incidents} = useData()
  function descargar() {
    const rows = entrenar(incidents).registros.map(({fecha,incidente,texto,latencia})=>({...incidente,id:'HIST-'+fecha,createdAt:fecha+'T12:00:00Z',symptom:texto,metricPattern:incidente.metricPattern+' · Latencia: '+latencia+' ms',status:'RESOLVED'}))
    const url=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}))
    const link=document.createElement('a'); link.href=url;link.download='historico-sgcm-2021-2025.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  const [rows,setRows] = useState<unknown[]>([])
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  async function importar() {
    setBusy(true)
    try {
      const result = await api.importIncidents(rows)
      setMessage(`Carga completada. Incorporados: ${result.inserted}. Ya existentes: ${result.skipped}.`)
      setRows([])
      await reloadAdmin()
    } catch(e) {setMessage(e instanceof Error ? e.message : 'Error de importación')}
    finally {setBusy(false)}
  }
  return <section className="admin-card space-y-5"><h2 className="card-title">Carga masiva de incidentes</h2>
    <p>Importa hasta 1 000 registros del catálogo en formato JSON. Cada incidente se identifica por su código. Los códigos existentes conservan su contenido.</p>
    <a className="text-ocean underline" download="plantilla-incidentes.json" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(ejemplo,null,2))}>Descargar plantilla JSON</a>
    <Button disabled={!incidents.length} onClick={descargar}>Descargar histórico completo · 261 registros</Button>
    <label className="block">Archivo de incidentes<input className="block mt-2" type="file" accept=".json" disabled={busy} onChange={async e=>{
      const file=e.target.files?.[0];setRows([]);setMessage('');if(!file)return
      setBusy(true)
      try {
        if(file.size>4000000)throw Error('El archivo supera 4 MB.')
        const data:unknown=JSON.parse(await file.text())
        if(!Array.isArray(data)||!data.length||data.length>1000)throw Error('Incluye entre 1 y 1 000 registros.')
        setRows(data);setMessage(`${data.length} registros listos para validar e importar.`)
      }catch(err){setMessage(err instanceof Error?err.message:'Archivo inválido')}
      finally{setBusy(false)}
    }}/></label><Button disabled={busy||!rows.length} onClick={importar}>Importar al catálogo</Button><p role="status">{message}</p></section>
}
