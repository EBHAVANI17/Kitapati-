# Online play and privacy

The online village is off until a child turns it on, and the screen asks them to check with a grown-up first.

**Kept on the server:** a random nickname such as "Peacock 42", the saved day, album pictures (which show only the game), best scores with the chosen region, and when the player was last seen. **Never asked for:** name, age, email, phone number, location. The server log records network addresses, as web servers do; hosting providers may too.

- **No written chat and no typed names.** Children see each other walk, wave and cheer.
- **Voice is for friends only.** It exists only in villages joined with a six-character code; the server refuses it in the open village. It is off until a child taps the microphone and agrees, and it can be muted or stopped at any time. Leaving the village switches the microphone off; hiding or pausing the game silences it.
- **Voice is not recorded.** Sound travels encrypted between the phones; the server only introduces them to each other. Without a relay, phones connect directly, so friends' devices can technically see each other's network address. With a relay (`TURN_URLS`), they see only the relay.
- **Signing in** uses a random key kept on the phone. The server stores only its hash, so the key cannot be recovered; a second phone is added with an eight-character code that works once, for ten minutes.
- **Two phones:** each save names the copy it was based on. If another phone saved first, the server refuses and returns the newer copy; the game then joins the two, keeping the later chapter and the best scores.
- **Deleting** removes the player and everything linked to them at once. Guests not seen for a year are removed automatically, and weekly scores after eight weeks.

## Known limits

- A code is the only key to a voice village: anyone who has it can join and talk. There is no block or report button yet.
- Direct voice connections fail on some mobile networks. Set up a relay before relying on voice; [coturn](https://github.com/coturn/coturn) with `use-auth-secret` works.
- Scores are measured on the phone. The server refuses impossible values, but a determined person can send a false one that is within limits. Do not give prizes for them.
- Positions are only for show and are checked for limits, not for cheating.
- Before a public release for children, have the consent step reviewed against the law that applies, such as India's Digital Personal Data Protection Act.
