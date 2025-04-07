import { z } from 'zod'

const configSchema = z.object({
  NEXT_PUBLIC_API_ENDPOINT: z.string(),
  NEXT_PUBLIC_LOCAL_URL: z.string(),
})

const configProject = configSchema.safeParse({
  NEXT_PUBLIC_API_ENDPOINT: " http://localhost:5000/api",
  NEXT_PUBLIC_LOCAL_URL: " http://localhost:3000",
})

if (!configProject.success) {
  console.error(configProject.error.issues)
  throw new Error('.env file is not configured correctly')
}

const envConfig = configProject.data
export default envConfig
