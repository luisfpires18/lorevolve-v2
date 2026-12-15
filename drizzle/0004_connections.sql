CREATE TABLE `mcp_connection` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`universe_id` text NOT NULL,
	`name` text NOT NULL,
	`token_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	`revoked_at` integer,
	FOREIGN KEY (`universe_id`) REFERENCES `universe`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mcp_connection_token_hash_unique` ON `mcp_connection` (`token_hash`);--> statement-breakpoint
CREATE INDEX `connection_universe_idx` ON `mcp_connection` (`universe_id`,`owner_id`);