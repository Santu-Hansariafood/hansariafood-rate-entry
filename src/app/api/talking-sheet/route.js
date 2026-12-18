import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import ManageCompany from "@/models/ManageCompany";
import TalkingSheet from "@/models/TalkingSheet";
import User from "@/models/User";
import UserCompany from "@/models/UserCompany";
import { verifyApiKey } from "@/middleware/apiKeyMiddleware/apiKeyMiddleware";
import { rateLimitGuard } from "@/lib/apiUtils";

export const dynamic = "force-dynamic";

const getTodayDate = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const getMobileNumber = (mobile) => {
  const value = Number(String(mobile || "").trim());
  return Number.isSafeInteger(value) && value > 0 ? value : null;
};

const unauthorized = () =>
  NextResponse.json({ error: "Unauthorized" }, { status: 401 });

let talkingSheetIndexMigration;

const ensureTalkingSheetIndexes = async () => {
  if (!talkingSheetIndexMigration) {
    talkingSheetIndexMigration = (async () => {
      const indexes = await TalkingSheet.collection.indexes();
      const legacyIndex = indexes.find(
        (index) =>
          index.key.date === 1 &&
          index.key.mobile === 1 &&
          Object.keys(index.key).length === 2,
      );

      if (legacyIndex) {
        try {
          await TalkingSheet.collection.dropIndex(legacyIndex.name);
        } catch (error) {
          if (error.codeName !== "IndexNotFound") throw error;
        }
      }

      await TalkingSheet.collection.createIndex(
        { date: 1, mobile: 1, companyId: 1, location: 1, commodity: 1 },
        { unique: true },
      );
    })().catch((error) => {
      talkingSheetIndexMigration = null;
      throw error;
    });
  }

  await talkingSheetIndexMigration;
};

export async function GET(req) {
  const limited = rateLimitGuard(req, "read");
  if (limited) return limited;
  if (!verifyApiKey(req)) return unauthorized();

  try {
    await connectDB();
    const date = getTodayDate();
    const entries = await TalkingSheet.find({ date })
      .sort({ updatedAt: -1 })
      .select("mobile employeeName companyId company location commodity updatedAt")
      .lean();

    return NextResponse.json({ date, entries }, { status: 200 });
  } catch (error) {
    console.error("GET /api/talking-sheet error:", error);
    return NextResponse.json(
      { error: "Failed to fetch today's talking sheet" },
      { status: 500 },
    );
  }
}

export async function PUT(req) {
  const limited = rateLimitGuard(req, "write");
  if (limited) return limited;
  if (!verifyApiKey(req)) return unauthorized();

  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const mobileNumber = getMobileNumber(body.mobile);
    const companyId = String(body.companyId || "");
    const location =
      typeof body.location === "string" ? body.location.trim() : "";
    const commodity =
      typeof body.commodity === "string" ? body.commodity.trim() : "";

    if (
      !mobileNumber ||
      !mongoose.isValidObjectId(companyId) ||
      !location ||
      !commodity
    ) {
      return NextResponse.json(
        { error: "Employee, company, location, and commodity are required" },
        { status: 400 },
      );
    }

    await connectDB();
    await ensureTalkingSheetIndexes();
    const mobile = String(mobileNumber);
    const [user, assignments, company] = await Promise.all([
      User.findOne({ mobile: mobileNumber }).select("name").lean(),
      UserCompany.findOne({ mobile }).select("companies").lean(),
      ManageCompany.findById(companyId).select("name commodities").lean(),
    ]);

    if (!user || !assignments || !company) {
      return NextResponse.json(
        { error: "Employee or assigned company not found" },
        { status: 404 },
      );
    }

    const assignedCompany = assignments.companies.find(
      (assignment) =>
        assignment.companyId?.toString() === companyId,
    );
    const isAssignedLocation =
      assignedCompany?.locations?.includes(location) || false;
    const isAvailableCommodity =
      company.commodities?.includes(commodity) || false;

    if (!isAssignedLocation || !isAvailableCommodity) {
      return NextResponse.json(
        { error: "Select an assigned location and a company commodity" },
        { status: 400 },
      );
    }

    const entry = await TalkingSheet.findOneAndUpdate(
      {
        date: getTodayDate(),
        mobile,
        companyId: company._id,
        location,
        commodity,
      },
      {
        $set: {
          employeeName: user.name,
          company: company.name,
        },
      },
      { new: true, upsert: true, runValidators: true },
    ).lean();

    return NextResponse.json({ entry }, { status: 200 });
  } catch (error) {
    console.error("PUT /api/talking-sheet error:", error);
    return NextResponse.json(
      { error: "Failed to update talking sheet" },
      { status: 500 },
    );
  }
}

export async function DELETE(req) {
  const limited = rateLimitGuard(req, "write");
  if (limited) return limited;
  if (!verifyApiKey(req)) return unauthorized();

  try {
    const body = await req.json().catch(() => null);
    const mobileNumber = getMobileNumber(body?.mobile);
    const entryId = body?.entryId;
    if (!mobileNumber) {
      return NextResponse.json(
        { error: "A valid employee mobile number is required" },
        { status: 400 },
      );
    }
    if (entryId && !mongoose.isValidObjectId(entryId)) {
      return NextResponse.json(
        { error: "A valid talking sheet entry ID is required" },
        { status: 400 },
      );
    }

    await connectDB();
    const filter = {
      date: getTodayDate(),
      mobile: String(mobileNumber),
    };
    if (entryId) filter._id = entryId;
    await TalkingSheet.deleteOne(filter);

    return NextResponse.json(
      { message: "Talking sheet entry cleared", date: getTodayDate() },
      { status: 200 },
    );
  } catch (error) {
    console.error("DELETE /api/talking-sheet error:", error);
    return NextResponse.json(
      { error: "Failed to clear talking sheet entry" },
      { status: 500 },
    );
  }
}
