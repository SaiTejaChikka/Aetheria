import { supabase } from './supabase';

async function testConnection() {
  console.log('Testing connection to Supabase database...');
  try {
    const { data, error } = await supabase
      .from('users')
      .select('count', { count: 'exact', head: true });

    if (error) {
      console.error('Database connection probe failed:');
      console.error(error);
      process.exit(1);
    }

    console.log('Successfully connected to Supabase database!');
    console.log(`Probe completed. Active users count query success. (Exact response count: ${data || 0})`);
    process.exit(0);
  } catch (err) {
    console.error('Unhandled exception during database connectivity check:', err);
    process.exit(1);
  }
}

testConnection();
