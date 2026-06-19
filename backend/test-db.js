const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function check() {
  try {
    const { data: emails, error: err3 } = await supabase.from('emails').select('id, subject, snippet, body');
    if (err3) console.error('Error emails:', err3);
    else {
      console.log('Emails:');
      emails.forEach(e => {
        console.log(`- ID: ${e.id}\n  Subject: ${e.subject}\n  Snippet: ${e.snippet}\n  Body length: ${e.body ? e.body.length : 0}`);
      });
    }

    const { data: embeddings, error: err4 } = await supabase.from('email_embeddings').select('id, email_id, subject_vector, body_vector, summary_vector');
    if (err4) console.error('Error embeddings:', err4);
    else {
      console.log('\nEmbeddings:');
      embeddings.forEach(e => {
        console.log(`- Email ID: ${e.email_id}\n  Has subject vector: ${!!e.subject_vector}\n  Has body vector: ${!!e.body_vector}\n  Has summary vector: ${!!e.summary_vector}`);
        if (e.body_vector) {
          console.log(`  Body vector length: ${e.body_vector.length}, sample [0-5]:`, e.body_vector.slice(0, 5));
        }
      });
    }
  } catch (err) {
    console.error('Exception:', err);
  }
}

check();
