import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// O Service Role Key ignora as políticas de RLS. NUNCA exponha no frontend.
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
