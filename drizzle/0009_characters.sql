CREATE TABLE `character_record` (
	`universe_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`payload` text,
	PRIMARY KEY(`universe_id`, `owner_id`, `id`)
);
