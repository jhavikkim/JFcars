CREATE TABLE `listing_daily_metrics` (
	`vehicle_id` integer NOT NULL,
	`day` text NOT NULL,
	`views` integer DEFAULT 0 NOT NULL,
	`whatsapp_clicks` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`vehicle_id`, `day`)
);
--> statement-breakpoint
ALTER TABLE `auth_users` ADD `dealer_verified` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `sell_requests` ADD `chassis_number` text;--> statement-breakpoint
ALTER TABLE `sell_requests` ADD `first_published_at` text;--> statement-breakpoint
ALTER TABLE `sell_requests` ADD `expires_at` text;--> statement-breakpoint
ALTER TABLE `sell_requests` ADD `sold_at` text;--> statement-breakpoint
CREATE INDEX `sell_requests_owner_status_idx` ON `sell_requests` (`user_id`,`status`);--> statement-breakpoint
CREATE INDEX `sell_request_details_vehicle_idx` ON `sell_request_details` (`vehicle_id`);