ALTER TABLE "user" ADD COLUMN "studyProgress" text;--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_progress_length" CHECK (octet_length("studyProgress") <= 32768);