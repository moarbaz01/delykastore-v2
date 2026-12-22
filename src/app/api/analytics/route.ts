export const dynamic = "force-dynamic";

import { dbConnect } from "@/lib/database";
import { Order } from "@/models/order.model";
import { Product } from "@/models/product.model";
import { User } from "@/models/user.model";
import { getServerSession } from "next-auth";
import { authOptions } from "@/utils/authOptions";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    await dbConnect();

    const session = await getServerSession(authOptions);

    if (!session || session.user?.role !== "admin") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const searchParams = req.nextUrl.searchParams;
    const range = searchParams.get("range") || "all_time";

    // All calendar boundaries use the store's time zone (Asia/Phnom_Penh,
    // UTC+7, no DST), not the server clock (UTC on Vercel).
    const TZ_OFFSET_MS = 7 * 60 * 60 * 1000;
    const now = new Date();
    const local = new Date(now.getTime() + TZ_OFFSET_MS); // read with getUTC*
    const at = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d) - TZ_OFFSET_MS);
    const ly = local.getUTCFullYear();
    const lm = local.getUTCMonth();
    const ld = local.getUTCDate();

    const todayStart = at(ly, lm, ld);
    const yesterdayStart = at(ly, lm, ld - 1);
    const weekStart = at(ly, lm, ld - local.getUTCDay()); // Sunday start
    const monthStart = at(ly, lm, 1);
    const nextMonthStart = at(ly, lm + 1, 1);
    const lastMonthStart = at(ly, lm - 1, 1);

    let startDate: Date | null = null;
    let endDate: Date | null = new Date(now);

    switch (range) {
      case "today":
        startDate = todayStart;
        break;
      case "yesterday":
        startDate = yesterdayStart;
        endDate = new Date(todayStart.getTime() - 1);
        break;
      case "this_week":
        startDate = weekStart;
        break;
      case "this_month":
        startDate = monthStart;
        break;
      case "last_month":
        startDate = lastMonthStart;
        endDate = new Date(monthStart.getTime() - 1);
        break;
      case "all_time":
      default:
        startDate = null;
        endDate = null;
        break;
    }

    const dateMatch = startDate && endDate ? { createdAt: { $gte: startDate, $lte: endDate } } : {};

    const oneWeekAgo = new Date(now);
    oneWeekAgo.setDate(now.getDate() - 7);
    const sixMonthsAgo = new Date(now);
    sixMonthsAgo.setMonth(now.getMonth() - 6);

    // Basic counts
    const [orders, products, customers] = await Promise.all([
      Order.countDocuments(dateMatch),
      Product.countDocuments({ isDeleted: { $ne: true }, ...dateMatch }),
      User.countDocuments(dateMatch),
    ]);

    // Revenue calculations
    const revenueData = await Order.aggregate([
      {
        $match: { status: "success", ...dateMatch },
      },
      {
        $addFields: {
          convertedAmount: {
            $cond: [
              { $eq: [{ $type: "$amount" }, "string"] },
              { $toDouble: { $trim: { input: "$amount", chars: " $" } } },
              "$amount",
            ],
          },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$convertedAmount" },
        },
      },
    ]);

    const weeklySalesMatch = range === "all_time" 
      ? { status: "success", createdAt: { $gte: oneWeekAgo, $lt: now } }
      : { status: "success", ...dateMatch };

    // Weekly sales data
    const weeklySales = await Order.aggregate([
      {
        $match: weeklySalesMatch,
      },
      {
        $addFields: {
          convertedAmount: {
            $cond: [
              { $eq: [{ $type: "$amount" }, "string"] },
              { $toDouble: { $trim: { input: "$amount", chars: " $" } } },
              "$amount",
            ],
          },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          total: { $sum: "$convertedAmount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const monthlySalesMatch = range === "all_time" 
      ? { status: "success", createdAt: { $gte: sixMonthsAgo, $lt: now } }
      : { status: "success", ...dateMatch };

    // Monthly sales data
    const monthlySales = await Order.aggregate([
      {
        $match: monthlySalesMatch,
      },
      {
        $addFields: {
          convertedAmount: {
            $cond: [
              { $eq: [{ $type: "$amount" }, "string"] },
              { $toDouble: { $trim: { input: "$amount", chars: " $" } } },
              "$amount",
            ],
          },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
          total: { $sum: "$convertedAmount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const orderStatusCounts = await Order.aggregate([
      {
        $match: dateMatch
      },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]);

    const topProducts = await Order.aggregate([
      {
        $match: { status: "success", ...dateMatch },
      },
      {
        $addFields: {
          convertedAmount: {
            $cond: [
              { $eq: [{ $type: "$amount" }, "string"] },
              { $toDouble: { $trim: { input: "$amount", chars: " $" } } },
              "$amount",
            ],
          },
        },
      },
      {
        $group: {
          _id: "$product",
          totalSales: { $sum: "$convertedAmount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { totalSales: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "products",
          localField: "_id",
          foreignField: "_id",
          as: "productDetails",
        },
      },
      { $unwind: "$productDetails" },
    ]);

    const revenue = revenueData[0]?.total || 0;

    const amountExpr = {
      $cond: [
        { $eq: [{ $type: "$amount" }, "string"] },
        { $toDouble: { $trim: { input: "$amount", chars: " $" } } },
        "$amount",
      ],
    };
    // Same number of days into last month, for a fair "vs last month" comparison
    const lastMonthSamePoint = new Date(
      Math.min(lastMonthStart.getTime() + (now.getTime() - monthStart.getTime()), monthStart.getTime()),
    );
    const periodData = await Order.aggregate([
      { $match: { status: "success", createdAt: { $gte: lastMonthStart, $lt: nextMonthStart } } },
      { $addFields: { convertedAmount: amountExpr } },
      {
        $group: {
          _id: null,
          today: { $sum: { $cond: [{ $gte: ["$createdAt", todayStart] }, "$convertedAmount", 0] } },
          thisMonth: { $sum: { $cond: [{ $gte: ["$createdAt", monthStart] }, "$convertedAmount", 0] } },
          lastMonthSoFar: {
            $sum: {
              $cond: [
                { $and: [{ $gte: ["$createdAt", lastMonthStart] }, { $lt: ["$createdAt", lastMonthSamePoint] }] },
                "$convertedAmount",
                0,
              ],
            },
          },
        },
      },
    ]);
    const todaysIncome = periodData[0]?.today || 0;
    const monthlyIncome = periodData[0]?.thisMonth || 0;
    const lastMonthSamePeriodIncome = periodData[0]?.lastMonthSoFar || 0;
    const monthLabel = new Date(Date.UTC(ly, lm, 1)).toLocaleString("en-US", { month: "long", timeZone: "UTC" });
    const lastMonthLabel = new Date(Date.UTC(ly, lm - 1, 1)).toLocaleString("en-US", { month: "short", timeZone: "UTC" });

    const data = {
      orders,
      products,
      customers,
      revenue,
      todaysIncome,
      monthlyIncome,
      lastMonthSamePeriodIncome,
      monthLabel,
      lastMonthLabel,
      weeklySales,
      monthlySales,
      topProducts,
      orderStatusCounts,
    };

    return NextResponse.json(data, { status: 200 });
  } catch (error: any) {
    console.error("Error fetching analytics:", error);
    return NextResponse.json(
      { message: "Failed to fetch analytics", error: error.message },
      { status: 500 },
    );
  }
}
