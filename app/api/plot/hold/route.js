import { createClient } from "@supabase/supabase-js";

const SITE_TABLES = new Set([
  "new_trabuom",
  "asokore_mampong",
  "yabi",
  "saadi",
  "trabuom",
  "nthc",
  "dar_es_salaam",
  "legon_hills",
  "berekuso",
]);

export async function POST(request) {
  try {
    const { table, plotId, buyer } = await request.json();

    if (
      !SITE_TABLES.has(table) ||
      !plotId ||
      !buyer?.firstname ||
      !buyer?.lastname ||
      !buyer?.email ||
      !buyer?.phone
    ) {
      return Response.json({ error: "Missing or invalid plot hold details" }, { status: 400 });
    }

    const supabaseUrl =
      process.env.SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.EXPO_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error("Supabase server configuration is incomplete");
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await supabase
      .from(table)
      .update({
        status: "On Hold",
        firstname: buyer.firstname,
        lastname: buyer.lastname,
        email: buyer.email,
        phone: buyer.phone,
        country: buyer.country || "Ghana",
        residentialAddress: buyer.residentialAddress || "",
      })
      .eq("id", plotId)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) return Response.json({ error: "Plot not found" }, { status: 404 });

    return Response.json({ success: true });
  } catch (error) {
    console.error("Error placing mobile plot on hold:", error);
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to hold plot" },
      { status: 500 },
    );
  }
}
