import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import UserCompany from "@/models/UserCompany";
import { verifyApiKey } from "@/middleware/apiKeyMiddleware/apiKeyMiddleware";
import { rateLimitGuard } from "@/lib/apiUtils";

export async function POST(req) {
  const limited = rateLimitGuard(req, "write");
  if (limited) return limited;

  if (!verifyApiKey(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { mobile, companies } = body;

    if (!mobile) {
      return NextResponse.json(
        { error: "Mobile number is required" },
        { status: 400 },
      );
    }

    if (!companies || !Array.isArray(companies) || companies.length === 0) {
      return NextResponse.json(
        { error: "Companies array is required" },
        { status: 400 },
      );
    }

    for (const company of companies) {
      if (
        !company.companyId ||
        !Array.isArray(company.locations) ||
        company.locations.length === 0
      ) {
        return NextResponse.json(
          { error: "Invalid company data structure" },
          { status: 400 },
        );
      }
    }

    await connectDB();

    let existingUserCompany = await UserCompany.findOne({ mobile });

    if (existingUserCompany) {
      const results = [];
      for (const newCompany of companies) {
        const existingCompany = existingUserCompany.companies.find(
          (c) => c.companyId.toString() === newCompany.companyId,
        );

        if (existingCompany) {
          const newLocations = newCompany.locations.filter(
            (loc) => !existingCompany.locations.includes(loc),
          );

          if (newLocations.length > 0) {
            existingCompany.locations.push(...newLocations);
            results.push({
              companyId: newCompany.companyId,
              added: newLocations.length,
            });
          } else {
            results.push({
              companyId: newCompany.companyId,
              added: 0,
              message: "No new locations",
            });
          }
        } else {
          existingUserCompany.companies.push(newCompany);
          results.push({
            companyId: newCompany.companyId,
            added: newCompany.locations.length,
          });
        }
      }
      await existingUserCompany.save();
      return NextResponse.json(
        {
          message: "Companies and locations updated successfully",
          results,
        },
        { status: 200 },
      );
    } else {
      await UserCompany.create({ mobile, companies });
      return NextResponse.json(
        {
          message: "Companies and locations assigned successfully",
          results: companies.map((c) => ({
            companyId: c.companyId,
            added: c.locations.length,
          })),
        },
        { status: 201 },
      );
    }
  } catch (error) {
    console.error("Error in POST /api/user-companies:", error);
    return NextResponse.json(
      { error: "Server error: " + error.message },
      { status: 500 },
    );
  }
}

export async function PUT(req) {
  const limited = rateLimitGuard(req, "write");
  if (limited) return limited;

  if (!verifyApiKey(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { mobile, companies } = await req.json();
    if (!mobile || !Array.isArray(companies)) {
      return NextResponse.json(
        { error: "Mobile number and companies array are required" },
        { status: 400 },
      );
    }

    for (const company of companies) {
      if (
        !company ||
        !company.companyId ||
        !Array.isArray(company.locations) ||
        company.locations.length === 0 ||
        company.locations.some(
          (location) =>
            typeof location !== "string" || !location.trim(),
        )
      ) {
        return NextResponse.json(
          { error: "Invalid company data structure" },
          { status: 400 },
        );
      }
    }

    await connectDB();

    if (companies.length === 0) {
      await UserCompany.deleteOne({ mobile });
      return NextResponse.json(
        { message: "Company and location assignments cleared", companies: [] },
        { status: 200 },
      );
    }

    const updatedUserCompany = await UserCompany.findOneAndUpdate(
      { mobile },
      { $set: { companies } },
      { new: true, upsert: true, runValidators: true },
    );

    return NextResponse.json(
      {
        message: "Company and location assignments updated successfully",
        companies: updatedUserCompany.companies,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Error in PUT /api/user-companies:", error);
    return NextResponse.json(
      { error: "Server error: " + error.message },
      { status: 500 },
    );
  }
}

export async function GET(req) {
  const limited = rateLimitGuard(req, "read");
  if (limited) return limited;

  if (!verifyApiKey(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const mobile = searchParams.get("mobile");

    if (!mobile) {
      return NextResponse.json(
        { error: "Mobile number is required" },
        { status: 400 },
      );
    }

    await connectDB();

    const userCompany = await UserCompany.findOne({ mobile })
      .populate("companies.companyId", "name location commodities")
      .lean();

    if (!userCompany) {
      return NextResponse.json(
        { error: "No companies assigned to this mobile number" },
        { status: 404 },
      );
    }

    return NextResponse.json(userCompany);
  } catch (error) {
    console.error("Error in GET /api/user-companies:", error);
    return NextResponse.json(
      { error: "Server error: " + error.message },
      { status: 500 },
    );
  }
}
