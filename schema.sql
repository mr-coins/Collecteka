CREATE TABLE `flags` (
	`post` text NOT NULL,
	`caller` text NOT NULL,
	`reason` text NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`post`, `caller`)
);
--> statement-breakpoint
CREATE TABLE `members` (
	`owner` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`display` text NOT NULL,
	`published` text NOT NULL,
	`library` text NOT NULL,
	`rev` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `members_code_unique` ON `members` (`code`);--> statement-breakpoint
CREATE TABLE `posts` (
	`id` text PRIMARY KEY NOT NULL,
	`thread` text NOT NULL,
	`topic` text NOT NULL,
	`owner` text NOT NULL,
	`alias` text,
	`body` text NOT NULL,
	`source` text,
	`parent` text,
	`title` text NOT NULL,
	`created` integer NOT NULL,
	`hidden` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `posts_thread` ON `posts` (`thread`,`created`);--> statement-breakpoint
CREATE TABLE `votes` (
	`post` text NOT NULL,
	`voter` text NOT NULL,
	`direction` integer NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`post`, `voter`)
);
