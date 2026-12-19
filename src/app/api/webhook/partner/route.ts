import { NextResponse } from "next/server";
import { Order } from "@/models/order.model";
import { dbConnect } from "@/lib/database";
import crypto from "crypto";
import { applyAluuStatus } from "@/utils/aluu";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const timestamp = req.headers.get("X-Webhook-Timestamp");
    const signature = req.headers.get("X-Webhook-Signature");
    const secret = process.env.ALUU_SECRET_KEY;

    if (!timestamp || !signature || !secret) {
      return NextResponse.json({ success: false, message: "Missing headers or secret" }, { status: 400 });
    }

    const now = Math.floor(Date.now() / 1000);
    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || Math.abs(now - ts) > 300) {
      return NextResponse.json({ success: false, message: "Stale webhook timestamp" }, { status: 400 });
    }

    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${timestamp}.${rawBody}`)
      .digest("hex");

    // timingSafeEqual throws when lengths differ, so check the length first;
    // otherwise a malformed signature becomes a 500 instead of a 401.
    const expectedBuf = Buffer.from(expected, "utf8");
    const givenBuf = Buffer.from(String(signature || ""), "utf8");
    const ok =
      expectedBuf.length === givenBuf.length &&
      crypto.timingSafeEqual(expectedBuf, givenBuf);

    if (!ok) {
      return NextResponse.json({ success: false, message: "Invalid signature" }, { status: 401 });
    }

    const body = JSON.parse(rawBody);
    const partner_orderid = body?.data?.orderid;
    const status = body?.data?.status;

    if (!partner_orderid) {
      return NextResponse.json({ success: false, message: "Missing orderid in payload" }, { status: 400 });
    }

    await dbConnect();
    const order = await Order.findOne({ transactionId: partner_orderid });

    if (!order) {
      return NextResponse.json({ success: false, message: "Order not found" }, { status: 404 });
    }

    // Only orders still waiting on Aluu change; an order an admin already
    // completed or cancelled is left alone.
    await applyAluuStatus(order, String(status ?? ""), "Aluu webhook", body);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Webhook processing error:", error);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
