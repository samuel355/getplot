import { supabase } from "./supabase";
import type { BuyerInfo, PlotFeature } from "../types/plot";
import { normalizePlot } from "./mapUtils";
import { fetchMobileApi } from "./api";

export type AdminPlotUpdate = {
  status: string;
  firstname?: string;
  lastname?: string;
  email?: string;
  country?: string;
  phone?: string;
  residentialAddress?: string;
  agent?: string;
  plotTotalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  remarks?: string;
};

export async function getPlotById(table: string, id: string): Promise<PlotFeature | null> {
  const { data, error } = await supabase.from(table).select("*").eq("id", id).single();
  if (error || !data) return null;
  return normalizePlot(data as Record<string, unknown>);
}

export async function updatePlotOnHold(table: string, plotId: string, buyer: BuyerInfo) {
  await fetchMobileApi("/api/plot/hold", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ table, plotId, buyer }),
  });

  // Best-effort cache invalidation — fire-and-forget with a 4s cap so it never blocks the UI
  const apiURL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";
  const clearCache = (body: object) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    fetch(`${apiURL}/api/cache/clear`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    })
      .catch(() => {})
      .finally(() => clearTimeout(t));
  };
  clearCache({ key: `property:detail:${plotId}`, usePattern: false });
  clearCache({ key: "properties:list:*", usePattern: true });
}

export function validateBuyerInfo(buyer: Pick<
  BuyerInfo,
  "firstname" | "lastname" | "email" | "phone" | "country" | "residentialAddress"
>): string | null {
  if (!buyer.firstname.trim()) return "Enter first name";
  if (!buyer.lastname.trim()) return "Enter last name";
  if (!buyer.email.trim()) return "Enter email";
  if (!/^\S+@\S+\.\S+$/.test(buyer.email.trim())) return "Enter a valid email";
  if (!buyer.phone.trim()) return "Enter phone";
  if (!/^\d{10}$/.test(buyer.phone.trim())) return "Phone must be 10 digits";
  if (!buyer.country.trim()) return "Enter country";
  if (!buyer.residentialAddress.trim()) return "Enter residential address";
  return null;
}

export async function submitPlotInterest(
  interestTable: string,
  plotTable: string,
  plotId: string,
  customer: {
    firstname: string;
    lastname: string;
    email: string;
    phone: string;
    country: string;
    message: string;
  },
  siteName: string,
) {
  await fetchMobileApi("/api/plot/interest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      interestTable,
      plotTable,
      plotId,
      customer,
      siteName,
    }),
  });
}

export async function updatePlotPrice(table: string, plotId: string, price: number) {
  const { data: current, error: fetchError } = await supabase
    .from(table)
    .select("paidAmount")
    .eq("id", plotId)
    .single();

  if (fetchError) return { data: null, error: fetchError };

  const paidAmount = Number(current?.paidAmount ?? 0);
  return supabase
    .from(table)
    .update({
      plotTotalAmount: price,
      paidAmount,
      remainingAmount: price - paidAmount,
    })
    .eq("id", plotId)
    .select("*")
    .single();
}

export async function updatePlotStatusAdmin(table: string, plotId: string, status: string) {
  return supabase.from(table).update({ status }).eq("id", plotId).select("*").single();
}

export async function updatePlotDetailsAdmin(
  table: string,
  plotId: string,
  payload: AdminPlotUpdate,
) {
  return supabase.from(table).update(payload).eq("id", plotId).select("*").single();
}

export function formatGhs(amount: number) {
  return `GHS ${amount.toLocaleString("en-GH")}`;
}

export function formatAreaSize(size: unknown): string {
  if (size === undefined || size === null || size === "") return "Unknown size";
  const num = Number(size);
  if (Number.isNaN(num) || num <= 0) return "Unknown size";
  return `${num.toFixed(2)} acres`;
}

export function formatStreet(street: unknown): string {
  if (!street) return "";
  return String(street).replace(/\r/g, "").trim();
}
