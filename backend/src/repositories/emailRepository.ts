import { supabase } from '../config/supabase';
import { Email } from '../types';

export class EmailRepository {
  static async insertEmail(email: Omit<Email, 'id' | 'created_at'>): Promise<Email> {
    const { data, error } = await supabase
      .from('emails')
      .insert([email])
      .select('*')
      .single();

    if (error) {
      throw new Error(`Failed to insert email: ${error.message}`);
    }

    return data as Email;
  }

  static async isEmailSynced(gmailMessageId: string, userId: string): Promise<boolean> {
    const { data, error } = await supabase
      .from('emails')
      .select('id')
      .eq('gmail_message_id', gmailMessageId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to check if email is synced: ${error.message}`);
    }

    return !!data;
  }

  static async findById(id: string): Promise<Email | null> {
    const { data, error } = await supabase
      .from('emails')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to fetch email: ${error.message}`);
    }

    return data as Email | null;
  }

  static async findByUserId(
    userId: string, 
    limit: number = 50, 
    offset: number = 0,
    categoryFilter?: string
  ): Promise<{ emails: Email[]; total: number }> {
    const selectStr = categoryFilter 
      ? '*, email_categories!inner(category)' 
      : '*, email_categories(category)';

    let query = supabase
      .from('emails')
      .select(selectStr, { count: 'exact' })
      .eq('user_id', userId)
      .order('received_at', { ascending: false });

    if (categoryFilter) {
      query = query.eq('email_categories.category', categoryFilter);
    }

    const { data, count, error } = await query
      .range(offset, offset + limit - 1);

    if (error) {
      throw new Error(`Failed to fetch emails for user: ${error.message}`);
    }

    return {
      emails: data as Email[],
      total: count || 0
    };
  }

  static async findByThreadId(threadId: string): Promise<Email[]> {
    const { data, error } = await supabase
      .from('emails')
      .select('*')
      .eq('thread_id', threadId)
      .order('received_at', { ascending: true });

    if (error) {
      throw new Error(`Failed to fetch emails for thread: ${error.message}`);
    }

    return data as Email[];
  }
}
