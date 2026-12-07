CREATE TABLE `marketplace_revision` (
	`id` integer PRIMARY KEY NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "marketplace_revision_singleton_check" CHECK("marketplace_revision"."id" = 1)
);
--> statement-breakpoint
INSERT INTO marketplace_revision (id, revision)
VALUES (1, COALESCE((SELECT revision FROM marketplace_state WHERE id = 1), 0));
