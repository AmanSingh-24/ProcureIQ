// Configures and exports the Express application instance.
import cors from 'cors'
import express from 'express'
import { env } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import authRoutes from './modules/auth/auth.routes.js'
import comparisonsRoutes from './modules/comparisons/comparisons.routes.js'
import dealsRoutes from './modules/deals/deals.routes.js'
import listingsRoutes from './modules/listings/listings.routes.js'

const app = express()

app.use(
  cors({
    origin: env.CLIENT_URL,
  }),
)
app.use(express.json())

app.get('/api/health', (_req, res) => {
  res.status(200).json({ data: { status: 'ok' } })
})

app.use('/api/auth', authRoutes)
app.use('/api/listings', listingsRoutes)
app.use('/api/deals', dealsRoutes)
app.use('/api/comparisons', comparisonsRoutes)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
