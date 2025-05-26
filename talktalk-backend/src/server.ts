import express from 'express'
import http from 'http'
import cors from 'cors'
import dotenv from 'dotenv'
import swaggerUi from 'swagger-ui-express'
import { specs } from '@/configs/swagger'
import { Server } from 'socket.io'
import { setupSocketHandlers } from '@/configs/socket'
import authRoutes from '@/routes/auth.routes'
import userRoutes from '@/routes/user.routes'
import conversationRoutes from '@/routes/conversation.routes'
import messageRoutes from '@/routes/message.routes'
import reactionRoutes from '@/routes/reaction.routes'

dotenv.config()

// Get the allowed origins from the environment or use defaults
const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000'
const allowedOrigins = [clientUrl]

const app = express()
const server = http.createServer(app)
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST'],
  },
})

// Make io instance available to our routes
app.set('io', io)

// Express CORS middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
)

// Middleware
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Swagger documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs))

// Routes
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/conversations', conversationRoutes)
app.use('/api/messages', messageRoutes)
app.use('/api/reactions', reactionRoutes)

// Setup Socket.io
setupSocketHandlers(io)

// Health check endpoint
app.get('/health', (req, res) => res.status(200).json({ message: 'Server is running' }))

const HOST = process.env.HOST || 'localhost'
const PORT = process.env.PORT || 4000

server.listen(PORT, () => {
  console.log(`Server running on http://${HOST}:${PORT}`)
  console.log(`API Documentation available at http://${HOST}:${PORT}/api-docs`)
})
