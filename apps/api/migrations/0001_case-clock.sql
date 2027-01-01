ALTER TABLE `progress` ADD `clock_ms` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `progress` ADD `clock_since` integer;--> statement-breakpoint
ALTER TABLE `progress` ADD `best_ms` integer;--> statement-breakpoint
ALTER TABLE `progress` ADD `again_at` integer;