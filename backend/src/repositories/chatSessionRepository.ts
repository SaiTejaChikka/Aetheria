import { supabase } from '../config/supabase';
import { ChatSession } from '../types';

export class ChatSessionRepository {
  static async createSession(userId: string, title: string = 'New Chat Session'): Promise<ChatSession> {
    const { data, error } = await supabase
      .from('chat_sessions')
      .insert([{ user_id: userId, title }])
      .select('*')
      .single();

    if (error) throw new Error(`Failed to create chat session: ${error.message}`);
    return data as ChatSession;
  }

  static async listSessions(userId: string): Promise<ChatSession[]> {
    const { data, error } = await supabase
      .from('chat_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(`Failed to list chat sessions: ${error.message}`);
    return data as ChatSession[];
  }

  static async deleteSession(sessionId: string): Promise<void> {
    const { error } = await supabase
      .from('chat_sessions')
      .delete()
      .eq('id', sessionId);

    if (error) throw new Error(`Failed to delete chat session: ${error.message}`);
  }
}
