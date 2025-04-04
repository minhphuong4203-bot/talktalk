import swaggerJsdoc from 'swagger-jsdoc'

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'TalkTalk API Documentation',
      version: '1.0.0',
      description: 'API documentation for the TalkTalk application',
      license: {
        name: 'ISC',
      },
      contact: {
        name: 'atuandev',
      },
    },
    servers: [
      {
        url: 'http://localhost:5000',
        description: 'TalkTalk server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: ['./src/routes/*.ts'], // Path to the API routes
}

export const specs = swaggerJsdoc(options)
