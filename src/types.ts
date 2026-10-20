export type PostStatus = 'draft' | 'published'
export type CardStatus = 'proposal' | 'review' | 'approved' | 'corrected' | 'rejected'
export type IncidentStatus = 'pending' | 'resolved'

export interface SiteSettings {
  brand: string
  heroEyebrow: string
  heroTitle: string
  heroSubtitle: string
  aboutTitle: string
  aboutBody: string
  projectTitle: string
  projectBody: string
  contactEmail: string
  heroImage: string
}

export interface BlogPost {
  id: string
  title: string
  slug: string
  excerpt: string
  category: string
  tags: string[]
  author: string
  coverImage: string
  content: string
  status: PostStatus
  createdAt: string
  updatedAt: string
  publishedAt?: string
  seeded?: boolean
}

export interface Category { id: string; name: string; postCount?: number }

export interface Incident {
  id: string
  module: string
  metricPattern: string
  logPattern: string
  httpCode: string
  symptom: string
  rootCause: string
  resolution: string
  resolutionMinutes: number
  status: IncidentStatus
  createdAt: string
  seeded?: boolean
}

export interface KnowledgeCard {
  id: string
  incidentId: string
  detectedPattern: string
  probableCause: string
  recommendedAction: string
  confidence: number
  similarCases: number
  status: CardStatus
  validator: string
  validatedAt?: string
  createdAt: string
  seeded?: boolean
}

export interface Alert {
  id: string
  level: 'info' | 'warning' | 'critical'
  title: string
  detail: string
  createdAt: string
  active: boolean
}

export interface ContactMessage {
  id: string
  name: string
  email: string
  message: string
  createdAt: string
}

export interface AppData {
  site: SiteSettings
  posts: BlogPost[]
  categories: Category[]
  incidents: Incident[]
  cards: KnowledgeCard[]
  alerts: Alert[]
  messages: ContactMessage[]
}

export interface RunbookEntry extends KnowledgeCard {
  incident?: Incident
}

export type CommentStatus = 'pending' | 'approved' | 'rejected'

export interface PublicComment {
  id: string
  authorName: string
  content: string
  createdAt: string
}

export interface BlogComment extends PublicComment {
  postId: string
  post?: { id: string; title: string; slug: string } | null
  readerId?: number | null
  authorEmail: string
  status: CommentStatus
  reviewedBy?: string | null
  reviewedAt?: string | null
}

export interface Reader {
  id: number
  name: string
  email: string
}
