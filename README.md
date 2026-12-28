# The Bruski’s Midnight Mayhem — ringing in 2027

Party site for 20–30 guests. Four or five teams use the same team names across three team games. The solo Midnight Case Challenge does not affect team scores. Roulette and the previously planned individual games are removed from the arcade.

## Live party
1. Open `host.html` (or `party.html`) on the host tablet, sign in with the authorized Google account, name four or five teams and create a live party. Keep this browser as the sole host.
2. On the laptop connected to the TV, open `screen.html` (or `tv.html`) once and use full screen. No code or sign-in is needed; it automatically follows the live party.
3. Use Show Welcome Screen or Show Available Games from the host tablet. Selecting a game displays its own registration screen with a QR code and team connection status.
4. One captain per team scans the QR or opens `/team`, selects a team, and waits. The host presses Start Game when ready. Connected captains stay on their team for the rest of the party. Phones are optional for the solo case game.
5. The host can show the game QR again or switch the TV to the welcome screen or games menu. Continue Game (next to End Game) restores the current game on the TV without restarting or re-registering. Active round timers pause when switching away; use the game’s Resume control to restart the clock. Use the red End Game button at any stage (including registration) to return the TV and guest phones to the lobby without resetting the party. For an unfinished team game, choose whether to retain earned points and mark the game complete or discard the current round and allow replay. Completed team rounds contribute their points exactly once.

- **Name That Year**: 12 shuffled clues, 30 seconds per clue, one point per correct team; phone answers automatically checked when revealed, manual score toggle.
- **Countdown Charades**: one 60-second turn per team; prompts are private on the host device; one point per correct guess.
- **60 Seconds to Midnight**: one timed verbal challenge per team, played one team at a time in randomized order with no repeated team until every team has played. Teammates confer, and one spokesperson gives answers aloud. The host or a designated judge counts valid, non-repeated answers, and the host marks completed (+3 points) or not completed (0) before advancing to the next team. No equipment, tables, or movement required. Only the selected team is shown before its turn. The host presses Reveal Challenge & Start Timer to display the directions and begin the 60-second countdown together.
- **Midnight Case Challenge**: one contestant, virtual points, 26 cases, reveal held for exactly 6 seconds, four further seconds before an offer after the last reveal in a batch. No money wagered. The reserved values remain on the host device.

## Firebase setup (required for live party)
Enable Realtime Database and Anonymous and Google Authentication for this Firebase project. Set the private database value `config/hostEmail` to the verified Google account authorized to host, using the Firebase Console. Never commit this email. Deploy `database.rules.json` with `firebase deploy --only database --project midnight-madness-2026`. The public active-party pointer and sanitized room view support code-free TV and guest joining. Only the approved host can create a live party or change the active pointer; guests can claim a team and submit answers. The Christmas site is separate.

GitHub Actions stages the listed website files to public and deploys Hosting on main. To deploy manually from PowerShell, create `public` and copy the exact files listed in the workflow, then run `firebase deploy --only hosting --project midnight-madness-2026`. No credentials are included.

## Practice and validation
Practice mode uses same-browser local storage and does not support team phones or separate-device TV sync. Use it to rehearse before setting up Firebase. Run `node --test trivia.test.js charades.test.js party-rules.test.js midnight-cases.test.js party-flow.test.js`.

### New Year's Eve photo booth
Open /photo-booth/ on the dedicated camera tablet or laptop. The preview and JPEG retain the camera's native aspect ratio without cropping. Choose a frame, turn on the camera, and take a photo with a five-second countdown. Sign in once with the existing Christmas booth operator account (email/password). Authenticated captures upload to the existing Christmas Firebase bucket under `photo-booth/nye-2026/`, with an individual tokenized QR code for guests to save the photo. Unauthenticated captures remain local and can be saved or shared directly. The host can show the booth's launch QR on the TV without ending a game. The separate folder's rules allow only the existing two booth operator UIDs to create/get JPEGs under 10 MB, with no listing, update or deletion; the existing Christmas rules remain unchanged.
