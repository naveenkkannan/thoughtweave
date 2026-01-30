import sgMail from '@sendgrid/mail'
import dotenv from 'dotenv'

dotenv.config()

// Initialize SendGrid
sgMail.setApiKey(process.env.SENDGRID_API_KEY)

export const sendSignupOTP = async (email, otp) => {
  console.log('📧 ATTEMPTING TO SEND EMAIL TO:', email)
  console.log('🔑 SENDGRID API KEY EXISTS:', !!process.env.SENDGRID_API_KEY)
  
  const msg = {
    to: email,
    from: process.env.FROM_EMAIL || 'naveenkkannan@gmail.com',
    subject: 'Verify Your ThoughtWeave Account',
    html: `
      <!DOCTYPE html>
      <html>
        <body style="margin: 0; padding: 20px; font-family: Arial, sans-serif; background-color: #f4f4f4;">
          <table width="600" cellpadding="0" cellspacing="0" style="margin: 0 auto; background-color: #ffffff; border-radius: 8px;">
            <tr>
              <td style="background-color: #000000; padding: 30px; text-align: center;">
                <h1 style="margin: 0; color: #ffffff; font-size: 28px;">ThoughtWeave</h1>
                <p style="margin: 8px 0 0 0; color: #cccccc; font-size: 14px;">Your Reading Insights Companion</p>
              </td>
            </tr>
            <tr>
              <td style="padding: 40px 30px;">
                <h2 style="margin: 0 0 20px 0; color: #333333;">Verify Your Email</h2>
                <p style="margin: 0 0 20px 0; color: #666666; font-size: 16px;">Welcome to ThoughtWeave! Use this code to complete registration:</p>
                <div style="background-color: #f8f8f8; border: 2px solid #e0e0e0; border-radius: 8px; padding: 20px; text-align: center; margin: 30px 0;">
                  <p style="margin: 0; color: #000000; font-size: 36px; font-weight: 700; letter-spacing: 8px;">${otp}</p>
                </div>
                <p style="margin: 0; color: #666666; font-size: 14px;">Code expires in <strong>5 minutes</strong>.</p>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `,
  }

  try {
    const response = await sgMail.send(msg)
    console.log('✅ EMAIL SENT SUCCESSFULLY:', response[0].statusCode)
    return { success: true, data: response }
  } catch (error) {
    console.error('❌ SENDGRID ERROR:', error.response?.body || error.message)
    return { success: false, error: error.response?.body || error.message }
  }
}

export const sendPasswordResetOTP = async (email, otp) => {
  console.log('📧 SENDING PASSWORD RESET TO:', email)
  
  const msg = {
    to: email,
    from: process.env.FROM_EMAIL || 'naveenkkannan@gmail.com',
    subject: 'Reset Your ThoughtWeave Password',
    html: `
      <!DOCTYPE html>
      <html>
        <body style="margin: 0; padding: 20px; font-family: Arial, sans-serif; background-color: #f4f4f4;">
          <table width="600" cellpadding="0" cellspacing="0" style="margin: 0 auto; background-color: #ffffff; border-radius: 8px;">
            <tr>
              <td style="background-color: #000000; padding: 30px; text-align: center;">
                <h1 style="margin: 0; color: #ffffff; font-size: 28px;">ThoughtWeave</h1>
              </td>
            </tr>
            <tr>
              <td style="padding: 40px 30px;">
                <h2 style="margin: 0 0 20px 0; color: #333333;">Reset Your Password</h2>
                <p style="margin: 0 0 20px 0; color: #666666; font-size: 16px;">Use this code to reset your password:</p>
                <div style="background-color: #fff5f5; border: 2px solid #ffcccc; border-radius: 8px; padding: 20px; text-align: center; margin: 30px 0;">
                  <p style="margin: 0; color: #cc0000; font-size: 36px; font-weight: 700; letter-spacing: 8px;">${otp}</p>
                </div>
                <p style="margin: 0; color: #666666; font-size: 14px;">Code expires in <strong>5 minutes</strong>.</p>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `,
  }

  try {
    const response = await sgMail.send(msg)
    console.log('✅ PASSWORD RESET EMAIL SENT:', response[0].statusCode)
    return { success: true, data: response }
  } catch (error) {
    console.error('❌ SENDGRID ERROR:', error.response?.body || error.message)
    return { success: false, error: error.response?.body || error.message }
  }
}