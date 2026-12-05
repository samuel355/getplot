import { auth, clerkClient } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import {
  resolveSuperadminUserId,
  transferPropertiesToSuperadmin,
} from "@/lib/accountDeletion";
import { getBearerUserId } from "@/lib/mobileAuth";

export async function DELETE(request) {
  try {
    const { userId: sessionUserId } = await auth();
    const userId = (await getBearerUserId(request)) || sessionUserId;
    if (!userId) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const client = await clerkClient();
    const superadminUserId = await resolveSuperadminUserId(client, userId);
    await transferPropertiesToSuperadmin(userId, superadminUserId);
    await client.users.deleteUser(userId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Account deletion failed:", error);
    return NextResponse.json({ error: "Unable to delete account" }, { status: 500 });
  }
}
