import { NextResponse } from "next/server";
import { verifyApiKey } from "@/middleware/apiKeyMiddleware/apiKeyMiddleware";
import { rateLimitGuard } from "@/lib/apiUtils";
import { testHansariaConnection } from "@/lib/hansariaMessages";

export async function GET(req) {
  const limited = rateLimitGuard(req, "read");
  if (limited) return limited;

  if (!verifyApiKey(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await testHansariaConnection();
    return NextResponse.json(
      {
        connected: true,
        message:
          "HansariaConnect accepted the API key. Recipient message delivery is not verified by this check.",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("HansariaConnect connection test failed:", error.message);
    return NextResponse.json(
      { connected: false, error: error.message },
      {
        status: error.message.startsWith("Missing message API configuration")
          ? 503
          : 502,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
