export interface Env {
  DB: D1Database
  LIMITER: RateLimit
  APP_URL: string
  OFFER_HOURS: string
  SMS_PROVIDER: 'none' | 'sparrow' | 'textbee'
  ADMIN_TOKEN: string
  DEMO_OTP?: string
  SPARROW_TOKEN?: string
  SPARROW_FROM?: string
  TEXTBEE_API_KEY?: string
}
