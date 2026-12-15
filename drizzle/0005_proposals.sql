CREATE TABLE `proposal` (
	`id` text PRIMARY KEY NOT NULL,
	`universe_id` text NOT NULL,
	`actor_id` text NOT NULL,
	`connection_id` text NOT NULL,
	`requester` text NOT NULL,
	`batch_id` text NOT NULL,
	`request_id` text NOT NULL,
	`status` text NOT NULL,
	`kind` text NOT NULL,
	`before` text NOT NULL,
	`after` text NOT NULL,
	`version` integer NOT NULL,
	`created_at` integer NOT NULL,
	`decided_at` integer,
	`decision_id` text,
	FOREIGN KEY (`universe_id`) REFERENCES `universe`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`connection_id`) REFERENCES `mcp_connection`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `proposal_retry_idx` ON `proposal` (`connection_id`,`request_id`);--> statement-breakpoint
CREATE INDEX `proposal_universe_idx` ON `proposal` (`universe_id`,`created_at`);