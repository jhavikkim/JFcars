CREATE TABLE `listing_view_receipts` (
	`day` text NOT NULL,
	`vehicle_id` integer NOT NULL,
	`visitor` text NOT NULL,
	PRIMARY KEY(`day`, `vehicle_id`, `visitor`)
);
--> statement-breakpoint
ALTER TABLE `sell_requests` ADD `reserved_at` text;--> statement-breakpoint
ALTER TABLE `sell_requests` ADD `final_sale_price_xaf` integer;
--> statement-breakpoint
CREATE TRIGGER listing_unique_view_count AFTER INSERT ON listing_view_receipts
BEGIN
  INSERT INTO listing_daily_metrics (vehicle_id, day, views)
  VALUES (NEW.vehicle_id, NEW.day, 1)
  ON CONFLICT(vehicle_id, day) DO UPDATE SET views = views + 1;
END;
