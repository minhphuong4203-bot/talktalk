import { z } from 'zod'

const configSchema = z.object({
  NEXT_PUBLIC_API_ENDPOINT: z.string(),
  NEXT_PUBLIC_LOCAL_URL: z.string(),
  NEXT_PUBLIC_SOCKET_URL: z.string().optional(),
})

const configProject = configSchema.safeParse({
  NEXT_PUBLIC_API_ENDPOINT: process.env.NEXT_PUBLIC_API_ENDPOINT,
  NEXT_PUBLIC_LOCAL_URL: process.env.NEXT_PUBLIC_LOCAL_URL,
  NEXT_PUBLIC_SOCKET_URL: process.env.NEXT_PUBLIC_SOCKET_URL || process.env.NEXT_PUBLIC_API_ENDPOINT?.replace(/\/api$/, ''),
})

if (!configProject.success) {
  console.error(configProject.error.issues)
  throw new Error('.env file is not configured correctly')
}

const envConfig = configProject.data
export default envConfig
