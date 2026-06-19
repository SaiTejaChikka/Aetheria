import { supabase } from '../config/supabase';
import { ThreadSummary } from '../types';

export class ThreadSummaryRepository {
  static async upsertSummary(threadId: string, summary: string): Promise<ThreadSummary> {
    const { data: existingSummary } = await supabase
      .from('thread_summaries')
      .select('*')
      .eq('thread_id', threadId)
      .maybeSingle();

    if (existingSummary) {
      const { data, error } = await supabase
        .from('thread_summaries')
        .update({ summary })
        .eq('id', existingSummary.id)
        .select('*')
        .single();

      if (error) throw new Error(`Failed to update thread summary: ${error.message}`);
      return data as ThreadSummary;
    } else {
      const { data, error } = await supabase
        .from('thread_summaries')
        .insert([{ thread_id: threadId, summary }])
        .select('*')
        .single();

      if (error) throw new Error(`Failed to insert thread summary: ${error.message}`);
      return data as ThreadSummary;
    }
  }

  static async findByThreadId(threadId: string): Promise<ThreadSummary | null> {
    const { data, error } = await supabase
      .from('thread_summaries')
      .select('*')
      .eq('thread_id', threadId)
      .maybeSingle();

    if (error) throw new Error(`Failed to fetch thread summary: ${error.message}`);
    return data as ThreadSummary | null;
  }
}
