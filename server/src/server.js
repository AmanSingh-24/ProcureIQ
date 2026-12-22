// Entry point that connects to MongoDB and starts the Express HTTP server.
import { connectDB } from './config/db.js'
import { env } from './config/env.js'
import app from './app.js'

async function start() {
  await connectDB()
  app.listen(env.PORT, () => {
    console.log(`Server listening on http://localhost:${env.PORT}`)
  })
}

start().catch((err) => {
  console.error('Failed to start server:', err?.message || err)
  process.exit(1)
})
