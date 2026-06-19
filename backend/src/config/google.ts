import { google } from 'googleapis';
import dotenv from 'dotenv';

dotenv.config();

const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
const redirectUri = process.env.GOOGLE_REDIRECT_URI;

if (!clientId || !clientSecret || !redirectUri) {
  throw new Error('Missing Google OAuth environment variables');
}

/**
 * Returns an OAuth2 client configured with application credentials.
 * @param customRedirectUri Optional redirect override for dynamic production domains.
 */
export const getOAuth2Client = (customRedirectUri?: string) => {
  return new google.auth.OAuth2(
    clientId,
    clientSecret,
    customRedirectUri || redirectUri
  );
};

// Required Gmail and user profile scopes
export const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.modify'
];
