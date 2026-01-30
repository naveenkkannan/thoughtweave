import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import pool from '../config/database.js'
import { sendSignupOTP, sendPasswordResetOTP } from '../utils/emailService.js'
import { generateOTP, getOTPExpiry, isOTPExpired } from '../utils/otpHelper.js'

export const sendSignupOTPHandler = async (req, res) => {
  
  const { email, password } = req.body
  try {
    if (!email || !password) return res.status(400).json({ message: 'Email and password required' })
    if (password.length < 6) return res.status(400).json({ message: 'Password must be 6+ characters' })
    
    const existing = await pool.query('SELECT id, email_verified FROM users WHERE email = $1', [email.toLowerCase()])
    if (existing.rows.length > 0 && existing.rows[0].email_verified) {
      return res.status(400).json({ message: 'Email already registered' })
    }
    
    const otp = generateOTP()
    const otpExpiry = getOTPExpiry(5)
    const otpHash = await bcrypt.hash(otp, 10)
    const passwordHash = await bcrypt.hash(password, 10)
    
    if (existing.rows.length > 0) {
      await pool.query('UPDATE users SET password_hash = $1, verification_otp = $2, otp_expires_at = $3 WHERE email = $4',
        [passwordHash, otpHash, otpExpiry, email.toLowerCase()])
    } else {
      await pool.query('INSERT INTO users (email, password_hash, verification_otp, otp_expires_at, email_verified) VALUES ($1, $2, $3, $4, false)',
        [email.toLowerCase(), passwordHash, otpHash, otpExpiry])
    }
    
    const emailResult = await sendSignupOTP(email, otp)
    if (!emailResult.success) return res.status(500).json({ message: 'Failed to send email' })
    
    res.json({ message: 'Verification code sent', email: email.toLowerCase() })
  } catch (error) {
    console.error('Send OTP error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

export const verifySignupOTP = async (req, res) => {
  const { email, otp } = req.body
  try {
    if (!email || !otp) return res.status(400).json({ message: 'Email and OTP required' })
    
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()])
    if (result.rows.length === 0) return res.status(404).json({ message: 'User not found' })
    
    const user = result.rows[0]
    if (user.email_verified) return res.status(400).json({ message: 'Already verified' })
    if (!user.verification_otp) return res.status(400).json({ message: 'No code found' })
    if (isOTPExpired(user.otp_expires_at)) return res.status(400).json({ message: 'Code expired' })
    
    const isValid = await bcrypt.compare(otp, user.verification_otp)
    if (!isValid) return res.status(400).json({ message: 'Invalid code' })
    
    await pool.query('UPDATE users SET email_verified = true, verification_otp = NULL, otp_expires_at = NULL WHERE id = $1', [user.id])
    
    const token = jwt.sign({ userId: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' })
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    })
    
    res.json({ message: 'Email verified', user: { id: user.id, email: user.email } })
  } catch (error) {
    console.error('Verify OTP error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

export const login = async (req, res) => {
  const { email, password } = req.body
  try {
    if (!email || !password) return res.status(400).json({ message: 'Email and password required' })
    
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()])
    if (result.rows.length === 0) return res.status(401).json({ message: 'Invalid credentials' })
    
    const user = result.rows[0]
    if (!user.email_verified) return res.status(403).json({ message: 'Please verify email first', needsVerification: true })
    
    const isValid = await bcrypt.compare(password, user.password_hash)
    if (!isValid) return res.status(401).json({ message: 'Invalid credentials' })
    
    const token = jwt.sign({ userId: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' })
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    })
    
    res.json({ message: 'Login successful', user: { id: user.id, email: user.email, created_at: user.created_at } })
  } catch (error) {
    console.error('Login error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

export const forgotPassword = async (req, res) => {
  const { email } = req.body
  try {
    if (!email) return res.status(400).json({ message: 'Email required' })
    
    const result = await pool.query('SELECT id FROM users WHERE email = $1 AND email_verified = true', [email.toLowerCase()])
    if (result.rows.length === 0) {
      return res.json({ message: 'If account exists, code sent', email: email.toLowerCase() })
    }
    
    const otp = generateOTP()
    const otpExpiry = getOTPExpiry(5)
    const otpHash = await bcrypt.hash(otp, 10)
    
    await pool.query('UPDATE users SET password_reset_otp = $1, reset_otp_expires_at = $2 WHERE id = $3',
      [otpHash, otpExpiry, result.rows[0].id])
    
    const emailResult = await sendPasswordResetOTP(email, otp)
    if (!emailResult.success) return res.status(500).json({ message: 'Failed to send email' })
    
    res.json({ message: 'If account exists, code sent', email: email.toLowerCase() })
  } catch (error) {
    console.error('Forgot password error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

export const resetPassword = async (req, res) => {
  const { email, otp, newPassword } = req.body
  try {
    if (!email || !otp || !newPassword) return res.status(400).json({ message: 'All fields required' })
    if (newPassword.length < 6) return res.status(400).json({ message: 'Password must be 6+ characters' })
    
    const result = await pool.query('SELECT * FROM users WHERE email = $1 AND email_verified = true', [email.toLowerCase()])
    if (result.rows.length === 0) return res.status(404).json({ message: 'Invalid request' })
    
    const user = result.rows[0]
    if (!user.password_reset_otp) return res.status(400).json({ message: 'No reset code found' })
    if (isOTPExpired(user.reset_otp_expires_at)) return res.status(400).json({ message: 'Code expired' })
    
    const isValid = await bcrypt.compare(otp, user.password_reset_otp)
    if (!isValid) return res.status(400).json({ message: 'Invalid code' })
    
    const newHash = await bcrypt.hash(newPassword, 10)
    await pool.query('UPDATE users SET password_hash = $1, password_reset_otp = NULL, reset_otp_expires_at = NULL WHERE id = $2',
      [newHash, user.id])
    
    res.json({ message: 'Password reset successful' })
  } catch (error) {
    console.error('Reset password error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

export const logout = async (req, res) => {
  res.clearCookie('token')
  res.json({ message: 'Logged out' })
}

export const me = async (req, res) => {
  try {
    const result = await pool.query('SELECT id, email, created_at FROM users WHERE id = $1', [req.user.userId])
    if (result.rows.length === 0) return res.status(404).json({ message: 'User not found' })
    res.json({ user: result.rows[0] })
  } catch (error) {
    console.error('Get user error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}
