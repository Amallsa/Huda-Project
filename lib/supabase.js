import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://hhedvsghjwvqibcoifra.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhoZWR2c2doand2cWliY29pZnJhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE5NDk4NzQsImV4cCI6MjA4NzUyNTg3NH0.YIEziZF4Sk6UeY1V7Eqx5Rgv2-Cdic6dY99lg2_XkKo'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)