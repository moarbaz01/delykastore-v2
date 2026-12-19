import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/utils/authOptions";
import { dbConnect } from "@/lib/database";
import { Order } from "@/models/order.model";
import "@/models/product.model";
import { applyAluuStatus, fetchAluuOrder, processAluuOrder } from "@/utils/aluu";
import { createOrderLog } from "@/utils/orderLogs";
import { sendTelegramNotification } from "@/utils/telegramNotifier";

// Catches Aluu orders whose webhook never arrived, and orders whose send to
// Aluu ended without a clear answer (timeout / 5xx).
//
// Run it every 5-10 minutes from a scheduler:
//   GET /api/aluu/sync   with header   Authorization: Bearer <CRON_SECRET>
// (Vercel Cron sends this header automatically when CRON_SECRET is set.)
// An admin can also open it while signed in.

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MIN_AGE_MS = 3 * 60 * 1000; // give the webhook a chance first
const MAX_SEND_ATTEMPTS = 5;
const BATCH = 20;

async function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") === `Bearer ${secret}`) return true;
  const session = await getServerSession(authOptions);
  return session?.user?.role === "admin";
}

async function needsAdmin(order: any, reason: string) {
  order.providerStatus = "needs_admin";
  order.failureReason = reason;
  await order.save();
  const productName = order.product?.name || "Aluu order";
  const tg = await sendTelegramNotification(order, `⚠️ ${productName} (Aluu: check manually)`);
  if (tg) {
    order.telegramMessageId = tg.messageId;
    order.telegramChatId = tg.chatId;
    await order.save();
  }
}

export async function GET(req: NextRequest) {
  if (!(await authorized(req))) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (!process.env.ALUU_API_KEY) {
    return NextResponse.json({ message: "ALUU_API_KEY is not configured" }, { status: 500 });
  }

  await dbConnect();
  const orders = await Order.find({
    status: "pending",
    providerStatus: { $nin: [null, "needs_admin"] },
    updatedAt: { $lt: new Date(Date.now() - MIN_AGE_MS) },
  })
    .sort({ updatedAt: 1 })
    .limit(BATCH)
    .populate("product");

  const summary = { checked: 0, completed: 0, failed: 0, resent: 0, stillPending: 0, needsAdmin: 0, errors: 0 };

  for (const order of orders) {
    summary.checked++;
    try {
      const lookup = await fetchAluuOrder(order.transactionId!);

      if ("error" in lookup) {
        summary.errors++;
        order.providerSyncedAt = new Date(); // moves it to the back of the queue
        await order.save();
        continue;
      }

      if (lookup.found) {
        const result = await applyAluuStatus(order, lookup.status, "Aluu sync", lookup.data);
        if (result === "success") summary.completed++;
        else if (result === "failed") summary.failed++;
        else summary.stillPending++;
        continue;
      }

      // Aluu has no such order.
      if (order.providerStatus !== "unknown") {
        // We were told it was accepted, yet Aluu cannot find it: a person must look.
        summary.needsAdmin++;
        await needsAdmin(order, "Aluu accepted this order but now reports it as not found.");
        continue;
      }

      // The first send never got an answer and Aluu never received it, so it is
      // safe to send again. The same partner_orderid makes Aluu reject a duplicate.
      if ((order.providerAttempts || 0) >= MAX_SEND_ATTEMPTS) {
        summary.needsAdmin++;
        await needsAdmin(order, `Could not reach Aluu after ${order.providerAttempts} attempts.`);
        continue;
      }

      const sent = await processAluuOrder(order);
      order.providerAttempts = (order.providerAttempts || 0) + 1;
      order.providerSyncedAt = new Date();
      summary.resent++;
      if (sent.result === "accepted") {
        order.providerStatus = "accepted";
        await order.save();
      } else if (sent.result === "rejected") {
        order.status = "failed";
        order.isProcessing = false;
        order.failureReason = `Aluu rejected the order: ${sent.error}. Customer was charged: refund needed.`;
        await order.save();
        summary.failed++;
      } else {
        await order.save();
      }
    } catch (error: any) {
      summary.errors++;
      console.error("Aluu sync error for order", order._id?.toString(), error?.message);
      await createOrderLog({
        transactionId: order.transactionId,
        orderId: order._id?.toString(),
        provider: "Aluu sync",
        status: "failed",
        errorMessage: error?.message || "Sync error",
      });
    }
  }

  return NextResponse.json({ success: true, ...summary });
}
