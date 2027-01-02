-- Live rooms: who may listen and speak in which Realtime room. The rooms are described in src/company/rooms.js.
--
-- Order of work, so that the chat never stops:
--   1. Run this file in the SQL Editor of the chat project. It only adds rules; the page that is online now does not notice.
--   2. Put the new page online.
--   3. Realtime → Settings → turn off "Allow public access". From then on nobody gets in past these rules.
--
-- It can be run again at any time. To undo it: turn "Allow public access" on, put the old page online, then run the two
-- "drop policy" lines below.

drop policy if exists live_room_listen on realtime.messages;
drop policy if exists live_room_speak on realtime.messages;

-- Who may listen: every signed-in visitor (anonymous ones are signed in too) to the list of who is here and to what each visitor
-- says aloud; a room for two only to those two.
create policy live_room_listen on realtime.messages
  for select to authenticated
  using (
    (extension in ('broadcast', 'presence') and (select realtime.topic()) = 'valley:room')
    or (extension = 'broadcast' and (select realtime.topic()) ~ '^visitor:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$')
    or (
      extension = 'broadcast'
      and (select realtime.topic()) ~ '^pair:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}:[0-9a-f]{8}$'
      and (select auth.uid())::text in (split_part((select realtime.topic()), ':', 2), split_part((select realtime.topic()), ':', 3))
    )
  );

-- Who may speak: in the shared room one can only be listed as present; aloud only in one's own room; in a room for two only those two.
create policy live_room_speak on realtime.messages
  for insert to authenticated
  with check (
    (extension = 'presence' and (select realtime.topic()) = 'valley:room')
    or (extension = 'broadcast' and (select realtime.topic()) = 'visitor:' || (select auth.uid())::text)
    or (
      extension = 'broadcast'
      and (select realtime.topic()) ~ '^pair:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}:[0-9a-f]{8}$'
      and (select auth.uid())::text in (split_part((select realtime.topic()), ':', 2), split_part((select realtime.topic()), ':', 3))
    )
  );

-- What is in force now. There should be exactly these two.
select policyname, cmd, roles from pg_policies where schemaname = 'realtime' and tablename = 'messages';
