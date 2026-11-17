// Datos demostrativos iniciales (adaptados del documento académico del proyecto GOCTA).
// Mantener sincronizado con el contenido histórico del frontend (src/data/seed.ts).
type SiteSettings = { brand: string; heroEyebrow: string; heroTitle: string; heroSubtitle: string; aboutTitle: string; aboutBody: string; projectTitle: string; projectBody: string; contactEmail: string; heroImage: string }
type Category = { id: string; name: string }
type BlogPost = { id: string; title: string; slug: string; excerpt: string; category: string; tags: string[]; author: string; coverImage: string; content: string; status: 'draft' | 'published'; createdAt: string; updatedAt: string; publishedAt?: string; seeded?: boolean }
type Incident = { id: string; module: string; metricPattern: string; logPattern: string; httpCode: string; symptom: string; rootCause: string; resolution: string; resolutionMinutes: number; status: 'pending' | 'resolved'; createdAt: string; seeded?: boolean }
type KnowledgeCard = { id: string; incidentId: string; detectedPattern: string; probableCause: string; recommendedAction: string; confidence: number; similarCases: number; status: 'proposal' | 'review' | 'approved' | 'corrected' | 'rejected'; validator: string; validatedAt?: string; createdAt: string; seeded?: boolean }
type Alert = { id: string; level: 'info' | 'warning' | 'critical'; title: string; detail: string; createdAt: string; active: boolean }

const now = '2026-10-01T10:00:00.000Z'

export const seedSite: SiteSettings = {
  brand: 'GOCTA',
  heroEyebrow: 'Salud digital · Conocimiento que permanece',
  heroTitle: 'Continuidad tecnológica para una atención que no se detiene',
  heroSubtitle: 'Una propuesta de Gestión del Conocimiento que transforma incidentes técnicos del sistema de citas en soluciones validadas, consultables y reutilizables.',
  aboutTitle: 'Tecnología al servicio de la atención ambulatoria',
  aboutBody: 'El Centro Médico GOCTA es una PYME del sector salud que brinda atención ambulatoria en distintas especialidades. Su Sistema de Gestión de Citas Médicas permite reservar por la web, administrar agendas, consultar listas de pacientes y enviar confirmaciones. La disponibilidad de este servicio digital es clave para conectar a pacientes, admisión y médicos.',
  projectTitle: 'Del incidente aislado a la memoria organizacional',
  projectBody: 'El SGC propuesto se integra sobre el SGCM sin modificarlo. Organiza los datos técnicos, recupera experiencias previas y somete cada solución a validación humana antes de incorporarla al runbook institucional.',
  contactEmail: 'contacto.demostrativo@gocta.local',
  heroImage: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1400&q=85',
}

export const seedCategories: Category[] = [
  'Gestión del Conocimiento', 'Transformación Digital', 'Inteligencia Artificial',
  'Sistemas de Información', 'Innovación en Salud', 'Tecnología',
].map((name, index) => ({ id: `cat-${index + 1}`, name }))

const post = (id: string, title: string, slug: string, category: string, excerpt: string, content: string, days: number): BlogPost => ({
  id, title, slug, category, excerpt, content, tags: [category, 'GOCTA'], author: 'Equipo del proyecto GOCTA',
  coverImage: [
    'https://images.unsplash.com/photo-1559757175-0eb30cd8c063?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1200&q=80',
  ][Number(id.split('-')[1]) - 1],
  status: 'published', createdAt: `2026-09-${String(days).padStart(2, '0')}T10:00:00.000Z`, updatedAt: now,
  publishedAt: `2026-09-${String(days).padStart(2, '0')}T10:00:00.000Z`, seeded: true,
})

export const seedPosts: BlogPost[] = [
  post('post-1', 'La importancia de la Gestión del Conocimiento en las organizaciones', 'importancia-gestion-conocimiento-organizaciones', 'Gestión del Conocimiento', 'Capturar una experiencia no basta: el conocimiento crea valor cuando una organización puede encontrarlo, validarlo y volver a aplicarlo.', `# La importancia de la Gestión del Conocimiento

La **Gestión del Conocimiento** identifica, captura, organiza, comparte y aplica lo que una organización aprende. Su valor aparece cuando ese conocimiento vuelve a la operación y mejora una decisión.

## De la memoria individual al activo institucional

En el contexto de GOCTA, una solución técnica que permanece únicamente en la memoria de una persona representa un riesgo. Si el incidente reaparece, el equipo debe redescubrir la respuesta.

| Situación | Riesgo | Respuesta del SGC |
| --- | --- | --- |
| Soluciones dispersas | Repetición del diagnóstico | Catálogo único |
| Experiencia tácita | Dependencia de especialistas | Tarjetas validadas |
| Rotación del equipo | Pérdida de conocimiento | Runbook institucional |

> El objetivo no es acumular documentos, sino conservar respuestas que puedan volver a utilizarse.

## Un ciclo vivo

1. Registrar el incidente.
2. Relacionarlo con sus señales técnicas.
3. Validar la causa y la acción aplicada.
4. Publicar el conocimiento aprobado.
5. Reutilizarlo y mejorarlo.

Este enfoque convierte cada problema resuelto en una oportunidad de aprendizaje organizacional.`, 5),
  post('post-2', 'Cómo la Inteligencia Artificial puede apoyar la detección de incidentes técnicos', 'ia-deteccion-incidentes-tecnicos', 'Inteligencia Artificial', 'Modelos interpretables pueden ayudar a reconocer patrones y recuperar casos similares, siempre bajo validación humana.', `# IA para apoyar, no sustituir, el criterio técnico

La propuesta académica combina dos técnicas ligeras e interpretables:

- **Isolation Forest** para detectar comportamientos atípicos en métricas.
- **TF-IDF y similitud de coseno** para recuperar incidentes descritos con lenguaje parecido.

## Flujo propuesto

Los modelos no ejecutan correcciones. Proponen una tarjeta con patrón, causa probable, acción recomendada, confianza y casos similares. Después, una persona responsable decide si la aprueba, corrige o rechaza.

\`\`\`text
telemetría → anomalía → casos similares → tarjeta → validación humana
\`\`\`

Esta demo reproduce el flujo con datos locales; **no ejecuta modelos de Machine Learning ni monitorea servidores reales**.`, 12),
  post('post-3', 'El modelo SECI y la transformación del conocimiento tácito en explícito', 'modelo-seci-conocimiento-tacito-explicito', 'Gestión del Conocimiento', 'SECI explica cómo la experiencia individual puede convertirse en una memoria compartida y volver a la práctica.', `# El modelo SECI aplicado a GOCTA

El modelo SECI describe una espiral de creación del conocimiento:

## Socialización

El equipo comparte experiencias sobre incidentes y señales observadas.

## Externalización

La experiencia se expresa como causa, patrón y acción de resolución.

## Combinación

Las soluciones se relacionan con métricas, logs e incidentes históricos.

## Internalización

Una persona consulta el runbook, aplica una solución validada y la incorpora a su propia experiencia.

El ciclo se repite cada vez que una solución se valida, reutiliza y mejora.`, 19),
  post('post-4', 'Transformación digital y continuidad operativa de los sistemas de salud', 'transformacion-digital-continuidad-salud', 'Innovación en Salud', 'Digitalizar la atención también exige conservar la capacidad de responder cuando la tecnología falla.', `# Transformación digital con continuidad

El SGCM conecta pacientes, personal de admisión y médicos. Por eso, una interrupción técnica tiene un efecto operativo inmediato: reservas detenidas, confirmaciones que no llegan y equipos que deben esperar.

## La capa de conocimiento

El SGC no reemplaza al sistema de citas. Añade una capa que permite comprender **por qué ocurre** un incidente y **qué acción fue efectiva**.

- Preserva soluciones técnicas.
- Reduce la dependencia de una sola persona.
- Facilita la incorporación de integrantes nuevos.
- Apoya una respuesta preventiva cuando existe una señal previa.

La continuidad no depende solo de infraestructura: también depende de que el conocimiento adecuado esté disponible en el momento necesario.`, 26),
]

const incidentRows: Array<Omit<Incident, 'createdAt' | 'status' | 'seeded'>> = [
  { id: 'INC-01', module: 'base_datos', metricPattern: 'CPU > 85 % durante 15 min y conexiones BD > 150', logPattern: 'WARNING timeout conexión BD', httpCode: '504', symptom: 'Sistema lento o caído en hora pico', rootCause: 'Sobrecarga de CPU y conexiones simultáneas', resolution: 'Reinicio y optimización de consultas', resolutionMinutes: 45 },
  { id: 'INC-02', module: 'notificaciones', metricPattern: 'Latencia API externa > 5000 ms', logPattern: 'ERROR fallo envío SMS/email', httpCode: '502', symptom: 'Pacientes sin confirmación de cita', rootCause: 'Falla de API externa de SMS o correo', resolution: 'Reintento automático o proveedor de respaldo', resolutionMinutes: 20 },
  { id: 'INC-03', module: 'citas', metricPattern: 'Conexiones BD > 150 y latencia API > 2000 ms', logPattern: 'WARNING bloqueo de tabla citas', httpCode: '500', symptom: 'Lentitud al agendar en hora pico', rootCause: 'Bloqueo de tablas por escrituras simultáneas', resolution: 'Optimización de transacciones e índices', resolutionMinutes: 60 },
  { id: 'INC-04', module: 'autenticacion', metricPattern: 'Sin patrón numérico previo', logPattern: 'ERROR certificado SSL inválido', httpCode: '—', symptom: 'Sitio inaccesible o marcado como no seguro', rootCause: 'Certificado SSL vencido', resolution: 'Renovación y automatización con certbot', resolutionMinutes: 90 },
  { id: 'INC-05', module: 'infraestructura', metricPattern: 'Memoria RAM creciente durante más de 72 h', logPattern: 'WARNING uso de memoria alto', httpCode: '500', symptom: 'Sistema deja de responder tras varios días', rootCause: 'Fuga de memoria progresiva', resolution: 'Reinicio programado y revisión de código', resolutionMinutes: 30 },
  { id: 'INC-06', module: 'infraestructura', metricPattern: 'Uso de disco > 90 %', logPattern: 'ERROR espacio insuficiente', httpCode: '500', symptom: 'Errores intermitentes de espacio', rootCause: 'Disco lleno por logs sin rotación', resolution: 'Liberación de espacio y rotación de logs', resolutionMinutes: 25 },
  { id: 'INC-07', module: 'infraestructura', metricPattern: 'Caída abrupta de todas las métricas', logPattern: 'Ausencia total de logs', httpCode: '—', symptom: 'Caída súbita sin causa aparente', rootCause: 'Reinicio no programado del VPS', resolution: 'Verificación del estado del hosting', resolutionMinutes: 40 },
]

export const seedIncidents: Incident[] = incidentRows.map((item, index) => ({ ...item, status: index === 6 ? 'pending' : 'resolved', createdAt: now, seeded: true }))

export const seedCards: KnowledgeCard[] = seedIncidents.slice(0, 5).map((incident, index) => ({
  id: `TC-${String(index + 1).padStart(2, '0')}`, incidentId: incident.id, detectedPattern: incident.metricPattern,
  probableCause: incident.rootCause, recommendedAction: incident.resolution,
  confidence: [0.91, 0.84, 0.68, 0.97, 0.88][index], similarCases: [2, 4, 1, 2, 3][index],
  status: index < 3 ? 'approved' : index === 3 ? 'review' : 'proposal',
  validator: index < 3 ? 'Responsable técnico' : '', validatedAt: index < 3 ? now : undefined,
  createdAt: now, seeded: true,
}))

export const seedAlerts: Alert[] = [
  { id: 'alert-1', level: 'warning', title: 'Tendencia de memoria', detail: 'INC-05: revisar el crecimiento sostenido de memoria y consultar la resolución documentada.', createdAt: now, active: true },
  { id: 'alert-2', level: 'info', title: 'Tarjeta pendiente de revisión', detail: 'TC-04 requiere decisión del responsable técnico.', createdAt: now, active: true },
]
