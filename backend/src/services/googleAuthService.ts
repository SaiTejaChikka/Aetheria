import { google } from 'googleapis';
import { getOAuth2Client } from '../config/google';
import { GmailAccountRepository } from '../repositories/gmailAccountRepository';

export class GoogleAuthService {
  /**
   * Retrieves a Google OAuth2 client loaded with active credentials for the specified user.
   * Automatically refreshes and persists expired or expiring tokens.
   */
  static async getValidClient(userId: string): Promise<any> {
    const account = await GmailAccountRepository.findByUserId(userId);

    if (!account) {
      throw new Error(`No Gmail integration account found for user ID: ${userId}`);
    }

    const oauth2Client = getOAuth2Client();
    
    oauth2Client.setCredentials({
      access_token: account.access_token,
      refresh_token: account.refresh_token,
      expiry_date: new Date(account.token_expiry).getTime()
    });

    const isExpired = new Date(account.token_expiry).getTime() <= (Date.now() + 60 * 1000); // 1 minute safety buffer

    if (isExpired) {
      console.log(`OAuth access token for ${account.email} is expired or expiring soon. Refreshing...`);
      try {
        const tokenResponse = await oauth2Client.refreshAccessToken();
        const credentials = tokenResponse.credentials;

        const newAccessToken = credentials.access_token;
        const newExpiryDate = credentials.expiry_date 
          ? new Date(credentials.expiry_date) 
          : new Date(Date.now() + 3600 * 1000);

        if (!newAccessToken) {
          throw new Error('Google did not return a new access token.');
        }

        // Update active credentials in database
        await GmailAccountRepository.upsertAccount(
          userId,
          account.email,
          newAccessToken,
          credentials.refresh_token || null,
          newExpiryDate
        );

        // Update the client credentials with refreshed tokens
        oauth2Client.setCredentials({
          access_token: newAccessToken,
          refresh_token: credentials.refresh_token || account.refresh_token,
          expiry_date: newExpiryDate.getTime()
        });

        console.log(`OAuth access token for ${account.email} refreshed successfully.`);
      } catch (error: any) {
        console.error(`Failed to refresh Google OAuth token for user ${userId}:`, error);
        throw new Error(`Gmail access authorization has expired and could not be refreshed. Please re-authenticate. ${error.message}`);
      }
    }

    return oauth2Client as any;
  }
}
