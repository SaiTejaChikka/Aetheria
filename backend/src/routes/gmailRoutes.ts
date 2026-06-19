import { Router } from 'express';
import { GmailController } from '../controllers/gmailController';
import { DraftController } from '../controllers/draftController';
import { authMiddleware } from '../middlewares/authMiddleware';

const router = Router();

// Apply auth middleware globally to all Gmail routes
router.use(authMiddleware);

// Sync Gmail emails
router.get('/sync', GmailController.sync);

// Fetch paginated emails
router.get('/emails', GmailController.getEmails);
router.get('/emails/:id/summary', GmailController.getEmailSummary);

// Fetch paginated threads
router.get('/threads', GmailController.getThreads);
router.get('/threads/:id/summary', GmailController.getThreadSummary);

// Fetch categories breakdown
router.get('/categories', GmailController.getCategoriesBreakdown);

// Fetch newsletter deduplication
router.get('/newsletters/dedup', GmailController.getNewsletterDeduplication);

// Backfill missing email embeddings/summaries/categories
router.post('/backfill', GmailController.backfill);

// AI Composing & Sending
router.post('/compose', DraftController.generateComposeDraft);
router.post('/reply-draft', DraftController.generateReplyDraft);
router.post('/send', DraftController.sendEmail);
router.post('/reply', DraftController.sendReply);

export default router;
