# Peekaboo! - Supabase setup (about 10 minutes, no card needed)

1. **Database:** Supabase -> SQL Editor -> New query -> paste `1_setup.sql` -> Run. It should say "Success".
2. **Function:** Supabase -> Edge Functions -> Deploy a new function (via the editor) -> name it exactly `peekaboo`
   -> paste all of `2_function.ts` -> Deploy.
3. **Important:** open the `peekaboo` function's settings and turn OFF "Verify JWT" (or "Verify JWT with legacy secret"), then save.
4. **Daily cleanup (recommended):** SQL Editor -> new query -> paste `3_daily_cleanup.sql` -> Run.
5. Open the website, create a surprise, copy the link and open it in a private/incognito window.

The website's `config.js` already holds your Project URL and publishable key.
Never put the service_role / secret key anywhere in the website files.

If saving shows "permission denied for table surprises": SQL Editor -> new query -> paste the last two lines of `1_setup.sql`
(the two `grant` lines) -> Run.
