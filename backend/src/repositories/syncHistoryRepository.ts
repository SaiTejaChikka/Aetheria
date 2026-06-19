import { supabase } from '../config/supabase';
import { SyncHistory } from '../types';

export class SyncHistoryRepository {
  static async startSync(
    userId: string,
    syncType: 'initial' | 'incremental'
  ): Promise<string> {
    const { data, error } = await supabase
      .from('sync_history')
      .insert([{
        user_id: userId,
        sync_type: syncType,
        status: 'failed', // Default to failed until successfully updated
        started_at: new Date().toISOString(),
        completed_at: new Date().toISOString() // Temporary placeholder
      }])
      .select('id')
      .single();

    if (error) {
      throw new Error(`Failed to log sync startup: ${error.message}`);
    }

    return data.id;
  }

  static async completeSync(
    syncHistoryId: string,
    historyIdSynced: string | null,
    status: 'success' | 'failed',
    errorMessage: string | null = null
  ): Promise<void> {
    const { error } = await supabase
      .from('sync_history')
      .update({
        status,
        error_message: errorMessage,
        history_id_synced: historyIdSynced ? parseInt(historyIdSynced) : null,
        completed_at: new Date().toISOString()
      })
      .eq('id', syncHistoryId);

    if (error) {
      throw new Error(`Failed to complete sync record: ${error.message}`);
    }
  }
}
