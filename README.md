# The Bruski’s Midnight Mayhem — ringing in 2027

Party site for 20–30 guests. Four or five teams use the same team names across three team games. The solo Midnight Case Challenge does not affect team scores. Roulette and the previously planned individual games are removed from the arcade.

## Live party
1. Open `party.html` on the Surface; name four or five teams and create a live party. Keep this browser as the sole host. The host identity and private game state are saved on this device.
2. On the laptop connected to the TV, open `screen.html` and enter the room code, or open the full TV link from the host. Use browser full screen. The TV follows the host automatically.
3. One captain per team opens `team.html` and uses the room code. Phones are optional for trivia; the host can also score oral or written answers. A team phone can be released from the host console to allow a replacement.
4. Choose games from the host console. Completed team rounds contribute their points exactly once. Return to the welcome screen or select Midnight Finale for the countdown and team standings.

- **Name That Year**: 12 shuffled clues, 30 seconds per clue, one point per correct team; phone answers automatically checked when revealed, manual score toggle.
- **Countdown Charades**: one 60-second turn per team; prompts are private on the host device; one point per correct guess.
- **60 Seconds to Midnight**: one timed physical/word challenge per team, three points for completion. Supplies listed on screen.
- **Midnight Case Challenge**: one contestant, virtual points, 26 cases, reveal held for exactly 6 seconds, four further seconds before an offer after the last reveal in a batch. No money wagered. The reserved values remain on the host device.

## Firebase setup (required for live party)
This project previously used Hosting only. In Firebase console for `midnight-madness-2026`, create Realtime Database in locked mode and enable Authentication > Sign-in method > Anonymous. Verify the Hosting `/__/firebase/init.json` includes a nonempty databaseURL. The app rejects configs from other projects; the Christmas site is not touched.

Deploy the supplied `database.rules.json` with `firebase deploy --only database --project midnight-madness-2026`. The rules permit public read of a known room's sanitized display but prohibit listing rooms, allow only an authenticated owner to control the room, and limit team devices to claiming their slot and submitting one answer for an active trivia question. Test these rules on the actual project before party night. Room codes are private invitation links; do not publish them broadly.

GitHub Actions stages the listed website files to public and deploys Hosting on main. To deploy manually from PowerShell, create `public` and copy the exact files listed in the workflow, then run `firebase deploy --only hosting --project midnight-madness-2026`. No credentials are included.

## Practice and validation
Practice mode uses same-browser local storage and does not support team phones or separate-device TV sync. Use it to rehearse before setting up Firebase. Run `node --test trivia.test.js charades.test.js party-rules.test.js midnight-cases.test.js`.
