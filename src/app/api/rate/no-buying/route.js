import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyApiKey } from "@/middleware/apiKeyMiddleware/apiKeyMiddleware";
import { rateLimitGuard } from "@/lib/apiUtils";
import { queueNoBuyingNotification } from "@/lib/hansariaMessages";
import NoBuyingNotification from "@/models/NoBuyingNotification";
import { emitNotification } from "@/lib/socket";

const getTodayInIndia = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const getCurrentTimeInIndia = (date) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function GET(req) {
  const limited = rateLimitGuard(req, "read");
  if (limited) return limited;

  try {
    await connectDB();
    if (!verifyApiKey(req)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const company = new URL(req.url).searchParams.get("company")?.trim();
    if (!company) {
      return NextResponse.json(
        { error: "Company is required" },
        { status: 400 },
      );
    }

    const companyPattern = new RegExp(`^${escapeRegex(company)}$`, "i");
    const locations = await NoBuyingNotification.find({
      company: { $regex: companyPattern },
      date: getTodayInIndia(),
      active: { $ne: false },
    })
      .distinct("location");

    return NextResponse.json({ locations });
  } catch (error) {
    console.error("Failed to load No Buying locations:", error);
    return NextResponse.json(
      { error: error.message || "Failed to load No Buying locations" },
      { status: 500 },
    );
  }
}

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
    const date = getTodayInIndia();
    const updateTime = getCurrentTimeInIndia(now);
    const notificationFilter = {
      company: { $regex: new RegExp(`^${escapeRegex(company)}$`, "i") },
      location: { $regex: new RegExp(`^${escapeRegex(location)}$`, "i") },
      date,
    };
    const existing = await NoBuyingNotification.find(notificationFilter);
    const currentlyActive = existing.some(
      (notification) => notification.active !== false,
    );
    const active = !currentlyActive;
    let notification;
    if (existing.length > 0) {
      notification = existing[0];
      await NoBuyingNotification.updateMany(notificationFilter, {
        $set: { active, updateTime, updatedAt: now },
      });
    } else {
      notification = await NoBuyingNotification.create({
        company,
        location,
        date,
        updateTime,
        active,
        createdAt: now,
        updatedAt: now,
      });
    }

    emitNotification({
      type: "rate",
      data: {
        notificationType: "no-buying",
        active,
        company,
        location,
        commodity: "no buying",
        rate: "no buying",
        date,
        updateTime,
      },
    });

    if (!active) {
      return NextResponse.json({
        notification: {
          id: notification._id.toString(),
          active: false,
        },
        notificationDelivery: {
          queued: false,
          queuedRecipients: 0,
          skipped: 0,
          status: "reopened",
          deliveryConfirmed: false,
        },
      });
    }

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
      notification: {
        id: notification._id.toString(),
        active: true,
      },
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
