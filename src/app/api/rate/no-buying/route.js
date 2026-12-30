import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyApiKey } from "@/middleware/apiKeyMiddleware/apiKeyMiddleware";
import { rateLimitGuard } from "@/lib/apiUtils";
import { queueNoBuyingNotification } from "@/lib/hansariaMessages";

export async function POST(req) {
  const limited = rateLimitGuard(req, "write");
  if (limited) return limited;

  try {
    await connectDB();
    if (!verifyApiKey(req)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const company = String(body.company || "").trim();
    if (!company) {
      return NextResponse.json(
        { error: "Company is required" },
        { status: 400 },
      );
    }

    const notificationDelivery = await queueNoBuyingNotification(company);
    return NextResponse.json({ notificationDelivery });
  } catch (error) {
    console.error("Failed to queue No Buying notification:", error);
    return NextResponse.json(
      { error: error.message || "Failed to queue No Buying notification" },
      { status: 500 },
    );
  }
}
