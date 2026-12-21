import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/database";
import { checkCoupon } from "@/lib/coupon";

export async function POST(req: Request) {
  try {
    await dbConnect();
    const { coupon, costId, price, productId } = await req.json();

    const result = await checkCoupon({ code: coupon, productId, costId, price: Number(price) });
    if (!result.ok) {
      return NextResponse.json({ success: false, message: result.message }, { status: result.status });
    }

    return NextResponse.json(
      {
        success: true,
        message: "Coupon applied successfully",
        discount: result.discount,
        finalPrice: result.finalPrice.toFixed(2),
        couponDetails: result.details,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Coupon validation error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
