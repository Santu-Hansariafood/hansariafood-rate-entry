import { NextResponse } from "next/server";
import ManageCompany from "@/models/ManageCompany";
import RateHistory from "@/models/RateHistory";
import { connectDB } from "@/lib/mongodb";
import { verifyApiKey } from "@/middleware/apiKeyMiddleware/apiKeyMiddleware";
import { rateLimitGuard } from "@/lib/apiUtils";

const RATE_TABLES = {
  soya: {
    visibilityField: "isSoyaVisible",
    commodities: [
      "SBM 46%",
      "SBM 47%",
      "SBM 48%",
      "SBM 49%",
      "SBM 50%",
      "SBM 51%",
    ],
  },
  mdoc: {
    visibilityField: "isMDOCVisible",
    commodities: ["M DOC", "Maize Ddgs Doc"],
  },
  ddgs: {
    visibilityField: "isDDGSVisible",
    commodities: ["Maize DDGS", "Rice DDGS", "Mix DDGS"],
  },
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function GET(req) {
  const limited = rateLimitGuard(req, "read");
  if (limited) return limited;

  if (!verifyApiKey(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");
    const date = searchParams.get("date");
    const search = searchParams.get("search")?.trim() || "";
    const table = RATE_TABLES[type];

    if (!table || !date) {
      return NextResponse.json(
        { error: "A valid type and date are required" },
        { status: 400 },
      );
    }

    const companyFilter = {
      type: "seller",
      commodities: { $in: table.commodities },
      [table.visibilityField]: true,
    };
    const companies = await ManageCompany.find(companyFilter)
      .select("_id name")
      .lean();
    if (companies.length === 0) {
      return NextResponse.json({ rows: [] }, { status: 200 });
    }

    const companyIds = companies.map((company) => company._id);
    const companyNameById = new Map(
      companies.map((company) => [String(company._id), company.name]),
    );
    const companyNameRegex = search
      ? new RegExp(escapeRegex(search), "i")
      : null;
    const nameSearchIds = search
      ? companies
          .filter((company) => companyNameRegex.test(company.name || ""))
          .map((company) => company._id)
      : [];
    const rateFilter = {
      companyId: { $in: companyIds },
      commodity: { $in: table.commodities },
      "history.date": date,
    };
    if (search) {
      rateFilter.$or = [
        { location: { $regex: escapeRegex(search), $options: "i" } },
        { companyId: { $in: nameSearchIds } },
      ];
    }

    const rates = await RateHistory.aggregate([
      { $match: rateFilter },
      { $unwind: "$history" },
      { $match: { "history.date": date } },
      {
        $project: {
          companyId: 1,
          location: 1,
          commodity: 1,
          oldRate: "$history.oldRate",
          tempRates: "$history.tempRates",
          newRate: "$history.finalRate",
        },
      },
      { $sort: { location: 1, commodity: 1 } },
    ]);

    return NextResponse.json(
      {
        rows: rates
          .map((rate) => ({
            ...rate,
            company: companyNameById.get(String(rate.companyId)) || "",
          }))
          .sort(
            (left, right) =>
              left.company.localeCompare(right.company) ||
              left.location.localeCompare(right.location),
          ),
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("GET /ratehistory/table error:", error);
    return NextResponse.json(
      { error: "Failed to fetch rate table rows" },
      { status: 500 },
    );
  }
}
