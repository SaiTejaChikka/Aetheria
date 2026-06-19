import { supabase } from '../config/supabase';
import { EmailSummary } from '../types';

export class EmailSummaryRepository {
  static async upsertSummary(emailId: string, summary: string): Promise<EmailSummary> {
    const { data: existingSummary } = await supabase
      .from('email_summaries')
      .select('*')
      .eq('email_id', emailId)
      .maybeSingle();

    if (existingSummary) {
      const { data, error } = await supabase
        .from('email_summaries')
        .update({ summary })
        .eq('id', existingSummary.id)
        .select('*')
        .single();

      if (error) throw new Error(`Failed to update email summary: ${error.message}`);
      return data as EmailSummary;
    } else {
      const { data, error } = await supabase
        .from('email_summaries')
        .insert([{ email_id: emailId, summary }])
        .select('*')
        .single();

      if (error) throw new Error(`Failed to insert email summary: ${error.message}`);
      return data as EmailSummary;
    }
  }

  static async findByEmailId(emailId: string): Promise<EmailSummary | null> {
    const { data, error } = await supabase
      .from('email_summaries')
      .select('*')
      .eq('email_id', emailId)
      .maybeSingle();

    if (error) throw new Error(`Failed to fetch email summary: ${error.message}`);
    return data as EmailSummary | null;
  }
}
