import { supabase } from '../config/supabase';
import { Thread } from '../types';

export class ThreadRepository {
  static async findOrCreateThread(
    gmailThreadId: string,
    userId: string,
    subject?: string
  ): Promise<Thread> {
    const { data: existingThread, error: selectError } = await supabase
      .from('threads')
      .select('*')
      .eq('gmail_thread_id', gmailThreadId)
      .eq('user_id', userId)
      .maybeSingle();

    if (selectError) {
      throw new Error(`Failed to check thread existence: ${selectError.message}`);
    }

    if (existingThread) {
      if (subject && !existingThread.subject) {
        // Update subject if it was empty
        const { data: updatedThread, error: updateError } = await supabase
          .from('threads')
          .update({ subject })
          .eq('id', existingThread.id)
          .select('*')
          .single();
        if (!updateError) {
          return updatedThread as Thread;
        }
      }
      return existingThread as Thread;
    }

    // Insert new thread
    const { data: newThread, error: insertError } = await supabase
      .from('threads')
      .insert([{
        gmail_thread_id: gmailThreadId,
        user_id: userId,
        subject: subject || null
      }])
      .select('*')
      .single();

    if (insertError) {
      throw new Error(`Failed to create thread: ${insertError.message}`);
    }

    return newThread as Thread;
  }

  static async findByGmailId(gmailThreadId: string, userId: string): Promise<Thread | null> {
    const { data, error } = await supabase
      .from('threads')
      .select('*')
      .eq('gmail_thread_id', gmailThreadId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to find thread: ${error.message}`);
    }

    return data as Thread | null;
  }

  static async findById(id: string): Promise<Thread | null> {
    const { data, error } = await supabase
      .from('threads')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to find thread by ID: ${error.message}`);
    }

    return data as Thread | null;
  }

  static async findByUserId(
    userId: string,
    limit: number = 20,
    offset: number = 0
  ): Promise<{ threads: any[]; total: number }> {
    const { data, count, error } = await supabase
      .from('threads')
      .select('*, thread_summaries(summary), emails(id, sender, received_at, email_categories(category))', { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new Error(`Failed to fetch threads: ${error.message}`);
    }

    return {
      threads: data || [],
      total: count || 0
    };
  }
}
