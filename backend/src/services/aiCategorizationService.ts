import { generateTextNvidia } from '../ai/nvidiaClient';
import { EmailRepository } from '../repositories/emailRepository';
import { EmailCategoryRepository } from '../repositories/emailCategoryRepository';
import { EmailCategory } from '../types';

export class AiCategorizationService {
  private static VALID_CATEGORIES: EmailCategory['category'][] = [
    'Newsletter',
    'Job',
    'Finance',
    'Notification',
    'Personal',
    'Work'
  ];

  /**
   * Evaluates email metadata and content, classifies it, extracts confidence, and persists it.
   */
  static async categorizeEmail(emailId: string): Promise<EmailCategory> {
    const email = await EmailRepository.findById(emailId);
    if (!email) {
      throw new Error(`Email not found: ${emailId}`);
    }

    const prompt = `
Analyze the following email and classify it into EXACTLY ONE of these categories:
- Newsletter: Subscriptions, marketing newsletters, blogs, RSS feeds, or news updates.
- Job: Recruitment, job offers, applications, interviews, or career platforms (LinkedIn alerts, etc.).
- Finance: Receipts, invoices, bank statements, alerts from PayPal/banks, or tax documents.
- Notification: Automated alerts, security warnings, password resets, signup verifications, calendar invites, or system logs.
- Personal: Direct conversations with friends, family, or personal acquaintances.
- Work: Project tasks, team updates, client discussions, professional requests, or corporate discussions.

Email details:
From: ${email.sender}
Subject: ${email.subject || '(No Subject)'}
Snippet: ${email.snippet || ''}
Body: ${email.body ? email.body.substring(0, 1000) : ''}

You MUST reply ONLY with a valid JSON object matching this structure (do not include markdown wrapping or other text):
{
  "category": "Newsletter" | "Job" | "Finance" | "Notification" | "Personal" | "Work",
  "confidence": number, // Decimal value between 0.0 and 1.0
  "reason": "Brief explanation of choice"
}
`;

    try {
      const responseText = await generateTextNvidia(prompt, 'Classify this email. Respond with raw JSON only.');
      
      // Clean up markdown block wraps if returned by the LLM
      const cleanJson = responseText
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();

      const result = JSON.parse(cleanJson);
      
      let finalCategory: EmailCategory['category'] = 'Personal';
      if (this.VALID_CATEGORIES.includes(result.category)) {
        finalCategory = result.category;
      } else {
        console.warn(`Gemini returned invalid category: "${result.category}". Defaulting to Personal.`);
      }

      const confidence = typeof result.confidence === 'number' ? result.confidence : 0.8;

      // Persist categorization
      const categoryRecord = await EmailCategoryRepository.upsertCategory(
        emailId,
        finalCategory,
        confidence
      );

      return categoryRecord;
    } catch (error: any) {
      console.error(`Failed to categorize email ${emailId}:`, error);
      // Fallback classification on exceptions
      return await EmailCategoryRepository.upsertCategory(
        emailId,
        'Personal',
        0.5
      );
    }
  }
}
