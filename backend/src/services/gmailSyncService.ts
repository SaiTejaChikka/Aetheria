import { google } from 'googleapis';
import { GoogleAuthService } from './googleAuthService';
import { ThreadRepository } from '../repositories/threadRepository';
import { EmailRepository } from '../repositories/emailRepository';
import { GmailAccountRepository } from '../repositories/gmailAccountRepository';
import { SyncHistoryRepository } from '../repositories/syncHistoryRepository';
import { executeWithBackoff } from '../utils/backoff';
import { AiCategorizationService } from './aiCategorizationService';
import { AiSummarizationService } from './aiSummarizationService';
import { generateEmbedding } from '../ai/geminiClient';
import { EmailEmbeddingRepository } from '../repositories/emailEmbeddingRepository';

export class GmailSyncService {
  /**
   * Runs the sync cycle (initial or incremental) for a user.
   */
  static async syncUserEmails(userId: string): Promise<{ status: string; count: number }> {
    const account = await GmailAccountRepository.findByUserId(userId);
    if (!account) {
      throw new Error(`Gmail integration account not found for user ID: ${userId}`);
    }

    const auth = await GoogleAuthService.getValidClient(userId);
    const gmail = google.gmail({ version: 'v1', auth: auth as any });

    const syncHistoryId = await SyncHistoryRepository.startSync(userId, account.history_id ? 'incremental' : 'initial');

    try {
      let syncResult;

      if (account.history_id) {
        console.log(`Starting Incremental Sync for user ${account.email} starting from historyId ${account.history_id}...`);
        try {
          syncResult = await this.performIncrementalSync(userId, account.id, gmail, account.history_id);
        } catch (error: any) {
          // If historyId is too old (HTTP 400), Google returns an expired history error.
          // Fall back to initial sync.
          if (error.status === 400 || error.code === 400 || error.message?.includes('historyId') || error.message?.includes('400')) {
            console.warn(`History ID ${account.history_id} has expired. Falling back to Initial Sync.`);
            syncResult = await this.performInitialSync(userId, account.id, gmail);
          } else {
            throw error;
          }
        }
      } else {
        console.log(`Starting Initial Sync for user ${account.email}...`);
        syncResult = await this.performInitialSync(userId, account.id, gmail);
      }

      // Complete sync logs successfully
      await SyncHistoryRepository.completeSync(syncHistoryId, syncResult.latestHistoryId, 'success');
      console.log(`Sync completed successfully. Synced ${syncResult.count} emails.`);

      return { status: 'success', count: syncResult.count };
    } catch (error: any) {
      console.error(`Sync failed for user ${account.email}:`, error);
      await SyncHistoryRepository.completeSync(syncHistoryId, null, 'failed', error.message || 'Unknown error');
      throw error;
    }
  }

  /**
   * Fetches messages via pagination (up to 100 messages for MVP demo efficiency).
   */
  private static async performInitialSync(
    userId: string,
    accountId: string,
    gmail: any
  ): Promise<{ count: number; latestHistoryId: string | null }> {
    let count = 0;
    let latestHistoryId: string | null = null;

    // Fetch the list of last 100 messages
    const listResponse = (await executeWithBackoff(() =>
      gmail.users.messages.list({
        userId: 'me',
        maxResults: 100
      })
    )) as any;

    const messages = listResponse.data.messages || [];

    for (const msg of messages) {
      const isSynced = await EmailRepository.isEmailSynced(msg.id!, userId);
      if (!isSynced) {
        const historyId = await this.fetchAndStoreMessage(userId, gmail, msg.id!);
        if (historyId) {
          if (!latestHistoryId || BigInt(historyId) > BigInt(latestHistoryId)) {
            latestHistoryId = historyId;
          }
        }
        count++;
      }
    }

    // Update the historyId in the accounts table
    if (latestHistoryId) {
      await GmailAccountRepository.updateHistoryId(accountId, latestHistoryId);
    }

    return { count, latestHistoryId };
  }

  /**
   * Syncs changes using the user's latest historyId.
   */
  private static async performIncrementalSync(
    userId: string,
    accountId: string,
    gmail: any,
    startHistoryId: string
  ): Promise<{ count: number; latestHistoryId: string | null }> {
    let count = 0;
    let latestHistoryId: string | null = startHistoryId;

    const historyResponse = (await executeWithBackoff(() =>
      gmail.users.history.list({
        userId: 'me',
        startHistoryId: startHistoryId
      })
    )) as any;

    const histories = historyResponse.data.history || [];

    for (const hist of histories) {
      const messagesAdded = hist.messagesAdded || [];
      for (const event of messagesAdded) {
        const msgId = event.message?.id;
        if (msgId) {
          const isSynced = await EmailRepository.isEmailSynced(msgId, userId);
          if (!isSynced) {
            await this.fetchAndStoreMessage(userId, gmail, msgId);
            count++;
          }
        }
      }

      if (hist.id && BigInt(hist.id) > BigInt(latestHistoryId!)) {
        latestHistoryId = hist.id.toString();
      }
    }

    if (historyResponse.data.historyId && BigInt(historyResponse.data.historyId) > BigInt(latestHistoryId!)) {
      latestHistoryId = historyResponse.data.historyId.toString();
    }

    if (latestHistoryId !== startHistoryId) {
      await GmailAccountRepository.updateHistoryId(accountId, latestHistoryId!);
    }

    return { count, latestHistoryId };
  }

  /**
   * Fetches full details for a message, parses headers/body, and persists it.
   */
  private static async fetchAndStoreMessage(
    userId: string,
    gmail: any,
    messageId: string
  ): Promise<string | null> {
    const response = (await executeWithBackoff(() =>
      gmail.users.messages.get({
        userId: 'me',
        id: messageId,
        format: 'full'
      })
    )) as any;

    const msg = response.data;
    if (!msg || !msg.payload) return null;

    const headers = msg.payload.headers || [];
    const fromHeader = this.parseHeader(headers, 'From');
    const toHeader = this.parseHeader(headers, 'To');
    const subject = this.parseHeader(headers, 'Subject') || '(No Subject)';
    const dateHeader = this.parseHeader(headers, 'Date');

    // Parse received timestamp. Fallback to internalDate
    let receivedAt = new Date().toISOString();
    if (msg.internalDate) {
      receivedAt = new Date(parseInt(msg.internalDate)).toISOString();
    } else if (dateHeader) {
      receivedAt = new Date(dateHeader).toISOString();
    }

    const senderEmail = this.extractSenderEmail(fromHeader);
    const body = this.extractBody(msg.payload);
    
    // Find or create thread
    const thread = await ThreadRepository.findOrCreateThread(msg.threadId!, userId, subject);

    // Persist email details
    const newEmail = await EmailRepository.insertEmail({
      thread_id: thread.id,
      gmail_message_id: messageId,
      user_id: userId,
      sender: fromHeader,
      sender_email: senderEmail,
      recipient: toHeader,
      subject: subject,
      body: body || msg.snippet || '',
      snippet: msg.snippet || '',
      history_id: msg.historyId!,
      received_at: receivedAt,
      labels: msg.labelIds || []
    });

    // Run AI analysis pipeline for the newly synced email
    try {
      await AiCategorizationService.categorizeEmail(newEmail.id);
    } catch (err) {
      console.error(`Failed to categorize email ${messageId} during sync:`, err);
    }

    let summaryText = '';
    try {
      summaryText = await AiSummarizationService.summarizeEmail(newEmail.id);
    } catch (err) {
      console.error(`Failed to summarize email ${messageId} during sync:`, err);
    }

    // Generate and store vector embeddings for subject, body, and summary
    try {
      const subjectVector = newEmail.subject ? await generateEmbedding(newEmail.subject) : null;
      const bodyVector = newEmail.body ? await generateEmbedding(newEmail.body) : null;
      const summaryVector = summaryText ? await generateEmbedding(summaryText) : null;
      
      await EmailEmbeddingRepository.upsertEmbeddings(
        newEmail.id,
        subjectVector,
        bodyVector,
        summaryVector
      );
    } catch (err) {
      console.error(`Failed to generate/store embeddings for email ${messageId} during sync:`, err);
    }

    return msg.historyId || null;
  }

  /**
   * Resolves specific header values.
   */
  private static parseHeader(headers: any[], name: string): string {
    const found = headers.find(h => h.name.toLowerCase() === name.toLowerCase());
    return found ? found.value : '';
  }

  /**
   * Regex parsing to strip email address from standard headers (e.g. "John Doe <john@gmail.com>" -> "john@gmail.com")
   */
  private static extractSenderEmail(fromHeader: string): string {
    const match = fromHeader.match(/<([^>]+)>/);
    return match ? match[1].trim() : fromHeader.trim();
  }

  /**
   * Recursively parses the Gmail message payload parts to assemble body content.
   */
  private static extractBody(payload: any): string {
    if (!payload) return '';

    // 1. If body data is directly present, decode it (base64url format)
    if (payload.body && payload.body.data) {
      return this.decodeBase64Url(payload.body.data);
    }

    // 2. Process multipart messages recursively
    if (payload.parts) {
      // Look for plain text first
      const plainPart = payload.parts.find((part: any) => part.mimeType === 'text/plain');
      if (plainPart) {
        return this.extractBody(plainPart);
      }
      
      // Fall back to HTML
      const htmlPart = payload.parts.find((part: any) => part.mimeType === 'text/html');
      if (htmlPart) {
        return this.extractBody(htmlPart);
      }

      // Recurse down inside multipart containers
      for (const part of payload.parts) {
        const body = this.extractBody(part);
        if (body) return body;
      }
    }

    return '';
  }

  /**
   * Helper to decode Google URL-safe base64 strings
   */
  private static decodeBase64Url(data: string): string {
    const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
    return Buffer.from(base64, 'base64').toString('utf-8');
  }
}
