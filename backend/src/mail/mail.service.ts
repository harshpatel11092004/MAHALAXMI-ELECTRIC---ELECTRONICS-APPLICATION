import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private transporter: nodemailer.Transporter;
  private readonly logger = new Logger(MailService.name);

  constructor(private configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST', 'smtp.gmail.com'),
      port: this.configService.get<number>('SMTP_PORT', 587),
      secure: false,
      auth: {
        user: this.configService.get<string>('SMTP_USER', ''),
        pass: this.configService.get<string>('SMTP_PASS', ''),
      },
    });
  }

  async sendVerificationEmail(email: string, token: string): Promise<void> {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL', 'http://localhost:3000');
    const verificationUrl = `${frontendUrl}/verify-email?token=${token}`;

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e7ff; borderRadius: 8px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="color: #1d4ed8; margin: 0;">Mahalaxmi Billing System</h1>
          <p style="color: #6b7280; font-size: 14px;">Email Verification Required</p>
        </div>
        <div style="padding: 20px; background-color: #f8fafc; border-radius: 6px; margin-bottom: 20px;">
          <h2 style="color: #1e3a8a; font-size: 18px; margin-top: 0;">Welcome aboard!</h2>
          <p style="color: #374151; font-size: 15px; line-height: 1.5;">
            Please click the button below to verify your email address and activate your account.
          </p>
          <div style="text-align: center; margin: 25px 0;">
            <a href="${verificationUrl}" style="background-color: #1d4ed8; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
              Verify Email Address
            </a>
          </div>
          <p style="color: #6b7280; font-size: 13px;">Or copy and paste this link into your browser:</p>
          <p style="color: #1d4ed8; font-size: 12px; word-break: break-all;">${verificationUrl}</p>
        </div>
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">
          This link will expire in 24 hours. If you did not request this, please ignore this email.
        </p>
      </div>
    `;

    try {
      await this.transporter.sendMail({
        from: this.configService.get<string>('SMTP_FROM', '"Mahalaxmi Billing" <no-reply@mahalaxmibilling.com>'),
        to: email,
        subject: 'Verify your Mahalaxmi Billing Account',
        html: htmlContent,
      });
      this.logger.log(`Verification email sent successfully to ${email}`);
    } catch (error) {
      this.logger.warn(`Could not send SMTP email to ${email} (Fallback mode active). Link: ${verificationUrl}`);
    }
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL', 'http://localhost:3000');
    const resetUrl = `${frontendUrl}/reset-password?token=${token}`;

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e7ff; borderRadius: 8px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="color: #1d4ed8; margin: 0;">Mahalaxmi Billing System</h1>
          <p style="color: #6b7280; font-size: 14px;">Password Reset Request</p>
        </div>
        <div style="padding: 20px; background-color: #f8fafc; border-radius: 6px; margin-bottom: 20px;">
          <h2 style="color: #1e3a8a; font-size: 18px; margin-top: 0;">Reset Your Password</h2>
          <p style="color: #374151; font-size: 15px; line-height: 1.5;">
            We received a request to reset your password. Click the button below to create a new password.
          </p>
          <div style="text-align: center; margin: 25px 0;">
            <a href="${resetUrl}" style="background-color: #1d4ed8; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
              Reset Password
            </a>
          </div>
          <p style="color: #6b7280; font-size: 13px;">Or copy and paste this link into your browser:</p>
          <p style="color: #1d4ed8; font-size: 12px; word-break: break-all;">${resetUrl}</p>
        </div>
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">
          This reset link is valid for 1 hour. If you did not request a password reset, you can safely ignore this email.
        </p>
      </div>
    `;

    try {
      await this.transporter.sendMail({
        from: this.configService.get<string>('SMTP_FROM', '"Mahalaxmi Billing" <no-reply@mahalaxmibilling.com>'),
        to: email,
        subject: 'Reset your Mahalaxmi Billing Password',
        html: htmlContent,
      });
      this.logger.log(`Password reset email sent to ${email}`);
    } catch (error) {
      this.logger.warn(`Could not send SMTP reset email to ${email} (Fallback mode active). Link: ${resetUrl}`);
    }
  }

  async sendAdminResetEmail(email: string, resetLink: string): Promise<void> {
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e7ff; borderRadius: 8px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="color: #1d4ed8; margin: 0;">Mahalaxmi Billing System</h1>
          <p style="color: #6b7280; font-size: 14px;">Admin Initiated Password Reset</p>
        </div>
        <div style="padding: 20px; background-color: #f8fafc; border-radius: 6px; margin-bottom: 20px;">
          <p style="color: #374151; font-size: 15px; line-height: 1.5;">
            An Administrator has initiated a password reset for your account. Please use the link below to set a new password.
          </p>
          <div style="text-align: center; margin: 25px 0;">
            <a href="${resetLink}" style="background-color: #1d4ed8; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
              Set New Password
            </a>
          </div>
        </div>
      </div>
    `;

    try {
      await this.transporter.sendMail({
        from: this.configService.get<string>('SMTP_FROM', '"Mahalaxmi Billing" <no-reply@mahalaxmibilling.com>'),
        to: email,
        subject: 'Admin Password Reset - Mahalaxmi Billing',
        html: htmlContent,
      });
    } catch (error) {
      this.logger.warn(`Admin reset mail failed for ${email}`);
    }
  }
}
