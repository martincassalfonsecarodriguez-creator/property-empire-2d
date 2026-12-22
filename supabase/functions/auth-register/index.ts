import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Método no permitido" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const rawUsername = String(body?.username ?? "").trim();
    const password = String(body?.password ?? "");

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(rawUsername)) {
      return new Response(
        JSON.stringify({
          error: "El nombre de usuario debe tener entre 3 y 20 caracteres (solo letras, números y _).",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (password.length < 6 || password.length > 72) {
      return new Response(
        JSON.stringify({ error: "La contraseña debe tener entre 6 y 72 caracteres." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const email = `${rawUsername.toLowerCase()}@juego.local`;

    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id")
      .ilike("username", rawUsername)
      .maybeSingle();

    if (existingProfile) {
      return new Response(
        JSON.stringify({ error: "Ese nombre de usuario ya está en uso. Elige otro." }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username: rawUsername },
    });

    if (error) {
      const msg = error.message?.toLowerCase().includes("already")
        ? "Ese nombre de usuario ya está registrado."
        : error.message || "No se pudo crear la cuenta.";
      return new Response(JSON.stringify({ error: msg }), {
        status: error.message?.toLowerCase().includes("already") ? 409 : 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        user_id: data.user?.id,
        email,
        username: rawUsername,
      }),
      { status: 201, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Error inesperado" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
