CREATE TABLE `chat_attempts` (
	`bucket` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `chat_attempts_expiry` ON `chat_attempts` (`expires`);--> statement-breakpoint
CREATE TABLE `chat_passwords` (
	`person` text PRIMARY KEY NOT NULL,
	`verifier` text NOT NULL,
	FOREIGN KEY (`person`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `chat_sessions` (
	`digest` text PRIMARY KEY NOT NULL,
	`person` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`person`) REFERENCES `chat_passwords`(`person`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `chat_sessions_by_person` ON `chat_sessions` (`person`);--> statement-breakpoint
CREATE INDEX `chat_sessions_expiry` ON `chat_sessions` (`expires`);