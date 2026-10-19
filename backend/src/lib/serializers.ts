import type { Alert, Category, Incident, KnowledgeCard, Post } from '@prisma/client'

export const toTags = (value: unknown): string[] => Array.isArray(value) ? value.filter((t): t is string => typeof t === 'string') : []

export const serializePost = (post: Post & { category: Category }) => ({
  id: post.id,
  title: post.title,
  slug: post.slug,
  excerpt: post.excerpt,
  categoryId: post.categoryId,
  category: post.category.name,
  tags: toTags(post.tags),
  author: post.author,
  coverImage: post.coverImage,
  contentMarkdown: post.contentMarkdown,
  status: post.status,
  createdAt: post.createdAt,
  updatedAt: post.updatedAt,
  publishedAt: post.publishedAt,
})

export const serializeCategory = (category: Category & { _count?: { posts: number } }) => ({
  id: category.id, name: category.name, slug: category.slug, postCount: category._count?.posts,
})

export const serializeIncident = (incident: Incident) => incident
export const serializeCard = (card: KnowledgeCard & { incident?: Incident | null }) => card
export const serializeAlert = (alert: Alert) => alert
