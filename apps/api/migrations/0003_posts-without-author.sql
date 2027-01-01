-- Posts of people who deleted their account before their posts went with it.
UPDATE `discussion` SET `accepted_reply_id` = NULL WHERE `accepted_reply_id` IN (SELECT `id` FROM `reply` WHERE `author_id` IS NULL);--> statement-breakpoint
DELETE FROM `reply` WHERE `author_id` IS NULL;--> statement-breakpoint
DELETE FROM `discussion` WHERE `author_id` IS NULL;
