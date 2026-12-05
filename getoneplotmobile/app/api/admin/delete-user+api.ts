import { createClerkClient, verifyToken } from "@clerk/backend";

const secretKey = process.env.CLERK_SECRET_KEY;
const clerkClient = createClerkClient({ secretKey });
const ALLOWED_EMAIL = "samueloseiboatenglistowell57@gmail.com";
const ADMIN_ROLES = ["admin", "sysadmin"];

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const payload = await verifyToken(authHeader.slice("Bearer ".length), { secretKey });
    const requesterId = payload.sub as string;
    const requester = await clerkClient.users.getUser(requesterId);
    const role = requester.publicMetadata?.role;
    const email =
      requester.primaryEmailAddress?.emailAddress || requester.emailAddresses?.[0]?.emailAddress;

    if (!(role && ADMIN_ROLES.includes(role as string)) && email !== ALLOWED_EMAIL) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const { userId } = await request.json();
    if (!userId) return Response.json({ error: "User ID is required" }, { status: 400 });
    if (userId === requesterId) {
      return Response.json(
        { error: "You cannot delete your own admin account here" },
        { status: 400 },
      );
    }

    await clerkClient.users.deleteUser(userId);
    return Response.json({ success: true });
  } catch (error: any) {
    console.error("Error deleting user in mobile API:", error);
    return Response.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
