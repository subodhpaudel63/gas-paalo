export interface Env {
  DB: D1Database
  LIMITER: RateLimit
  QUEUE_ROOM: DurableObjectNamespace
  APP_URL: string
  OFFER_HOURS: string
  COOLDOWN_DAYS?: string
  SMS_PROVIDER: 'none' | 'sparrow' | 'textbee'
  ADMIN_TOKEN: string
  DEMO_OTP?: string
  SPARROW_TOKEN?: string
  SPARROW_FROM?: string
  TEXTBEE_API_KEY?: string
}
