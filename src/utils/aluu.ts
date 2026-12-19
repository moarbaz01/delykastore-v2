import axios from "axios";
import { createOrderLog } from "./orderLogs";

// Aluu's game-check response shape differs between games (e.g. Roblox
// "via username" returns the name nested or in a message). Pull the player
// name out of any of the known shapes; return null if the check failed.
export function extractAluuPlayerName(data: any): string | null {
  if (!data || typeof data !== "object") return null;
  if (data.success === false || data.valid === "invalid") return null;

  const sources = [data, data.data, data.result, data.player].filter(
    (v) => v && typeof v === "object",
  );
  for (const src of sources) {
    const name =
      src.name ||
      src.nickname ||
      src.fullname ||
      src.username ||
      src.userName ||
      src.displayName ||
      src.display_name ||
      src.player_name ||
      src.playerName;
    if (typeof name === "string" && name.trim()) {
      if (name.trim().toLowerCase() === "na") return null;
      return name.trim();
    }
  }

  // e.g. { success: true, message: "Validated successfully: Kxaizzz" }
  const msg = typeof data.message === "string" ? data.message : "";
  const match = msg.match(/valid(?:ated)?\s+successfully:?\s*(.+)$/i);
  if (match?.[1]?.trim()) return match[1].trim();

  const ok =
    data.valid === "valid" ||
    data.valid === true ||
    data.status === "success" ||
    data.success === true;
  return ok ? "Player" : null;
}

export function aluuFailureMessage(data: any): string {
  return (typeof data?.message === "string" && data.message) ||
    "Invalid Player ID or Server";
}

export async function checkAluuAccount({
  game_path,
  userId,
  zoneId,
}: {
  game_path: string;
  userId: string;
  zoneId?: string;
}) {
  try {
    const apiKey = process.env.ALUU_API_KEY;
    if (!apiKey) {
      throw new Error("ALUU_API_KEY is missing in environment variables.");
    }

    const proxyConfig = aluuProxyConfig();

    let url = `https://aluu.in/api/check/game-check?code=${game_path}&characterId=${userId}`;
    if (zoneId) {
      url += `&server_code=${zoneId}`;
    }

    const response = await axios.get(url, {
      headers: {
        "x-api-key": apiKey,
      },
      proxy: proxyConfig,
    });

    const data = response.data;
    const playerName = extractAluuPlayerName(data);

    if (playerName) return { name: playerName };

    // Log the raw response so unexpected formats (per game) can be diagnosed
    console.error(
      `Aluu game-check failed for ${game_path} / ${userId}:`,
      JSON.stringify(data),
    );
    return {
      error: true,
      message: aluuFailureMessage(data),
    };
  } catch (error: any) {
    const status = error.response?.status;
    const data = error.response?.data;

    // Handle known Aluu API error codes from the docs
    if (status === 401) {
      console.error("Aluu: Unauthorized - Invalid or missing API key");
      return { error: true, message: "API authentication failed" };
    }

    if (status === 403) {
      // Free daily limit reached
      if (data?.code === "FREE_DAILY_LIMIT_REACHED") {
        console.error(
          `Aluu: Daily limit reached. Resets at ${data?.resets_at} (${data?.reset_timezone})`,
        );
        return {
          error: true,
          message:
            "Daily verification limit reached. Please try again tomorrow.",
        };
      }
      return { error: true, message: data?.message || "Access forbidden" };
    }

    if (status === 429) {
      console.error("Aluu: Rate limited");
      return {
        error: true,
        message: "Too many requests. Please wait a moment and try again.",
      };
    }

    console.error("Aluu API Error:", data || error.message);
    return {
      error: true,
      message: data?.message || "Failed to verify ID",
    };
  }
}

export function getAluuGameCode(game: string): string | null {
  if (game === "pubg") return "pubgm";
  if (game === "freefire") return "freefire_br";
  if (game === "honorofkings") return "hok";
  if (game === "mobilelegends") return "mlbb";
  if (game === "genshinimpact") return "genshin";
  if (game === "bloodstrike") return "bloodstrike";
  return game;
}

function aluuProxyConfig() {
  const proxyHost = process.env.ALUU_PROXY_HOST;
  const proxyPort = process.env.ALUU_PROXY_PORT;
  const proxyUsername = process.env.ALUU_PROXY_USERNAME;
  const proxyPassword = process.env.ALUU_PROXY_PASSWORD;
  return proxyHost && proxyPort
    ? {
        host: proxyHost,
        port: parseInt(proxyPort, 10),
        auth:
          proxyUsername && proxyPassword
            ? { username: proxyUsername, password: proxyPassword }
            : undefined,
        protocol: "http",
      }
    : undefined;
}

/** Maps Aluu's order status to our outcome. Anything unknown is still pending. */
export function aluuOutcome(status: unknown): "successful" | "failed" | "pending" {
  const value = String(status ?? "").trim().toLowerCase();
  if (["successful", "success", "completed", "complete", "delivered"].includes(value)) return "successful";
  if (["failed", "failure", "cancelled", "canceled", "refunded", "rejected", "error"].includes(value)) return "failed";
  return "pending";
}

/**
 * Result of sending an order to Aluu:
 * - accepted: Aluu has the order (new, or a duplicate of one it already has). Delivery is not done yet.
 * - rejected: Aluu definitely refused it (bad ID, no stock, no balance...). Safe to fail the order.
 * - unknown:  timeout, network error, 429 or 5xx. Aluu MAY have the order, so never fail or resend
 *             blindly; the sync job checks Aluu and resends with the same partner_orderid if needed.
 */
export type AluuSendResult =
  | { result: "accepted"; data?: any }
  | { result: "rejected"; error: string }
  | { result: "unknown"; error: string };

export async function processAluuOrder(order: any): Promise<AluuSendResult> {
  let payload: any = null;
  const log = (status: "success" | "failed" | "pending", responsePayload: any, errorMessage?: string) =>
    createOrderLog({
      transactionId: order.transactionId,
      orderId: order._id?.toString(),
      provider: "Aluu API",
      requestPayload: payload || { error: "Failed before payload creation" },
      responsePayload,
      status,
      errorMessage,
    });

  try {
    const apiKey = process.env.ALUU_API_KEY;
    if (!apiKey) {
      throw new Error("ALUU_API_KEY is missing in environment variables.");
    }

    const gameCode = getAluuGameCode(order.gameCredentials?.game || "");
    if (!gameCode) {
      throw new Error(`Unsupported game for Aluu API: ${order.gameCredentials?.game}`);
    }
    if (!order.transactionId) {
      throw new Error("Order has no transactionId to use as partner_orderid.");
    }

    // We use the base URL for the webhook callback
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://delykastore.com";

    payload = {
      game: gameCode,
      denom: order.costId,
      userid: order.gameCredentials?.userId || "",
      serverid: order.gameCredentials?.zoneId || "",
      charname: "",
      partner_webhook_url: `${baseUrl}/api/webhook/partner`,
      partner_orderid: order.transactionId,
    };
  } catch (error: any) {
    // Our own setup problem: nothing was sent, so the order can be failed safely.
    await log("failed", { message: error.message }, error.message);
    return { result: "rejected", error: error.message };
  }

  try {
    const response = await axios.post("https://aluu.in/api/v.1/create", payload, {
      headers: {
        "x-api-key": process.env.ALUU_API_KEY!,
        "Content-Type": "application/json",
      },
      proxy: aluuProxyConfig(),
      timeout: 30_000,
    });

    const data = response.data;
    if (data.success) {
      await log("success", data);
      return { result: "accepted", data: data.data };
    }
    const message = data.message || "Failed to create order on Aluu";
    await log("failed", data, message);
    return { result: "rejected", error: message };
  } catch (error: any) {
    const status: number | undefined = error.response?.status;
    const data = error.response?.data;
    const message = data?.message || error.message || "Failed to communicate with Aluu API";
    console.error("Aluu Order Creation Error:", data || error.message);

    // Aluu already has an order with this partner_orderid: it was placed before.
    if (status === 409) {
      await log("success", data, "Duplicate partner_orderid: order already exists at Aluu");
      return { result: "accepted", data: data?.data };
    }

    // No reply, rate limit or server error: Aluu may or may not have the order.
    if (!status || status === 429 || status >= 500) {
      await log("pending", data || { message: error.message }, `Unknown outcome: ${message}`);
      return { result: "unknown", error: message };
    }

    await log("failed", data || { message: error.message }, message);
    return { result: "rejected", error: message };
  }
}

/** Looks up an order at Aluu by partner_orderid. found=false only on a definite 404. */
export async function fetchAluuOrder(
  partnerOrderId: string,
): Promise<{ found: true; status: string; data: any } | { found: false } | { error: string }> {
  try {
    const response = await axios.get(
      `https://aluu.in/api/v.1/${encodeURIComponent(partnerOrderId)}`,
      {
        headers: { "x-api-key": process.env.ALUU_API_KEY! },
        proxy: aluuProxyConfig(),
        timeout: 20_000,
      },
    );
    const data = response.data?.data;
    if (!data) return { error: "Empty response from Aluu" };
    return { found: true, status: String(data.status ?? ""), data };
  } catch (error: any) {
    if (error.response?.status === 404) return { found: false };
    return { error: error.response?.data?.message || error.message || "Aluu lookup failed" };
  }
}

/**
 * Applies a final Aluu status to an order that is still waiting on Aluu.
 * Orders an admin already completed or cancelled are never changed.
 * Returns the new order status, or null if nothing changed.
 */
export async function applyAluuStatus(
  order: any,
  aluuStatus: string,
  source: string,
  raw?: any,
): Promise<"success" | "failed" | null> {
  const outcome = aluuOutcome(aluuStatus);
  if (order.status !== "pending") return null;

  order.providerStatus = aluuStatus || order.providerStatus;
  order.providerSyncedAt = new Date();
  if (outcome === "pending") {
    await order.save();
    return null;
  }

  order.status = outcome === "successful" ? "success" : "failed";
  order.isProcessing = false;
  if (outcome === "failed") {
    order.failureReason = `Failed at Aluu (${aluuStatus}). Customer was charged: refund needed.`;
  }
  await order.save();

  await createOrderLog({
    transactionId: order.transactionId,
    orderId: order._id?.toString(),
    provider: source,
    requestPayload: { partner_orderid: order.transactionId },
    responsePayload: raw ?? { status: aluuStatus },
    status: order.status === "success" ? "success" : "failed",
  });
  return order.status;
}
