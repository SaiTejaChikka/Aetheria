import { supabase } from '../config/supabase';
import { ChatMessage } from '../types';

export class ChatMessageRepository {
  static async addMessage(
    sessionId: string,
    role: ChatMessage['role'],
    content: string,
    sources: ChatMessage['sources'] = []
  ): Promise<ChatMessage> {
    const { data, error } = await supabase
      .from('chat_messages')
      .insert([{
        session_id: sessionId,
        role,
        content,
        sources
      }])
      .select('*')
      .single();

    if (error) throw new Error(`Failed to add chat message: ${error.message}`);
    return data as ChatMessage;
  }

  static async listMessages(sessionId: string): Promise<ChatMessage[]> {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(`Failed to list messages: ${error.message}`);
    return data as ChatMessage[];
  }
}
