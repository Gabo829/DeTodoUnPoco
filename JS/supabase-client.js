(() => {
  const config = window.SUPABASE_CONFIG || {};
  const url = (config.url || "").trim();
  const publishableKey = (config.publishableKey || "").trim();

  window.supabaseClient = null;

  if (!url || !publishableKey || !window.supabase?.createClient) return;

  try {
    window.supabaseClient = window.supabase.createClient(url, publishableKey);
  } catch (error) {
    console.error("No se pudo iniciar Supabase.", error);
  }
})();
