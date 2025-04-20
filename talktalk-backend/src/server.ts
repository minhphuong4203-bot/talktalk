import express from 'express'
import http from 'http'
import cors from 'cors'
import dotenv from 'dotenv'
import swaggerUi from 'swagger-ui-express'
import { specs } from '@/configs/swagger'
import { db } from '@/lib/db'
import { Server } from 'socket.io'
import { setupSocketHandlers } from '@/configs/socket'
import { setSocketIO } from '@/lib/socket'
import authRoutes from '@/routes/auth.routes'
import userRoutes from '@/routes/user.routes'
import conversationRoutes from '@/routes/conversation.routes'
import messageRoutes from '@/routes/message.routes'

dotenv.config()

// Get the allowed origins from environment or use defaults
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

// Export the io instance for use in other modules
export { io }

// Express CORS middleware
app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests with no origin (like mobile apps or curl requests)
      if (!origin) return callback(null, true)

      if (allowedOrigins.indexOf(origin) !== -1) {
        callback(null, true)
      } else {
        callback(null, true) // Allow all origins for now, can restrict later
      }
    },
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

// Setup Socket.io
const socketServer = setupSocketHandlers(io, db)
setSocketIO(socketServer)

// Make onlineUsers accessible globally for other modules
declare global {
  var onlineUsers: Array<{ socketId: string; userId: number }>
}

// Health check endpoint
app.get('/health', (req, res) => res.status(200).json({ message: 'Server is running' }))

const HOST = process.env.HOST || 'localhost'
const PORT = process.env.PORT || 5000

server.listen(PORT, () => {
  console.log(`Server running on http://${HOST}:${PORT}`)
  console.log(`API Documentation available at http://${HOST}:${PORT}/api-docs`)
})
