import { supabase } from '../config/supabase';
import { EmailCategory } from '../types';

export class EmailCategoryRepository {
  static async upsertCategory(
    emailId: string,
    category: EmailCategory['category'],
    confidenceScore: number
  ): Promise<EmailCategory> {
    const { data: existingCategory } = await supabase
      .from('email_categories')
      .select('*')
      .eq('email_id', emailId)
      .maybeSingle();

    if (existingCategory) {
      const { data, error } = await supabase
        .from('email_categories')
        .update({ category, confidence_score: confidenceScore })
        .eq('id', existingCategory.id)
        .select('*')
        .single();

      if (error) throw new Error(`Failed to update email category: ${error.message}`);
      return data as EmailCategory;
    } else {
      const { data, error } = await supabase
        .from('email_categories')
        .insert([{ email_id: emailId, category, confidence_score: confidenceScore }])
        .select('*')
        .single();

      if (error) throw new Error(`Failed to insert email category: ${error.message}`);
      return data as EmailCategory;
    }
  }

  static async findByEmailId(emailId: string): Promise<EmailCategory | null> {
    const { data, error } = await supabase
      .from('email_categories')
      .select('*')
      .eq('email_id', emailId)
      .maybeSingle();

    if (error) throw new Error(`Failed to fetch email category: ${error.message}`);
    return data as EmailCategory | null;
  }

  /**
   * Returns count breakdowns grouped by categories for a specific user.
   */
  static async getBreakdown(userId: string): Promise<{ category: string; count: number }[]> {
    // Perform join query grouping
    const { data, error } = await supabase
      .from('email_categories')
      .select('category, emails!inner(user_id)')
      .eq('emails.user_id', userId);

    if (error) {
      throw new Error(`Failed to retrieve category counts: ${error.message}`);
    }

    // Count categories manually due to Supabase REST API group-by constraints
    const countsMap: Record<string, number> = {
      Newsletter: 0,
      Job: 0,
      Finance: 0,
      Notification: 0,
      Personal: 0,
      Work: 0
    };

    (data || []).forEach((item: any) => {
      if (item.category && countsMap[item.category] !== undefined) {
        countsMap[item.category]++;
      }
    });

    return Object.keys(countsMap).map(cat => ({
      category: cat,
      count: countsMap[cat]
    }));
  }
}
