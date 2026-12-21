// A biblioteca do Supabase vem junto com o projeto (assets/vendor), sem depender de CDN de terceiros
import { createClient } from '../vendor/supabase-js.esm.js'

export const SUPABASE_URL = 'https://SEU-PROJETO.supabase.co'
export const SUPABASE_ANON_KEY = 'sb_publishable_SUA_CHAVE_AQUI'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
