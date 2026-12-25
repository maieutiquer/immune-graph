CREATE INDEX "rate_limit_last_request_idx" ON "rateLimit" ("lastRequest");--> statement-breakpoint
CREATE INDEX "session_expiry_idx" ON "session" ("expiresAt");