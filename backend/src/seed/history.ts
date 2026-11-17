import type { PrismaClient } from '@prisma/client'
import { seedIncidents } from './data'

export async function seedHistory(prisma:PrismaClient) {
  const key='sgcm-history-2021-2025-v1'
  await prisma.$transaction(async tx=>{
    if(await tx.seedState.findUnique({where:{key}}))return
    const rows=Array.from({length:261},(_,n)=>{
      const incident=seedIncidents[n%seedIncidents.length]
      const date=new Date(Date.UTC(2021,0,4+n*7))
      return {id:'HIST-'+date.toISOString().slice(0,10),module:incident.module,
        metricPattern:incident.metricPattern+' · Latencia: '+(150+n*43%101)+' ms',
        logPattern:incident.logPattern,httpCode:incident.httpCode,
        symptom:[incident.symptom,n%2?incident.logPattern:incident.module].join(' '),
        rootCause:incident.rootCause,resolution:incident.resolution,
        resolutionMinutes:incident.resolutionMinutes,status:'RESOLVED' as const,createdAt:date}
    })
    await tx.incident.createMany({data:rows,skipDuplicates:true})
    await tx.seedState.create({data:{key}})
  },{timeout:30000})
}
