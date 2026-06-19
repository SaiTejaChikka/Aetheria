import { supabase } from '../config/supabase';

export class EmailEmbeddingRepository {
  /**
   * Persists vector embeddings for an email's subject, body, or summaries.
   */
  static async upsertEmbeddings(
    emailId: string,
    subjectVector: number[] | null,
    bodyVector: number[] | null,
    summaryVector: number[] | null
  ): Promise<void> {
    const { data: existingRecord } = await supabase
      .from('email_embeddings')
      .select('id')
      .eq('email_id', emailId)
      .maybeSingle();

    const payload = {
      email_id: emailId,
      subject_vector: subjectVector,
      body_vector: bodyVector,
      summary_vector: summaryVector
    };

    if (existingRecord) {
      const { error } = await supabase
        .from('email_embeddings')
        .update(payload)
        .eq('id', existingRecord.id);

      if (error) throw new Error(`Failed to update email embeddings: ${error.message}`);
    } else {
      const { error } = await supabase
        .from('email_embeddings')
        .insert([payload]);

      if (error) throw new Error(`Failed to insert email embeddings: ${error.message}`);
    }
  }

  /**
   * Calls pgvector matching function via RPC to retrieve top similar emails.
   */
  static async matchEmails(
    userId: string,
    queryEmbedding: number[],
    threshold: number = 0.5,
    count: number = 5
  ): Promise<any[]> {
    const { data, error } = await supabase.rpc('match_emails', {
      query_embedding: queryEmbedding,
      match_threshold: threshold,
      match_count: count,
      p_user_id: userId
    });

    if (error) {
      throw new Error(`Failed semantic email similarity query: ${error.message}`);
    }

    return data || [];
  }

  /**
   * Calls pgvector clustering function via RPC to identify duplicated newsletter stories.
   */
  static async findDuplicateNewsletters(
    userId: string,
    threshold: number = 0.90
  ): Promise<any[]> {
    const { data, error } = await supabase.rpc('find_duplicate_newsletters', {
      p_user_id: userId,
      threshold: threshold
    });

    if (error) {
      throw new Error(`Failed newsletter similarity clustering query: ${error.message}`);
    }

    return data || [];
  }

  /**
   * Falls back to text keyword search if semantic search has no results or fails.
   */
  static async searchEmailsByKeyword(
    userId: string,
    queryText: string,
    limit: number = 10
  ): Promise<any[]> {
    const words = queryText.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    if (words.length === 0) return [];

    let filterString = '';
    words.slice(0, 3).forEach((word, idx) => {
      if (idx > 0) filterString += ',';
      filterString += `subject.ilike.%${word}%,body.ilike.%${word}%`;
    });

    const { data, error } = await supabase
      .from('emails')
      .select('id, subject, body, sender, sender_email, received_at')
      .eq('user_id', userId)
      .or(filterString)
      .order('received_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('Keyword fallback search failed:', error);
      return [];
    }

    return (data || []).map(email => ({
      email_id: email.id,
      subject: email.subject,
      body: email.body,
      sender: email.sender,
      sender_email: email.sender_email,
      received_at: email.received_at,
      similarity: 0.5
    }));
  }
}
