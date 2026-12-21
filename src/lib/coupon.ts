import { Coupon } from "@/models/coupon.model";

// Plain (non-union) shape: this project compiles without strictNullChecks,
// where discriminated-union narrowing on `ok` doesn't apply.
export type CouponCheck = {
  ok: boolean;
  status?: number;
  message?: string;
  discount?: number;
  finalPrice?: number;
  details?: {
    code: string;
    type: "flat" | "percentage";
    discountValue: number;
    maxDiscount: number | null;
    minAmount: number | null;
  };
};

/**
 * Single source of truth for coupon rules, used by both
 * /api/coupon/validate (preview) and /api/payway/create-transaction (real charge).
 */
export async function checkCoupon(params: {
  code: string;
  productId: string;
  costId: string;
  price: number;
}): Promise<CouponCheck> {
  const code = (params.code || "").trim().toUpperCase(); // schema stores codes uppercase
  const price = Number(params.price);

  if (!code || !params.productId || !params.costId) {
    return { ok: false, status: 400, message: "Missing required fields" };
  }
  if (!Number.isFinite(price) || price <= 0) {
    return { ok: false, status: 400, message: "Invalid price amount" };
  }

  const c = await Coupon.findOne({ coupon: code });
  if (!c) return { ok: false, status: 404, message: "Coupon not found" };
  if (!c.isActive) return { ok: false, status: 400, message: "Coupon is not active" };

  const now = new Date();
  if (c.startDate && new Date(c.startDate) > now) {
    return { ok: false, status: 400, message: "Coupon is not active yet" };
  }
  if (c.expiry && new Date(c.expiry) < now) {
    return { ok: false, status: 400, message: "Coupon has expired" };
  }
  if (c.limit && c.timesUsed >= c.limit) {
    return { ok: false, status: 400, message: "Coupon usage limit exceeded" };
  }

  // No product set = valid for every product
  if (c.selectedProducts && c.selectedProducts.toString() !== String(params.productId)) {
    return { ok: false, status: 400, message: "Coupon not valid for this product" };
  }

  // No packages selected = valid for every package of the product
  if (Array.isArray(c.selectedCosts) && c.selectedCosts.length > 0 && !c.selectedCosts.includes(String(params.costId))) {
    return { ok: false, status: 400, message: "Coupon not valid for this purchase option" };
  }

  if (c.minAmount && c.minAmount > price) {
    return { ok: false, status: 400, message: `Minimum purchase amount of $${c.minAmount} required` };
  }

  let discount = c.type === "percentage" ? price * (c.discount / 100) : c.discount;
  if (c.type === "percentage" && c.maxDiscount) discount = Math.min(discount, c.maxDiscount);
  discount = Math.min(discount, price);

  const round = (n: number) => Math.round(n * 100) / 100;

  return {
    ok: true,
    discount: round(discount),
    finalPrice: round(price - discount),
    details: {
      code: c.coupon,
      type: c.type,
      discountValue: c.discount,
      maxDiscount: c.maxDiscount || null,
      minAmount: c.minAmount || null,
    },
  };
}
