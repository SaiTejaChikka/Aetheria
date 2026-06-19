import { Request, Response } from 'express';
import { google } from 'googleapis';
import jwt from 'jsonwebtoken';
import { getOAuth2Client, GMAIL_SCOPES } from '../config/google';
import { UserRepository } from '../repositories/userRepository';
import { GmailAccountRepository } from '../repositories/gmailAccountRepository';
import dotenv from 'dotenv';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'gmail-intel-platform-jwt-secret-key-2026';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

export class AuthController {
  /**
   * Generates the Google OAuth consent screen URL and returns it to the client.
   */
  static getGoogleAuthUrl(req: Request, res: Response): void {
    try {
      const oauth2Client = getOAuth2Client();
      
      const authUrl = oauth2Client.generateAuthUrl({
        access_type: 'offline', // Request a refresh token
        scope: GMAIL_SCOPES,
        prompt: 'consent' // Force user consent to guarantee refresh token is returned
      });

      res.json({ url: authUrl });
    } catch (error: any) {
      console.error('Error generating Google OAuth URL:', error);
      res.status(500).json({ error: 'Failed to generate authentication URL.' });
    }
  }

  /**
   * Google OAuth Callback handler.
   * Exchanges authorization code for tokens, fetches user info, registers/signs in user,
   * stores credentials, and redirects back to the React frontend dashboard with session JWT.
   */
  static async handleGoogleCallback(req: Request, res: Response): Promise<void> {
    const code = req.query.code;

    if (!code || typeof code !== 'string') {
      res.status(400).json({ error: 'Authorization code is missing from callback query.' });
      return;
    }

    try {
      const oauth2Client = getOAuth2Client();
      
      // Exchange code for Access and Refresh Tokens
      const { tokens } = await oauth2Client.getToken(code);
      oauth2Client.setCredentials(tokens);

      // Fetch user profile email using userinfo API
      const oauth2 = google.oauth2({
        auth: oauth2Client,
        version: 'v2'
      });

      const userInfoResponse = await oauth2.userinfo.get();
      const email = userInfoResponse.data.email;

      if (!email) {
        res.status(400).json({ error: 'Failed to retrieve user email from Google Profile.' });
        return;
      }

      // 1. Find or create the user in database
      const user = await UserRepository.findOrCreate(email);

      // 2. Persist the credentials in gmail_accounts table
      // Standard token expiry fallback is 1 hour (3600 seconds)
      const expiryDate = tokens.expiry_date 
        ? new Date(tokens.expiry_date) 
        : new Date(Date.now() + 3600 * 1000);

      await GmailAccountRepository.upsertAccount(
        user.id,
        email,
        tokens.access_token!,
        tokens.refresh_token || null,
        expiryDate
      );

      // 3. Issue a JWT token for the user session
      const token = jwt.sign(
        { userId: user.id, email: user.email },
        JWT_SECRET,
        { expiresIn: '7d' }
      );

      // Redirect client to frontend callback route with token details
      res.redirect(`${FRONTEND_URL}/oauth-callback?token=${token}&email=${encodeURIComponent(email)}`);
    } catch (error: any) {
      console.error('OAuth Callback Exception:', error);
      res.status(500).send(`
        <html>
          <body style="font-family: sans-serif; background: #0b0f19; color: #f3f4f6; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0;">
            <div style="background: rgba(255,255,255,0.05); padding: 2rem; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); text-align: center; max-width: 400px;">
              <h2 style="color: #ef4444;">Authentication Failed</h2>
              <p>${error.message || 'An error occurred during authentication. Please close this window and try again.'}</p>
              <a href="${FRONTEND_URL}" style="display: inline-block; margin-top: 1rem; padding: 0.5rem 1rem; background: #3b82f6; color: white; text-decoration: none; border-radius: 6px;">Return to App</a>
            </div>
          </body>
        </html>
      `);
    }
  }
}
