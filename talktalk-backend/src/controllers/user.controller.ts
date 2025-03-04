import { Request, Response } from 'express'

export const updateUser = async (req: Request, res: Response) => {
  try {
    // Get user id from request
  } catch (error) {
    console.error('Update profile error:', error)
    res.status(500).json({ error: 'Failed to update profile' })
  }
}
