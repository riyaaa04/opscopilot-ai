import { createHash, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";

function getReplyWebhookSecret(): string {
  return (process.env.N8N_REPLY_WEBHOOK_SECRET ?? "").trim();
}

function verifySecretConstantTime(provided: string, expected: string): boolean {
  if (!provided || !expected) {
    return false;
  }
  const providedDigest = createHash("sha256").update(provided, "utf8").digest();
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

/**
 * Validates `x-webhook-secret` against `N8N_REPLY_WEBHOOK_SECRET`.
 * Returns a NextResponse error if unauthorized or unconfigured, or null when valid.
 */
export function verifyIncomingReplyWebhook(request: Request): NextResponse | null {
  const configuredSecret = getReplyWebhookSecret();
  if (!configuredSecret) {
    return NextResponse.json(
      {
        error:
          "Reply webhook authentication is not configured on the server. Set N8N_REPLY_WEBHOOK_SECRET in .env.local.",
      },
      { status: 503 }
    );
  }

  const providedSecret = (request.headers.get("x-webhook-secret") ?? "").trim();
  if (!verifySecretConstantTime(providedSecret, configuredSecret)) {
    return NextResponse.json(
      { error: "Unauthorized webhook request." },
      { status: 401 }
    );
  }

  return null;
}
