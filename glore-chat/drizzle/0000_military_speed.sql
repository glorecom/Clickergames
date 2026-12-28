CREATE TABLE `members` (
	`room` text NOT NULL,
	`person` text NOT NULL,
	`lastRead` integer DEFAULT 0 NOT NULL,
	`typing` integer DEFAULT 0 NOT NULL,
	`pinned` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`room`, `person`),
	FOREIGN KEY (`room`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`person`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `my_rooms` ON `members` (`person`,`room`);--> statement-breakpoint
CREATE TABLE `messages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room` text NOT NULL,
	`author` text NOT NULL,
	`body` text NOT NULL,
	`created` integer NOT NULL,
	`changed` integer,
	`reply` integer,
	`file` text,
	`mime` text,
	`nonce` text NOT NULL,
	FOREIGN KEY (`room`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`author`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `messages_file_unique` ON `messages` (`file`);--> statement-breakpoint
CREATE INDEX `history` ON `messages` (`room`,`id`);--> statement-breakpoint
CREATE INDEX `rate` ON `messages` (`author`,`created`);--> statement-breakpoint
CREATE UNIQUE INDEX `once` ON `messages` (`author`,`nonce`);--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`account` text NOT NULL,
	`handle` text NOT NULL,
	`name` text NOT NULL,
	`color` integer NOT NULL,
	`seen` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_account_unique` ON `profiles` (`account`);--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_handle_unique` ON `profiles` (`handle`);--> statement-breakpoint
CREATE TABLE `reactions` (
	`mid` integer NOT NULL,
	`person` text NOT NULL,
	`emoji` text NOT NULL,
	PRIMARY KEY(`mid`, `person`),
	FOREIGN KEY (`mid`) REFERENCES `messages`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`pair` text,
	`created` integer NOT NULL,
	`creator` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rooms_pair_unique` ON `rooms` (`pair`);