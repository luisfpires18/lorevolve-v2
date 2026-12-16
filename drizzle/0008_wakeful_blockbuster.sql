CREATE TABLE `lore_record` (
	`universe_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`payload` text,
	PRIMARY KEY(`universe_id`, `owner_id`, `id`)
);
--> statement-breakpoint
ALTER TABLE `universe` ADD `lore_version` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `universe` ADD `lore_write` text;