CREATE TABLE `ebuy_platforms` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`market` text NOT NULL,
	`domain` text NOT NULL,
	`currency` text NOT NULL,
	`enabled` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
ALTER TABLE `ebuy_requests` ADD `platform_id` text;--> statement-breakpoint
ALTER TABLE `ebuy_requests` ADD `platform_name` text;