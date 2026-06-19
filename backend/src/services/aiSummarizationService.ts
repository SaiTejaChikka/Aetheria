import { generateText } from '../ai/geminiClient';
import { EmailRepository } from '../repositories/emailRepository';
import { EmailSummaryRepository } from '../repositories/emailSummaryRepository';
import { ThreadSummaryRepository } from '../repositories/threadSummaryRepository';

export class AiSummarizationService {
  /**
   * Generates and stores a concise summary for a single email.
   */
  static async summarizeEmail(emailId: string): Promise<string> {
    const email = await EmailRepository.findById(emailId);
    if (!email) {
      throw new Error(`Email not found: ${emailId}`);
    }

    const prompt = `
You are an advanced email summarization assistant. Analyze the following email and generate a concise summary (1-3 sentences) capturing the core intent, key announcements, requests, and any action items.

Email Metadata:
From: ${email.sender}
To: ${email.recipient}
Subject: ${email.subject || '(No Subject)'}
Date: ${email.received_at}

Body Content:
${email.body || '(Empty Body)'}

Your Summary:
`;

    const summaryText = await generateText(prompt, 'Summarize this email concisely in 1-3 sentences.');
    
    // Persist to database
    await EmailSummaryRepository.upsertSummary(emailId, summaryText);
    return summaryText;
  }

  /**
   * Generates and stores a consolidated thread-level summary.
   * Employs a recursive/hierarchical chunking strategy for long threads to handle API context sizes.
   */
  static async summarizeThread(threadId: string): Promise<string> {
    const emails = await EmailRepository.findByThreadId(threadId);
    if (!emails || emails.length === 0) {
      throw new Error(`No emails found for thread ID: ${threadId}`);
    }

    // Format individual email contents
    const formattedEmails = emails.map((email, idx) => `
--- Message #${idx + 1} ---
From: ${email.sender}
Date: ${email.received_at}
Subject: ${email.subject || '(No Subject)'}
Content: ${email.body || ''}
`);

    const totalCharacters = formattedEmails.reduce((acc, curr) => acc + curr.length, 0);
    const CHARACTER_LIMIT = 30000; // Chunk threshold

    let finalSummary = '';

    if (totalCharacters <= CHARACTER_LIMIT) {
      // Small thread: summarize in one single pass
      const prompt = `
Analyze the following email thread containing ${emails.length} messages in chronological order. Generate a comprehensive thread-level summary that outlines:
1. The overall discussion topic.
2. The key points made by different participants.
3. Decisions reached or next steps.
4. Active action items and who they are assigned to.

Thread Messages:
${formattedEmails.join('\n')}

Cohesive Thread Summary (using bullet points where helpful):
`;
      finalSummary = await generateText(prompt, 'Create a structured summary of this email thread.');
    } else {
      // Long thread: Apply hierarchical chunking
      console.log(`Thread ${threadId} length is ${totalCharacters} characters. Activating chunking strategy...`);
      
      const chunkSummaries: string[] = [];
      let currentChunkText = '';
      
      for (let i = 0; i < formattedEmails.length; i++) {
        currentChunkText += formattedEmails[i];
        
        // Summarize current chunk if we exceed characters, or if it's the last email
        if (currentChunkText.length >= CHARACTER_LIMIT || i === formattedEmails.length - 1) {
          const chunkPrompt = `
You are analyzing a portion of a very long email thread. Provide a detailed summary of the key points, updates, and requests contained in this portion of the discussion.

Thread Segment:
${currentChunkText}

Segment Summary:
`;
          const chunkSummary = await generateText(chunkPrompt, 'Summarize this segment of the email thread.');
          chunkSummaries.push(`Segment ${chunkSummaries.length + 1} Summary:\n${chunkSummary}`);
          currentChunkText = '';
        }
      }

      // Consolidate chunk summaries into the final thread summary
      const consolidationPrompt = `
You are a senior coordinator summarizing a long email discussion thread. The following are summaries of sequential segments of the thread. Consolidate them into a single, cohesive thread-level summary, highlighting the main discussion topics, decisions made, and outstanding action items.

Segment Summaries:
${chunkSummaries.join('\n\n')}

Final Consolidated Thread Summary:
`;
      finalSummary = await generateText(consolidationPrompt, 'Consolidate these email thread segment summaries.');
    }

    // Persist to database
    await ThreadSummaryRepository.upsertSummary(threadId, finalSummary);
    return finalSummary;
  }
}
