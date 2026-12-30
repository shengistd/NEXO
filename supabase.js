
// ======================================
// NEXO - CONEXIÓN CON SUPABASE
// ======================================

const SUPABASE_URL = "https://umjhuzgfhvwsihnsxfjx.supabase.co";

const SUPABASE_KEY = "sb_publishable_73GkVkFkBMsCu6tIBJkr5w_hQkQRIDo";

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

console.log("NEXO conectado con Supabase correctamente");
