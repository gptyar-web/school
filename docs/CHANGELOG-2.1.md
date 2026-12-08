# School Bells 2.1 update

- Weekly lessons are stored in separate morning/afternoon patterns and alternate every Saturday, anchored at 2026-12-05 (morning).
- The image contains only the overall shift windows (07:15–12:15 and 12:15–17:15), not individual period times. Individual bell times are intentionally left blank until supplied.
- Holiday closures enqueue one reminder per active destination at 07:00 Asia/Tehran with the subjects scheduled for that date.
- Date inputs display the Jalali calendar; the backend continues to receive ISO Gregorian dates. Time inputs display Persian digits and serialize as HH:mm.
- Dashboard reads are parallelized, `/me` is cached while navigating, the worker reconciles the queue once per minute, and reports are paginated in PostgreSQL.
- Destination 121915036 returned `Bad Request: chat not found` and has been disabled until its chat_id or bot membership is corrected.

Apply `supabase/patches/rotation-closure-speed.sql` only to an existing School Bells schema when initializing from the prior base migration. The seed update is guarded and will not overwrite a populated `weekly_shifts` object.
