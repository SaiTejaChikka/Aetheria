import { supabase } from '../config/supabase';
import { User } from '../types';

export class UserRepository {
  static async findOrCreate(email: string): Promise<User> {
    // Attempt to select the user
    const { data: existingUser, error: selectError } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .maybeSingle();

    if (selectError) {
      throw new Error(`Error selecting user: ${selectError.message}`);
    }

    if (existingUser) {
      return existingUser as User;
    }

    // Create a new user if not found
    const { data: newUser, error: insertError } = await supabase
      .from('users')
      .insert([{ email }])
      .select('*')
      .single();

    if (insertError) {
      throw new Error(`Error inserting user: ${insertError.message}`);
    }

    return newUser as User;
  }

  static async findById(id: string): Promise<User | null> {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`Error finding user by ID: ${error.message}`);
    }

    return data as User | null;
  }
}
