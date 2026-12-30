import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyApiKey } from "@/middleware/apiKeyMiddleware/apiKeyMiddleware";
import { rateLimitGuard } from "@/lib/apiUtils";
import { queueNoBuyingNotification } from "@/lib/hansariaMessages";
import NoBuyingNotification from "@/models/NoBuyingNotification";
import { emitNotification } from "@/lib/socket";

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
    const location = String(body.location || "").trim();
    if (!company || !location) {
      return NextResponse.json(
        { error: "Company and location are required" },
        { status: 400 },
      );
    }

    const now = new Date();
    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const updateTime = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(now);
    const notification = await NoBuyingNotification.create({
      company,
      location,
      date,
      updateTime,
      createdAt: now,
      updatedAt: now,
    });

    emitNotification({
      type: "rate",
      data: {
        notificationType: "no-buying",
        company,
        location,
        commodity: "no buying",
        rate: "no buying",
        date,
        updateTime,
      },
    });

    let notificationDelivery;
    try {
      notificationDelivery = await queueNoBuyingNotification(company);
    } catch (error) {
      console.error("Failed to queue No Buying SMS:", error);
      notificationDelivery = {
        queued: (error.queuedRecipients || 0) > 0,
        queuedRecipients: error.queuedRecipients || 0,
        failedRecipients: error.failedRecipients || 0,
        skipped: error.skipped || 0,
        jobs: error.jobs || [],
        error: error.message || "Failed to queue No Buying SMS",
      };
    }

    return NextResponse.json({
      notification: { id: notification._id.toString() },
      notificationDelivery,
    });
  } catch (error) {
    console.error("Failed to queue No Buying notification:", error);
    return NextResponse.json(
      { error: error.message || "Failed to queue No Buying notification" },
      { status: 500 },
    );
  }
}
