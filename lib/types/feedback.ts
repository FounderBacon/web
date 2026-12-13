// Types du formulaire de retours. L'envoi part vers Clarity (voir lib/api/feedback.ts) :
// ses limites sont celles du schema d'issue de clarity-api.

export const FEEDBACK_TYPES = ["bug", "feature", "data-correction", "general", "praise"] as const
export type FeedbackType = (typeof FEEDBACK_TYPES)[number]

export const FEEDBACK_LIMITS = {
  subjectMin: 3,
  subjectMax: 120,
  messageMax: 2000,
  pseudoMax: 40,
  contactEmailMax: 200,
} as const

export interface CreateFeedbackPayload {
  type: FeedbackType
  subject: string
  message: string
  rating?: 1 | 2 | 3 | 4 | 5
  pseudo?: string
  contactEmail?: string
  pageUrl?: string
  resourceType?: string
  resourceId?: string
}
