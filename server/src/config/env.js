// Loads and exports environment configuration variables.
import dotenv from 'dotenv'

dotenv.config()

export const env = {
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI: process.env.MONGO_URI ?? '',
  JWT_SECRET: process.env.JWT_SECRET ?? '',
  LLM_API_KEY: process.env.LLM_API_KEY ?? '',
  CLIENT_URL: process.env.CLIENT_URL ?? '',
}
