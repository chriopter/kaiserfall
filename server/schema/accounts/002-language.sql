-- 002-language.sql -- the language an account's owner chose.
--
-- Personal data: one setting beside the display name (001-accounts.sql). Only the account itself is told it (GET
-- account/me); it is in no public profile and goes with the account. A guest's choice stays in his browser (the cookie
-- bw_lang) and is not stored here.

ALTER TABLE accounts ADD COLUMN lang TEXT CHECK (lang IN ('en', 'de', 'ja'));    -- NULL: never chosen
