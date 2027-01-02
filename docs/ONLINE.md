# Online play and privacy

Talking, free conversation with AI, online play and voice are four separate switches in the parents' corner. All start switched off, and each needs a grown-up's sum. The full text for families is the [privacy policy](PRIVACY.md).

**Kept on the server:** a random nickname such as "Peacock 42", the saved day, album pictures (which show only the game), best scores with the chosen region, the number of AI answers used each day, and when the player was last seen. **Never asked for:** name, age, email, phone number, location. The server log records network addresses, as web servers do; hosting providers may too.

- **No written chat and no typed names.** Children see each other walk, wave and cheer.
- **Voice is for friends only.** It exists only in villages joined with a six-character code; the server refuses it in the open village. It is off until a child taps the microphone and agrees, and it can be muted or stopped at any time. Leaving the village switches the microphone off; hiding or pausing the game silences it.
- **Voice is not recorded.** Sound travels encrypted between the phones; the server only introduces them to each other. Without a relay, phones connect directly, so friends' devices can technically see each other's network address. With a relay (`TURN_URLS`), they see only the relay.
- **Signing in** uses a random key kept on the phone. The server stores only its hash, so the key cannot be recovered; a second phone is added with an eight-character code that works once, for ten minutes.
- **Two phones:** each save names the copy it was based on. If another phone saved first, the server refuses and returns the newer copy; the game then joins the two, keeping the later chapter and the best scores.
- **Deleting** removes the player and everything linked to them at once. Guests not seen for a year are removed automatically, and weekly scores after eight weeks.

## The talking friend

- **It is a computer friend.** It is off until a grown-up switches it on and the child taps Talk.
- **Listening** is done by the speech service of the phone or browser, which may send the sound to its maker. The game never receives or keeps the sound.
- **Simple wishes** are understood on the phone. Nothing is sent.
- **Free conversation** exists only if the server has a Claude API key. The words, the last few lines of the talk, the language, country, kind of place and date in the game go through the server to Anthropic, which writes the answer. No player number or nickname is included. The server stores only how many answers each player had that day; Anthropic keeps requests under its own retention terms.
- **Safety:** unsafe wishes are refused on the phone before anything is sent. The AI is told to keep to child-friendly talk, never to ask for personal details and to point a worried child to a trusted grown-up. The game carries out only a fixed list of actions, checked on both sides.

## Reports

Set `ADMIN_TOKEN` and send it as `Authorization: Bearer …`.

| Request | What it does |
|---|---|
| `GET /v1/admin/reports` | Open reports about guests and about answers of the AI, with the reason and the time |
| `DELETE /v1/admin/reports/<id>` | Settles a report; a guest whose voice was switched off gets it back once no reports are left |
| `DELETE /v1/admin/players/<id>` | Removes a guest and everything linked to them |

Read them daily while children play. Reports are deleted after 90 days.

## Known limits

- An AI can still say something wrong or unsuitable. Before offering free conversation to children, read Anthropic's usage policies and its guidance for products used by minors, and check that the grown-up lock here is enough for your case.
- The translations, in menus and in speech, have not been reviewed by native speakers.
- Which languages can be heard and spoken depends on the phone. Where one is missing, the child can type and read.

- A code is the only key to a voice village: anyone who has it can join and talk. Children can hide or report each other, and several reports switch a guest's voice off, but a person must still read the reports.
- Direct voice connections fail on some mobile networks. Set up a relay before relying on voice; [coturn](https://github.com/coturn/coturn) with `use-auth-secret` works.
- Scores are measured on the phone. The server refuses impossible values, but a determined person can send a false one that is within limits. Do not give prizes for them.
- Positions are only for show and are checked for limits, not for cheating.
- Before a public release for children, have the consent step reviewed against the law that applies, such as India's Digital Personal Data Protection Act.
