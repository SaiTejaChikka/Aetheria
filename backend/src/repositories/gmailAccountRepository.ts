import { supabase } from '../config/supabase';
import { GmailAccount } from '../types';

export class GmailAccountRepository {
  static async upsertAccount(
    userId: string,
    email: string,
    accessToken: string,
    refreshToken: string | null,
    expiryDate: Date
  ): Promise<GmailAccount> {
    // Check if account already exists
    const { data: existingAccount } = await supabase
      .from('gmail_accounts')
      .select('*')
      .eq('user_id', userId)
      .eq('email', email)
      .maybeSingle();

    const updatePayload: Partial<GmailAccount> = {
      access_token: accessToken,
      token_expiry: expiryDate.toISOString(),
    };

    // OAuth2 client returns refresh token only on first consent/redirect. Preserve existing if not returned.
    if (refreshToken) {
      updatePayload.refresh_token = refreshToken;
    }

    if (existingAccount) {
      const { data, error } = await supabase
        .from('gmail_accounts')
        .update(updatePayload)
        .eq('id', existingAccount.id)
        .select('*')
        .single();

      if (error) {
        throw new Error(`Failed to update gmail account: ${error.message}`);
      }
      return data as GmailAccount;
    } else {
      if (!refreshToken) {
        throw new Error('Refresh token is required for new Gmail account integration.');
      }
      
      const insertPayload = {
        user_id: userId,
        email,
        access_token: accessToken,
        refresh_token: refreshToken,
        token_expiry: expiryDate.toISOString(),
      };

      const { data, error } = await supabase
        .from('gmail_accounts')
        .insert([insertPayload])
        .select('*')
        .single();

      if (error) {
        throw new Error(`Failed to insert gmail account: ${error.message}`);
      }
      return data as GmailAccount;
    }
  }

  static async findByUserId(userId: string): Promise<GmailAccount | null> {
    const { data, error } = await supabase
      .from('gmail_accounts')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to fetch gmail account by user: ${error.message}`);
    }

    return data as GmailAccount | null;
  }

  static async findByEmail(email: string): Promise<GmailAccount | null> {
    const { data, error } = await supabase
      .from('gmail_accounts')
      .select('*')
      .eq('email', email)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to fetch gmail account by email: ${error.message}`);
    }

    return data as GmailAccount | null;
  }

  static async updateHistoryId(accountId: string, historyId: string): Promise<void> {
    const { error } = await supabase
      .from('gmail_accounts')
      .update({ history_id: historyId })
      .eq('id', accountId);

    if (error) {
      throw new Error(`Failed to update history_id: ${error.message}`);
    }
  }
}
