import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import SaudaEntry from "@/models/SaudaEntry";
import Rate from "@/models/Rate";
import User from "@/models/User";
import { verifyApiKey } from "@/middleware/apiKeyMiddleware/apiKeyMiddleware";
import { cachedJson, rateLimitGuard } from "@/lib/apiUtils";

export async function GET(request) {
  const limited = rateLimitGuard(request, "read");
  if (limited) return limited;

  await connectDB();
  if (!verifyApiKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || "7days";

    const dailyData = [];
    let loopCount = period === "14days" ? 14 : 7;

    if (period === "monthly") {
      for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        date.setDate(1);
        date.setHours(0, 0, 0, 0);

        const nextMonth = new Date(date);
        nextMonth.setMonth(nextMonth.getMonth() + 1);

        const monthName = date.toLocaleDateString("en-IN", {
          month: "short",
          year: "numeric",
        });

        const rateEntries = await Rate.countDocuments({
          newRateDate: { $gte: date, $lt: nextMonth },
        });

        const monthYearRegex = new RegExp(
          `^\\d{2}-${String(date.getMonth() + 1).padStart(2, "0")}-${date.getFullYear()}$`,
        );

        const saudaEntries = await SaudaEntry.find({
          date: { $regex: monthYearRegex },
        });

        let saudasDone = 0;
        let totalTons = 0;
        saudaEntries.forEach((entry) => {
          if (entry.saudaEntries) {
            for (const saudaList of entry.saudaEntries.values()) {
              saudasDone += saudaList.length;
              saudaList.forEach((s) => {
                totalTons += Number(s.tons) || 0;
              });
            }
          }
        });

        dailyData.push({
          date: monthName,
          displayDate: monthName,
          rateEntries,
          saudasDone,
          totalTons: Math.round(totalTons),
        });
      }
    } else {
      for (let i = loopCount - 1; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        date.setHours(0, 0, 0, 0);

        const nextDay = new Date(date);
        nextDay.setDate(nextDay.getDate() + 1);

        const dayStr = `${String(date.getDate()).padStart(2, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${date.getFullYear()}`;

        const rateEntries = await Rate.countDocuments({
          newRateDate: { $gte: date, $lt: nextDay },
        });

        const saudaEntries = await SaudaEntry.find({
          date: dayStr,
        });

        let saudasDone = 0;
        let totalTons = 0;
        saudaEntries.forEach((entry) => {
          if (entry.saudaEntries) {
            for (const saudaList of entry.saudaEntries.values()) {
              saudasDone += saudaList.length;
              saudaList.forEach((s) => {
                totalTons += Number(s.tons) || 0;
              });
            }
          }
        });

        dailyData.push({
          date: dayStr,
          displayDate: date.toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
          }),
          rateEntries,
          saudasDone,
          totalTons: Math.round(totalTons),
        });
      }
    }

    const totalRateEntries = dailyData.reduce(
      (acc, curr) => acc + curr.rateEntries,
      0,
    );
    const totalSaudasDone = dailyData.reduce(
      (acc, curr) => acc + curr.saudasDone,
      0,
    );
    const totalTonsDone = dailyData.reduce(
      (acc, curr) => acc + curr.totalTons,
      0,
    );

    const [recentSaudas, recentRates] = await Promise.all([
      SaudaEntry.find().sort({ createdAt: -1 }).limit(5).lean(),
      Rate.find({ mobile: { $exists: true, $nin: ["", null] } })
        .sort({ updatedAt: -1 })
        .limit(10)
        .select("company location commodity mobile newRate updatedAt")
        .lean(),
    ]);

    const normalizeMobile = (mobile) => {
      const value = Number(String(mobile || "").trim());
      return Number.isSafeInteger(value) && value > 0 ? String(value) : "";
    };
    const mobiles = [
      ...recentSaudas.map((entry) => entry.mobile),
      ...recentRates.map((rate) => rate.mobile),
    ]
      .map(normalizeMobile)
      .filter(Boolean);
    const users = await User.find(
      { mobile: { $in: [...new Set(mobiles)].map(Number) } },
      { mobile: 1, name: 1 },
    ).lean();
    const employeeNames = new Map(
      users.map((user) => [normalizeMobile(user.mobile), user.name]),
    );

    const worksDone = [];
    recentSaudas.forEach((doc) => {
      if (doc.saudaEntries) {
        Object.entries(doc.saudaEntries).forEach(([unit, list]) => {
          list.forEach((item) => {
            worksDone.push({
              company: doc.company,
              unit: item.unit || unit,
              commodity: item.commodity,
              tons: item.tons,
              employee:
                employeeNames.get(normalizeMobile(doc.mobile)) ||
                "Unknown employee",
              date: doc.date,
              type: "Sauda",
              timestamp: doc.createdAt,
            });
          });
        });
      }
    });

    recentRates.forEach((rate) => {
      worksDone.push({
        company: rate.company,
        unit: rate.location,
        commodity: rate.commodity,
        rate: rate.newRate,
        employee:
          employeeNames.get(normalizeMobile(rate.mobile)) || "Unknown employee",
        type: "Rate",
        timestamp: rate.updatedAt,
      });
    });

    const sortedWorks = worksDone
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 10);

    return cachedJson(
      {
        success: true,
        data: {
          dailyData,
          summary: {
            totalRateEntries,
            totalSaudasDone,
            totalTonsDone,
            conversionRate:
              totalRateEntries > 0
                ? ((totalSaudasDone / totalRateEntries) * 100).toFixed(2)
                : 0,
          },
          worksDone: sortedWorks,
        },
      },
      { maxAge: 60, staleWhileRevalidate: 300 },
    );
  } catch (error) {
    console.error("Error fetching weekly summary:", error);
    return NextResponse.json(
      { error: "Failed to fetch weekly summary" },
      { status: 500 },
    );
  }
}
