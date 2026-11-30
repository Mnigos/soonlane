-- Pins predate several Linear connections per user: each moves to its owner's connection, the newest when two links raced.
UPDATE "linear_pin"
SET "linear_account_id" = (
	SELECT "account"."account_id"
	FROM "account"
	JOIN "task" ON "task"."owner_id" = "account"."user_id"
	WHERE "task"."id" = "linear_pin"."task_id"
		AND "account"."provider_id" = 'linear'
	ORDER BY "account"."created_at" DESC, "account"."id" DESC
	LIMIT 1
)
WHERE "linear_account_id" IS NULL;
