import { createClerkClient, verifyToken } from "@clerk/backend";
import {
  resolveSuperadminUserId,
  transferPropertiesToSuperadmin,
} from "../../../../lib/accountDeletion.js";

const secretKey = process.env.CLERK_SECRET_KEY;
const clerkClient = createClerkClient({ secretKey });

export async function DELETE(request: Request) {
  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return Response.json({ error: "Not authenticated" }, { status: 401 });
    }

    const token = authHeader.slice("Bearer ".length);
    const payload = await verifyToken(token, { secretKey });
    const userId = payload.sub;
    if (!userId) {
      return Response.json({ error: "Invalid or expired session" }, { status: 401 });
    }

    const superadminUserId = await resolveSuperadminUserId(clerkClient, userId);
    await transferPropertiesToSuperadmin(userId, superadminUserId);
    await clerkClient.users.deleteUser(userId);
    return Response.json({ success: true });
  } catch (error) {
    console.error("Error in mobile account deletion:", error);
    return Response.json({ error: "Unable to delete account" }, { status: 500 });
  }
}
