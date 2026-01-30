import crypto from 'crypto'

export const generateOTP = () => {
  return crypto.randomInt(100000, 999999).toString()
}

export const getOTPExpiry = (minutes = 5) => {
  const expiry = new Date()
  expiry.setMinutes(expiry.getMinutes() + minutes)
  return expiry
}

export const isOTPExpired = (expiryTime) => {
  return new Date() > new Date(expiryTime)
}
