import express from 'express'
import http from 'http'
import cors from 'cors'
import dotenv from 'dotenv'
import swaggerUi from 'swagger-ui-express'
import { specs } from '@/configs/swagger'
import { db } from '@/lib/db'
import { Server } from 'socket.io'
import { setupSocketHandlers } from '@/configs/socket'
import authRoutes from '@/routes/auth.routes'
import userRoutes from '@/routes/user.routes'
import conversationRoutes from '@/routes/conversation.route'
import messageRoutes from '@/routes/message.route'

dotenv.config()

const app = express()
const server = http.createServer(app)
const io = new Server(server, {
  cors: {
    origin: '*',
    credentials: true,
  },
})

app.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
)

// Middleware
app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Swagger documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs))

// Routes
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/conversations', conversationRoutes)
app.use('/api/messages', messageRoutes)

// Setup Socket.io
setupSocketHandlers(io, db)

// Health check endpoint
app.get('/health', (req, res) => res.status(200).json({ message: 'Server is running' }))

const HOST = process.env.HOST || 'localhost'
const PORT = process.env.PORT || 5000

server.listen(PORT, () => {
  console.log(`Server running on http://${HOST}:${PORT}`)
  console.log(`API Documentation available at http://${HOST}:${PORT}/api-docs`)
})
