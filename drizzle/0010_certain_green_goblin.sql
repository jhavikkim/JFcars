CREATE TABLE `ebuy_events` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`status` text NOT NULL,
	`details` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`request_id`) REFERENCES `ebuy_requests`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ebuy_events_request_idx` ON `ebuy_events` (`request_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `ebuy_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`product_name` text NOT NULL,
	`product_url` text NOT NULL,
	`description` text NOT NULL,
	`source_market` text NOT NULL,
	`source_amount` real NOT NULL,
	`source_currency` text NOT NULL,
	`destination` text NOT NULL,
	`urgency` text NOT NULL,
	`status` text DEFAULT 'submitted' NOT NULL,
	`quote_xaf` integer,
	`goods_xaf` integer,
	`shipping_xaf` integer,
	`quote_details` text,
	`tracking_reference` text,
	`last_event_id` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `auth_users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "ebuy_requests_status_check" CHECK("ebuy_requests"."status" IN ('submitted','unavailable','quoted','approved','declined','purchased','shipped','delivered','cancelled')),
	CONSTRAINT "ebuy_quote_breakdown_check" CHECK("ebuy_requests"."quote_xaf" IS NULL OR ("ebuy_requests"."goods_xaf" IS NOT NULL AND "ebuy_requests"."goods_xaf" > 0 AND "ebuy_requests"."shipping_xaf" IS NOT NULL AND "ebuy_requests"."shipping_xaf" >= 0 AND "ebuy_requests"."quote_xaf" = "ebuy_requests"."goods_xaf" + "ebuy_requests"."shipping_xaf"))
);
--> statement-breakpoint
CREATE INDEX `ebuy_requests_owner_created_idx` ON `ebuy_requests` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `exchange_rate_cache` (
	`id` integer PRIMARY KEY NOT NULL,
	`snapshot` text NOT NULL,
	`fetched_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `password_reset_tokens` (
	`user_id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `auth_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `password_reset_token_hash_idx` ON `password_reset_tokens` (`token_hash`);--> statement-breakpoint
ALTER TABLE `orders` ADD `request_key` text;--> statement-breakpoint
CREATE UNIQUE INDEX `orders_request_key_idx` ON `orders` (`user_id`,`request_key`);--> statement-breakpoint
ALTER TABLE `part_requests` ADD `archived_at` text;--> statement-breakpoint
ALTER TABLE `seller_inquiries` ADD `archived_at` text;