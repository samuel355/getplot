import { auth, clerkClient } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getBearerUserId } from "@/lib/mobileAuth";

export const dynamic = "force-dynamic";

const ADMIN_ROLES = ["admin", "sysadmin"];
const ALLOWED_EMAIL = "samueloseiboatenglistowell57@gmail.com";

export async function POST(request) {
  try {
    const { userId: sessionUserId } = await auth();
    const requesterId = (await getBearerUserId(request)) || sessionUserId;

    if (!requesterId) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const client = await clerkClient();
    const requester = await client.users.getUser(requesterId);
    const role = requester.publicMetadata?.role;
    const email =
      requester.primaryEmailAddress?.emailAddress || requester.emailAddresses?.[0]?.emailAddress;

    if (!(role && ADMIN_ROLES.includes(role)) && email !== ALLOWED_EMAIL) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { userId } = await request.json();
    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 });
    }
    if (userId === requesterId) {
      return NextResponse.json(
        { error: "You cannot delete your own admin account here" },
        { status: 400 },
      );
    }

    await client.users.deleteUser(userId);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Error deleting user in mobile API:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 },
    );
  }
}
