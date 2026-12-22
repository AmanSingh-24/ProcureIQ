// Loads, validates, and exports server environment configuration.
import dotenv from 'dotenv'

dotenv.config()

const missing = []
if (!process.env.MONGO_URI?.trim()) missing.push('MONGO_URI')
if (!process.env.JWT_SECRET?.trim()) missing.push('JWT_SECRET')

if (missing.length > 0) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}`)
}

export const env = {
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI: process.env.MONGO_URI.trim(),
  JWT_SECRET: process.env.JWT_SECRET.trim(),
  LLM_API_KEY: process.env.LLM_API_KEY?.trim() ?? '',
  LLM_MODEL: process.env.LLM_MODEL?.trim() ?? '',
  CLIENT_URL: process.env.CLIENT_URL?.trim() || 'http://localhost:5173',
  DEMO_MODE: process.env.DEMO_MODE?.trim().toLowerCase() === 'true',
}
