import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import SaudaEntry from "@/models/SaudaEntry";
import SaudaStatus from "@/models/SaudaStatus";
import { verifyApiKey } from "@/middleware/apiKeyMiddleware/apiKeyMiddleware";
import { rateLimitGuard } from "@/lib/apiUtils";
import {
  getGroupNamesByCompanyNames,
  normalizeGroupCompanyName,
} from "@/lib/companyGroupNotifications";

export async function GET(req) {
  const limited = rateLimitGuard(req, "read");
  if (limited) return limited;

  await connectDB();
  if (!verifyApiKey(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date");

    if (!date) {
      return NextResponse.json({ error: "Date is required" }, { status: 400 });
    }

    const rawPage = Number(searchParams.get("page") || 1);
    const rawLimit = Number(searchParams.get("limit") || 50);
    const page =
      Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(Math.floor(rawLimit), 100)
        : 50;
    const search = searchParams.get("search")?.trim();
    const skip = (page - 1) * limit;
    const escapedSearch = search?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const [result] = await SaudaEntry.aggregate([
      { $match: { date } },
      {
        $project: {
          _id: 1,
          company: 1,
          saudaEntries: {
            $objectToArray: { $ifNull: ["$saudaEntries", {}] },
          },
        },
      },
      { $unwind: "$saudaEntries" },
      { $unwind: "$saudaEntries.v" },
      ...(escapedSearch
        ? [
          {
            $match: {
              "saudaEntries.v.saudaNo": {
                $regex: escapedSearch,
                $options: "i",
              },
            },
          },
        ]
        : []),
      {
        $project: {
          _id: 1,
          buyerCompany: "$company",
          consignee: "$saudaEntries.k",
          saudaNo: { $ifNull: ["$saudaEntries.v.saudaNo", ""] },
          commodity: { $ifNull: ["$saudaEntries.v.commodity", ""] },
          sellerCompany: { $ifNull: ["$saudaEntries.v.sellerCompany", ""] },
          tons: { $ifNull: ["$saudaEntries.v.tons", ""] },
          loadingFrom: { $ifNull: ["$saudaEntries.v.loadingFrom", ""] },
          finalRate: { $ifNull: ["$saudaEntries.v.finalRate", ""] },
          deliveryDate: { $ifNull: ["$saudaEntries.v.deliveryDate", ""] },
          others: { $ifNull: ["$saudaEntries.v.others", ""] },
        },
      },
      {
        $addFields: {
          _saudaSort: {
            $convert: {
              input: {
                $arrayElemAt: [{ $split: ["$saudaNo", "-"] }, -1],
              },
              to: "long",
              onError: 0,
              onNull: 0,
            },
          },
        },
      },
      {
        $facet: {
          entries: [
            {
              $sort: {
                _saudaSort: 1,
                saudaNo: 1,
                buyerCompany: 1,
                consignee: 1,
                _id: 1,
              },
            },
            { $skip: skip },
            { $limit: limit },
          ],
          total: [{ $count: "count" }],
        },
      },
    ]);

    const entries = result?.entries || [];
    const total = result?.total?.[0]?.count || 0;
    const groupNamesByCompany = await getGroupNamesByCompanyNames(
      entries.map((entry) => entry.buyerCompany),
    );
    const saudaNos = entries.map((entry) => entry.saudaNo).filter(Boolean);
    const statuses = saudaNos.length
      ? await SaudaStatus.find({ saudaNo: { $in: saudaNos } })
        .select("saudaNo status")
        .lean()
      : [];
    const statusBySaudaNo = new Map(
      statuses.map((status) => [status.saudaNo, status.status]),
    );
    const entriesWithGroups = entries.map((entry, index) => ({
      ...entry,
      sl: skip + index + 1,
      unit: entry.consignee?.split("-")[0] || "",
      consigneeName: entry.consignee?.split("-")[0] || "",
      groupName:
        (groupNamesByCompany.get(
          normalizeGroupCompanyName(entry.buyerCompany),
        ) || []).join(", "),
      status: statusBySaudaNo.get(entry.saudaNo) || "Pending",
    }));

    return NextResponse.json(
      {
        entries: entriesWithGroups,
        total,
        page,
        pageSize: limit,
        totalPages: Math.ceil(total / limit),
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Error in GET /sauda/get-by-date:", error);
    return NextResponse.json(
      { error: "Error fetching sauda entries" },
      { status: 500 },
    );
  }
}
