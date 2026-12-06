# Judge access

Live site: https://dvc-build.apps.breezedeploy.dev

There are two access codes, a **member code** and an **admin code**. They are in the submission note, not in this
public repository. Each judge uses their own email; any email works, nothing is sent to it.

## Test as a member (about 5 minutes)

1. Open `/login`, enter your email and the **member code**. Membership and the $10 listing are already marked paid
   for code accounts, so you land straight on your dashboard. (To try the normal path instead, use `/join` with
   another email: name + email, then the simulated $10 payment.)
2. On the dashboard, create an API key. Then any of the routes ticks its check and builds your private draft:
   - **API:** `curl -X PUT <site>/api/v1/draft -H "Authorization: Bearer <key>" -H "content-type: application/json" -d '{"tagline":"…","story":"…"}'`
   - **MCP:** `claude mcp add --transport http vibe-tribe <site>/api/mcp --header "Authorization: Bearer <key>"`,
     then ask Claude to build your Vibe Tribe room (it calls `get_room_brief`, `save_profile`, `upload_room_art`,
     `submit_for_review`). Any MCP client that speaks Streamable HTTP works.
   - **PDF:** download the brief from the dashboard and follow it with any image tool.
   - **PNG:** upload a transparent PNG of your building. A JPEG or a PNG with a solid background is refused with a
     message saying why.
3. Preview your room (desktop and phone), then **Submit for review**. Until an admin approves it, nobody else can see
   it. Without your own art you get a starter building that matches your category, with your logo
   (`save_profile` → `logo`) or initials on its rooftop sign.

## Test as an admin

1. Sign out, then sign in at `/login` with a **different** email and the **admin code**.
2. `/admin` lists every draft waiting for review with its building, profile, the routes it used and the proposed
   plot. **Approve** puts it live on that plot; **Send back** returns it to the member with your note.
3. Open the city: the new building rises on its plot. Once the first ring of plots is full, the city opens a second
   district around it.
4. Edits to a live room go back to review; visitors keep the approved version until you approve the edit.

## Notes

- A code can only open a new account, or one that was itself made with a code. It can never open an account made
  through `/join` (a real member's), and the member code never opens an admin account.
- Every room has a share link, `/p/<slug>`, that opens without signing in, centred on the room with its profile open.
- To re-run the whole flow against a local server: `npm run dev`, then `node scripts/test-judge.mjs`.
