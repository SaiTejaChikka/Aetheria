import { supabase } from '../config/supabase';
import { AiCategorizationService } from './aiCategorizationService';
import { AiSummarizationService } from './aiSummarizationService';
import { generateEmbedding } from '../ai/geminiClient';
import { EmailEmbeddingRepository } from '../repositories/emailEmbeddingRepository';

export class BackfillService {
  /**
   * Scans all emails for the user, identifies missing enrichments (categories, summaries, embeddings),
   * and runs the AI pipeline to backfill them.
   */
  static async backfillUserEmails(userId: string): Promise<{ total: number; processed: number; errors: number }> {
    console.log(`Starting email enrichment backfill for user: ${userId}`);

    // Fetch all emails for the user along with their categories, summaries, and embeddings
    const { data: emails, error } = await supabase
      .from('emails')
      .select('id, subject, body, snippet, email_categories(id), email_summaries(summary), email_embeddings(id)')
      .eq('user_id', userId);

    if (error) {
      throw new Error(`Failed to retrieve emails for backfill: ${error.message}`);
    }

    if (!emails || emails.length === 0) {
      return { total: 0, processed: 0, errors: 0 };
    }

    let processed = 0;
    let errors = 0;

    for (const email of emails) {
      let neededBackfill = false;
      let hasError = false;

      // 1. Check Category
      if (!email.email_categories || (Array.isArray(email.email_categories) && email.email_categories.length === 0)) {
        try {
          console.log(`Backfilling category for email: ${email.id}`);
          await AiCategorizationService.categorizeEmail(email.id);
          neededBackfill = true;
        } catch (err) {
          console.error(`Failed to backfill category for email ${email.id}:`, err);
          hasError = true;
        }
      }

      // 2. Check Summary
      let summaryText = '';
      if (!email.email_summaries || (Array.isArray(email.email_summaries) && email.email_summaries.length === 0)) {
        try {
          console.log(`Backfilling summary for email: ${email.id}`);
          summaryText = await AiSummarizationService.summarizeEmail(email.id);
          neededBackfill = true;
        } catch (err) {
          console.error(`Failed to backfill summary for email ${email.id}:`, err);
          hasError = true;
        }
      } else {
        const summaryObj = Array.isArray(email.email_summaries) ? email.email_summaries[0] : email.email_summaries;
        summaryText = (summaryObj as any)?.summary || '';
      }

      // 3. Check Embeddings
      if (!email.email_embeddings || (Array.isArray(email.email_embeddings) && email.email_embeddings.length === 0)) {
        try {
          console.log(`Backfilling vector embeddings for email: ${email.id}`);
          const subjectVector = email.subject ? await generateEmbedding(email.subject) : null;
          const bodyVector = email.body ? await generateEmbedding(email.body) : null;
          const summaryVector = summaryText ? await generateEmbedding(summaryText) : null;

          await EmailEmbeddingRepository.upsertEmbeddings(
            email.id,
            subjectVector,
            bodyVector,
            summaryVector
          );
          neededBackfill = true;
        } catch (err) {
          console.error(`Failed to backfill embeddings for email ${email.id}:`, err);
          hasError = true;
        }
      }

      if (neededBackfill) {
        if (hasError) {
          errors++;
        } else {
          processed++;
        }
      }
    }

    console.log(`Backfill completed. Total emails checked: ${emails.length}, processed: ${processed}, errors: ${errors}`);
    return { total: emails.length, processed, errors };
  }
}
