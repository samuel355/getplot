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
    const {
      interestTable,
      plotTable,
      plotId,
      customer,
      siteName,
    } = await request.json();

    if (
      !SITE_TABLES.has(plotTable) ||
      !SITE_TABLES.has(interestTable.replace(/_interests$/, "")) ||
      !plotId ||
      !customer?.firstname ||
      !customer?.lastname ||
      !customer?.email ||
      !customer?.phone
    ) {
      return Response.json({ error: "Missing or invalid interest details" }, { status: 400 });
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
    const { data: plot, error: plotError } = await supabase
      .from(plotTable)
      .select("*")
      .eq("id", plotId)
      .maybeSingle();

    if (plotError) throw plotError;
    if (!plot) return Response.json({ error: "Plot not found" }, { status: 404 });

    const { error } = await supabase.from(interestTable).insert({
      plotId,
      firstname: customer.firstname,
      lastname: customer.lastname,
      email: customer.email,
      phone: customer.phone,
      country: customer.country || "Ghana",
      message: customer.message || "No message provided",
      plot_number: plot.properties?.Plot_No,
      plot_name: siteName || "Standard Development",
      plot_amount: plot.plotTotalAmount,
      plot_details: plot,
    });

    if (error) throw error;
    return Response.json({ success: true });
  } catch (error) {
    console.error("Error submitting mobile plot interest:", error);
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to submit interest" },
      { status: 500 },
    );
  }
}
