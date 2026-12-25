-- Isolated restore only. Run after populating the private temporary table
-- recovery_actions in the same transaction. Abort on missing evidence.
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM pg_temp.recovery_actions
    WHERE action IS NULL OR action NOT IN ('delete-user', 'retire-credentials')
       OR user_id IS NULL OR user_id = ''
  ) THEN RAISE EXCEPTION 'Invalid recovery action'; END IF;
END $$;

DELETE FROM public.session;
DELETE FROM public.verification;
DELETE FROM public."rateLimit";

-- Deleting a user cascades to their accounts and passkeys. Retire *all*
-- authentication methods on affected surviving users, including linked OAuth.
DELETE FROM public."user" WHERE id IN (
  SELECT user_id FROM pg_temp.recovery_actions WHERE action = 'delete-user'
);
DELETE FROM public.account WHERE "userId" IN (
  SELECT user_id FROM pg_temp.recovery_actions
);
DELETE FROM public.passkey WHERE "userId" IN (
  SELECT user_id FROM pg_temp.recovery_actions
);
