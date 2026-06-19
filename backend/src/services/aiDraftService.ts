import { generateText } from '../ai/geminiClient';
import { EmailRepository } from '../repositories/emailRepository';
import { ThreadRepository } from '../repositories/threadRepository';
import { ThreadSummaryRepository } from '../repositories/threadSummaryRepository';

export class AiDraftService {
  /**
   * Generates a new email Subject and Body based on a user's intent prompt.
   */
  static async generateCompose(
    prompt: string
  ): Promise<{ subject: string; body: string }> {
    const aiPrompt = `
You are an expert email drafting assistant. Draft a professional email based on the following user request.

User Request: "${prompt}"

Provide your draft in JSON format. Respond ONLY with a valid JSON object matching this structure (no markdown block wrapping, just raw JSON text):
{
  "subject": "Email Subject Line",
  "body": "Dear recipient,\\n\\n[Email Body Content]\\n\\nSincerely,\\n[User]"
}
`;

    const responseText = await generateText(aiPrompt, 'Draft a new email subject and body in JSON format.');
    
    // Clean JSON wrappers
    const cleanJson = responseText
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();

    const result = JSON.parse(cleanJson);
    return {
      subject: result.subject || 'Follow-up Email',
      body: result.body || ''
    };
  }

  /**
   * Generates a contextual reply draft based on thread history and instructions.
   */
  static async generateReply(
    threadId: string,
    userId: string,
    instruction: string
  ): Promise<{ body: string; recipient: string; subject: string; lastMessageId: string; references: string; gmailThreadId: string }> {
    const thread = await ThreadRepository.findById(threadId);
    if (!thread) {
      throw new Error(`Thread not found in database: ${threadId}`);
    }

    const emails = await EmailRepository.findByThreadId(threadId);
    if (!emails || emails.length === 0) {
      throw new Error(`No emails found for thread ID: ${threadId}`);
    }

    const summaryRecord = await ThreadSummaryRepository.findByThreadId(threadId);
    const threadSummary = summaryRecord ? summaryRecord.summary : 'None';

    // Format the conversation history
    const conversationHistory = emails.map((email, idx) => `
Message #${idx + 1}
From: ${email.sender}
Date: ${email.received_at}
Subject: ${email.subject}
Content: ${email.body}
`).join('\n');

    const aiPrompt = `
You are an advanced email assistant. Draft a reply to the following email thread based on the user's reply instructions.

User Reply Instructions: "${instruction}"

Thread Summary:
${threadSummary}

Conversation History:
${conversationHistory}

Based on the history and summary, draft a contextually appropriate, polite, and professional reply body. Return ONLY the reply text, no headers or JSON wrapping.
`;

    const rawReply = await generateText(aiPrompt, 'Draft a professional email reply body.');

    let replyBody = rawReply;
    try {
      const cleanJson = rawReply
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();
      const parsed = JSON.parse(cleanJson);
      if (parsed && parsed.body) {
        replyBody = parsed.body;
      }
    } catch (e) {
      // Fallback: use raw reply text if not valid JSON
    }

    // Fetch details of the last message in the thread to construct RFC 2822 headers
    const lastEmail = emails[emails.length - 1];

    return {
      body: replyBody,
      recipient: lastEmail.sender, // Reply to the sender of the last message
      subject: lastEmail.subject || '',
      lastMessageId: lastEmail.gmail_message_id, // We will fetch the headers on-the-fly in the controller
      references: '', // resolved on send
      gmailThreadId: thread.gmail_thread_id
    };
  }
}
