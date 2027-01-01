export const ENV = {
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '',
  supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '',
  appName: (import.meta.env.VITE_APP_NAME as string | undefined) || 'SOLEIL',
  defaultTimezone: (import.meta.env.VITE_DEFAULT_TIMEZONE as string | undefined) || 'Asia/Kolkata',
};

export const isSupabaseConfigured = Boolean(
  ENV.supabaseUrl &&
    ENV.supabaseAnonKey &&
    ENV.supabaseUrl.startsWith('http') &&
    ENV.supabaseAnonKey.length > 20,
);
