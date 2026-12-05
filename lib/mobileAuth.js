import { verifyToken } from "@clerk/clerk-sdk-node";

export async function getBearerUserId(request) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return null;

  const token = authorization.slice("Bearer ".length);
  try {
    const payload = await verifyToken(token, {
      secretKey: process.env.CLERK_SECRET_KEY,
    });
    return payload.sub || null;
  } catch (error) {
    console.error("[MobileAuth] Bearer token verification failed:", error?.message || error);
    return null;
  }
}
