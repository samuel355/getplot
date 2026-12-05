import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { getBearerUserId } from "@/lib/mobileAuth";

export const dynamic = "force-dynamic";

const LAND_MANAGEMENT_ROLES = ["chief", "chief_asst", "land_manager"];

export async function POST(request) {
  try {
    const authObj = await auth();
    const requesterId = (await getBearerUserId(request)) || authObj.userId;

    if (!requesterId) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const client = await clerkClient();
    const requester = await client.users.getUser(requesterId);
    const requesterRole = requester.publicMetadata?.role;
    const allowedRoles = ["admin", "sysadmin"];

    const isAllowedByRole = requesterRole && allowedRoles.includes(requesterRole);
    const isAllowedByEmail =
      requester.primaryEmailAddress?.emailAddress === "samueloseiboatenglistowell57@gmail.com";

    if (!isAllowedByRole && !isAllowedByEmail) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { userId, firstName, lastName, username, password, newRole, area, banned } =
      await request.json();

    if (
      !userId ||
      [firstName, lastName, username, password, newRole, banned].every(
        (value) => value === undefined,
      )
    ) {
      return NextResponse.json(
        { error: "User ID and at least one field are required" },
        { status: 400 },
      );
    }

    // Land-management roles must be assigned to a site/area.
    if (LAND_MANAGEMENT_ROLES.includes(newRole) && !area) {
      return NextResponse.json({ error: "Area is required for land management roles" }, { status: 400 });
    }
    if (password !== undefined && password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
    }

    // Determine area based on role - CLEAR area for non-land-management roles
    const finalArea = LAND_MANAGEMENT_ROLES.includes(newRole) ? area : "";

    const targetUser = await client.users.getUser(userId);
    const publicMetadata = { ...targetUser.publicMetadata };
    if (newRole !== undefined) publicMetadata.role = newRole;
    if (newRole !== undefined) publicMetadata.area = finalArea;
    if (banned !== undefined) publicMetadata.banned = banned;

    const updates = { publicMetadata };
    if (firstName !== undefined) updates.firstName = firstName.trim();
    if (lastName !== undefined) updates.lastName = lastName.trim();
    if (username !== undefined) updates.username = username.trim().toLowerCase();
    if (password !== undefined) {
      updates.password = password;
      updates.signOutOfOtherSessions = true;
    }

    const user = await client.users.updateUser(userId, updates);

    return NextResponse.json(user, { status: 200 });
  } catch (error) {
    console.error("Error updating user role:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
