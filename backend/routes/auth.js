import express from 'express'
import rateLimit from 'express-rate-limit'
import { sendSignupOTPHandler, verifySignupOTP, login, forgotPassword, resetPassword, logout, me } from '../controllers/authController.js'
import { authenticateToken } from '../middleware/auth.js'

const router = express.Router()

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: 'Too many attempts, try again later',
})

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many login attempts',
})

router.post('/send-signup-otp', authLimiter, sendSignupOTPHandler)
router.post('/verify-signup-otp', verifySignupOTP)
router.post('/login', loginLimiter, login)
router.post('/forgot-password', authLimiter, forgotPassword)
router.post('/reset-password', resetPassword)
router.post('/logout', authenticateToken, logout)
router.get('/me', authenticateToken, me)

export default router
