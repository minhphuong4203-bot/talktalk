import { Request, Response } from 'express'

export const register = async (req: Request, res: Response) => {
  try {
    res.status(200).json({ message: 'Register success' })
  } catch (error) {
    console.error('Register error:', error)
    res.status(500).json({ error: 'Failed to register user' })
  }
}

export const login = async (req: Request, res: Response) => {
  try {
    res.status(200).json({ message: 'Login success' })
  } catch (error) {
    console.error('Login error:', error)
    res.status(500).json({ error: 'Failed to login' })
  }
}
