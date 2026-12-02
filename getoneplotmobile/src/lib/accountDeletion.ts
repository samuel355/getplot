import { createClient } from "@supabase/supabase-js";

const DEFAULT_SUPERADMIN_EMAIL = "samueloseiboatenglistowell57@gmail.com";

function getSupabaseAdmin() {
  const url =
    process.env.SUPABASE_URL ||
    process.env.EXPO_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Supabase server credentials are not configured.");
  }

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function resolveSuperadminUserId(
  clerkClient: { users: { getUserList: (params: object) => Promise<{ data?: Array<{ id: string }> }> } },
  deletedUserId: string,
) {
  const configuredId = process.env.SUPERADMIN_CLERK_USER_ID;
  if (configuredId) {
    if (configuredId === deletedUserId) {
      throw new Error("The configured superadmin cannot be the account being deleted.");
    }
    return configuredId;
  }

  const email = process.env.SUPERADMIN_EMAIL || DEFAULT_SUPERADMIN_EMAIL;
  const result = await clerkClient.users.getUserList({
    emailAddress: [email],
    limit: 1,
  });
  const superadmin = result.data?.[0];
  if (!superadmin?.id || superadmin.id === deletedUserId) {
    throw new Error("Superadmin account could not be resolved.");
  }

  return superadmin.id;
}

export async function transferPropertiesToSuperadmin(
  fromUserId: string,
  superadminUserId: string,
) {
  const { error } = await getSupabaseAdmin()
    .from("properties")
    .update({
      user_id: superadminUserId,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", fromUserId);

  if (error) {
    throw new Error(`Could not transfer properties: ${error.message}`);
  }
}
