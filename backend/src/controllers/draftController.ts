import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { AiDraftService } from '../services/aiDraftService';
import { GoogleAuthService } from '../services/googleAuthService';
import { google } from 'googleapis';
import { EmailRepository } from '../repositories/emailRepository';
import { ThreadRepository } from '../repositories/threadRepository';

export class DraftController {
  /**
   * Generates a new email draft (subject and body) from a user instruction prompt.
   */
  static async generateComposeDraft(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { prompt } = req.body;
      if (!prompt) {
        res.status(400).json({ error: 'Missing prompt description in request body.' });
        return;
      }

      const draft = await AiDraftService.generateCompose(prompt);
      res.json(draft);
    } catch (error: any) {
      console.error('Compose Draft Generation Error:', error);
      res.status(500).json({ error: error.message || 'Failed to generate email draft.' });
    }
  }

  /**
   * Generates a reply draft utilizing the existing thread history context.
   */
  static async generateReplyDraft(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { threadId, instruction } = req.body;
      const userId = req.user?.userId;

      if (!threadId || !instruction || !userId) {
        res.status(400).json({ error: 'Missing threadId or instruction parameters.' });
        return;
      }

      const draft = await AiDraftService.generateReply(threadId, userId, instruction);
      res.json(draft);
    } catch (error: any) {
      console.error('Reply Draft Generation Error:', error);
      res.status(500).json({ error: error.message || 'Failed to generate reply draft.' });
    }
  }

  /**
   * Sends a newly composed email.
   */
  static async sendEmail(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { to, subject, body } = req.body;
      const userId = req.user?.userId;

      if (!to || !subject || !body || !userId) {
        res.status(400).json({ error: 'Missing required parameters: to, subject, body.' });
        return;
      }

      const auth = await GoogleAuthService.getValidClient(userId);
      const gmail = google.gmail({ version: 'v1', auth: auth as any });

      // Construct standard RFC 2822 email format
      const emailLines = [
        `To: ${to}`,
        `Subject: ${subject}`,
        'Content-Type: text/html; charset=utf-8',
        'MIME-Version: 1.0',
        '',
        body
      ];

      const rawMessage = emailLines.join('\r\n');
      const encodedMessage = Buffer.from(rawMessage)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      const result = await gmail.users.messages.send({
        userId: 'me',
        requestBody: {
          raw: encodedMessage
        }
      });

      res.json({ message: 'Email sent successfully!', result: result.data });
    } catch (error: any) {
      console.error('Send Email Error:', error);
      res.status(500).json({ error: error.message || 'Failed to send email.' });
    }
  }

  /**
   * Sends a thread reply maintaining proper threading headers.
   */
  static async sendReply(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { threadId, body } = req.body;
      const userId = req.user?.userId;

      if (!threadId || !body || !userId) {
        res.status(400).json({ error: 'Missing threadId or body parameter.' });
        return;
      }

      const dbThread = await ThreadRepository.findById(threadId);
      if (!dbThread) {
        res.status(404).json({ error: 'Thread not found in local database.' });
        return;
      }

      const emails = await EmailRepository.findByThreadId(threadId);
      if (!emails || emails.length === 0) {
        res.status(404).json({ error: 'No message history found for this thread.' });
        return;
      }

      const lastEmail = emails[emails.length - 1];

      const auth = await GoogleAuthService.getValidClient(userId);
      const gmail = google.gmail({ version: 'v1', auth: auth as any });

      // 1. Retrieve the metadata of the last message in Gmail to get its Message-ID and References
      const msgMetaResponse = await gmail.users.messages.get({
        userId: 'me',
        id: lastEmail.gmail_message_id,
        format: 'metadata',
        metadataHeaders: ['Message-ID', 'References', 'Subject', 'To', 'From']
      });

      const metaHeaders: any[] = msgMetaResponse.data.payload?.headers || [];
      const rfcMessageId = metaHeaders.find(h => h.name.toLowerCase() === 'message-id')?.value || '';
      const rfcReferences = metaHeaders.find(h => h.name.toLowerCase() === 'references')?.value || '';
      let rfcSubject = metaHeaders.find(h => h.name.toLowerCase() === 'subject')?.value || lastEmail.subject || '';

      // Format Subject with Re: if it doesn't already exist
      if (rfcSubject && !rfcSubject.toLowerCase().startsWith('re:')) {
        rfcSubject = `Re: ${rfcSubject}`;
      }

      // Determine the recipient. If the last message was from the user themselves, reply to whoever they sent it to.
      const lastSender = metaHeaders.find(h => h.name.toLowerCase() === 'from')?.value || lastEmail.sender;
      const lastRecipient = metaHeaders.find(h => h.name.toLowerCase() === 'to')?.value || lastEmail.recipient;
      const userEmail = req.user?.email;

      let replyTo = lastSender;
      if (userEmail && lastSender.toLowerCase().includes(userEmail.toLowerCase())) {
        replyTo = lastRecipient;
      }

      // Build References list (last message ID appended to prior references)
      const newReferences = rfcReferences 
        ? `${rfcReferences} ${rfcMessageId}` 
        : rfcMessageId;

      // 2. Construct raw RFC 2822 message
      const emailLines = [
        `To: ${replyTo}`,
        `Subject: ${rfcSubject}`,
        `In-Reply-To: ${rfcMessageId}`,
        `References: ${newReferences}`,
        'Content-Type: text/html; charset=utf-8',
        'MIME-Version: 1.0',
        '',
        body
      ];

      const rawMessage = emailLines.join('\r\n');
      const encodedMessage = Buffer.from(rawMessage)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      const result = await gmail.users.messages.send({
        userId: 'me',
        requestBody: {
          raw: encodedMessage,
          threadId: dbThread.gmail_thread_id
        }
      });

      res.json({ message: 'Reply sent successfully!', result: result.data });
    } catch (error: any) {
      console.error('Send Reply Error:', error);
      res.status(500).json({ error: error.message || 'Failed to send thread reply.' });
    }
  }
}
