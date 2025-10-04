
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { email, user_metadata } = await req.json();

    if (!email) {
      throw new Error("Email is required.");
    }

    const supabaseAdmin = createClient(
      Deno.env.get("PROJECT_SUPABASE_URL") ?? "",
      Deno.env.get("PROJECT_SERVICE_ROLE_KEY") ?? ""
    );

    // Invite the user by email. This creates an auth user and sends an invitation email
    // for them to set their password.
    const { data, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
      data: user_metadata,
    });

    if (error) {
      console.error("Supabase invite error:", error);
      // Handle case where user already exists
      if (error.message.includes('already registered')) {
         return new Response(JSON.stringify({ error: "This email is already in use by another account." }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 409, // Conflict
        });
      }
      throw new Error(error.message);
    }
    
    if (!data.user) {
        throw new Error("User creation did not return a user object.");
    }

    return new Response(JSON.stringify({ user: data.user }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
