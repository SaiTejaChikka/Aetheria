import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { GmailSyncService } from '../services/gmailSyncService';
import { EmailRepository } from '../repositories/emailRepository';
import { ThreadRepository } from '../repositories/threadRepository';
import { EmailSummaryRepository } from '../repositories/emailSummaryRepository';
import { ThreadSummaryRepository } from '../repositories/threadSummaryRepository';
import { EmailCategoryRepository } from '../repositories/emailCategoryRepository';
import { AiSummarizationService } from '../services/aiSummarizationService';
import { NewsletterService } from '../services/newsletterService';
import { BackfillService } from '../services/backfillService';

export class GmailController {
  /**
   * Triggers initial or incremental Gmail sync for the authenticated user.
   */
  static async sync(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized user context.' });
        return;
      }

      console.log(`Manual sync request received for user ID: ${userId}`);
      const syncResult = await GmailSyncService.syncUserEmails(userId);

      res.json(syncResult);
    } catch (error: any) {
      console.error('Manual Gmail Sync Request Error:', error);
      res.status(500).json({ error: error.message || 'An error occurred during synchronization.' });
    }
  }

  /**
   * Fetches paginated emails for the authenticated user.
   * Supports optional category filtering.
   */
  static async getEmails(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized user context.' });
        return;
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const category = (req.query.category as string) || undefined;
      const threadId = (req.query.threadId as string) || undefined;

      let result;
      if (threadId) {
        // Validate if threadId is a valid UUID
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(threadId);
        let dbThreadId = threadId;
        if (!isUuid) {
          const thread = await ThreadRepository.findByGmailId(threadId, userId);
          if (!thread) {
            res.json({ emails: [], total: 0 });
            return;
          }
          dbThreadId = thread.id;
        }
        const emails = await EmailRepository.findByThreadId(dbThreadId);
        result = { emails, total: emails.length };
      } else {
        result = await EmailRepository.findByUserId(userId, limit, offset, category);
      }

      res.json(result);
    } catch (error: any) {
      console.error('Get Emails Request Error:', error);
      res.status(500).json({ error: error.message || 'Failed to retrieve emails.' });
    }
  }

  /**
   * Fetches paginated threads for the authenticated user.
   */
  static async getThreads(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized user context.' });
        return;
      }

      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;

      const result = await ThreadRepository.findByUserId(userId, limit, offset);

      res.json(result);
    } catch (error: any) {
      console.error('Get Threads Request Error:', error);
      res.status(500).json({ error: error.message || 'Failed to retrieve threads.' });
    }
  }

  /**
   * Fetches or generates summary for a single email.
   */
  static async getEmailSummary(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const emailId = req.params.id as string;
      if (!emailId) {
        res.status(400).json({ error: 'Missing email ID parameter.' });
        return;
      }

      // Check cache in database first
      const existing = await EmailSummaryRepository.findByEmailId(emailId);
      if (existing) {
        res.json({ summary: existing.summary });
        return;
      }

      // Generate on demand
      const summary = await AiSummarizationService.summarizeEmail(emailId);
      res.json({ summary });
    } catch (error: any) {
      console.error('Email Summary Generation Error:', error);
      res.status(500).json({ error: error.message || 'Failed to summarize email.' });
    }
  }

  /**
   * Fetches or generates summary for a thread.
   */
  static async getThreadSummary(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const threadId = req.params.id as string;
      if (!threadId) {
        res.status(400).json({ error: 'Missing thread ID parameter.' });
        return;
      }

      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized user context.' });
        return;
      }

      // Check if threadId is a valid UUID
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(threadId);
      let dbThreadId = threadId;

      if (!isUuid) {
        const thread = await ThreadRepository.findByGmailId(threadId, userId);
        if (!thread) {
          res.status(404).json({ error: `Thread not found: ${threadId}` });
          return;
        }
        dbThreadId = thread.id;
      }

      // Check cache in database first using dbThreadId
      const existing = await ThreadSummaryRepository.findByThreadId(dbThreadId);
      if (existing) {
        res.json({ summary: existing.summary });
        return;
      }

      // Generate on demand using dbThreadId
      const summary = await AiSummarizationService.summarizeThread(dbThreadId);
      res.json({ summary });
    } catch (error: any) {
      console.error('Thread Summary Generation Error:', error);
      res.status(500).json({ error: error.message || 'Failed to summarize thread.' });
    }
  }

  /**
   * Fetches classification breakdowns for user metrics.
   */
  static async getCategoriesBreakdown(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized user context.' });
        return;
      }

      const breakdown = await EmailCategoryRepository.getBreakdown(userId);
      res.json(breakdown);
    } catch (error: any) {
      console.error('Get Categories Breakdown Error:', error);
      res.status(500).json({ error: error.message || 'Failed to retrieve categories breakdown.' });
    }
  }

  /**
   * Identifies duplicate newsletters and returns consolidated stories.
   */
  static async getNewsletterDeduplication(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized user context.' });
        return;
      }

      const stories = await NewsletterService.getDeduplicatedNewsletters(userId);
      res.json(stories);
    } catch (error: any) {
      console.error('Newsletter Deduplication Error:', error);
      res.status(500).json({ error: error.message || 'Failed to deduplicate newsletters.' });
    }
  }

  /**
   * Run backfill for missing email summaries, categories, and embeddings.
   */
  static async backfill(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized user context.' });
        return;
      }

      console.log(`AI enrichment backfill requested for user ID: ${userId}`);
      const result = await BackfillService.backfillUserEmails(userId);
      res.json(result);
    } catch (error: any) {
      console.error('Backfill Request Error:', error);
      res.status(500).json({ error: error.message || 'An error occurred during database backfilling.' });
    }
  }
}
