# Multiplayer tests

Run on 25 December 2026 with Node.js 22 and Chromium. Everything passed on the version in this folder.

## Automated (run `npm test`)

28 tests. The exchange tests use randomised sessions; the rest use a real server and real WebSocket connections.

| Requirement | How it was checked |
|---|---|
| Same code, same room; different codes, separate rooms, running at once | Two active rooms; neither received any data from the other |
| Invalid, expired and closed codes explained | Each case returns its own message |
| Movement is shared; teleporting is refused | Position checked on a second connection |
| Honest walking is never refused | 600 random walks with delayed and bunched updates |
| Only the facilitator controls the session | Every control was tried with a participant's key and refused |
| Simultaneous submissions | 7 people submitting at once through a full quest; 60 people submitting values at once |
| Bridge Builders, odd and even | Every group size from 2 to 60, plus live runs with 2, 3, 8 and 9 people who all chose the same superpower |
| No double giving, receiving or placing | Two people offering to one colleague at the same moment: one succeeds |
| Dropouts, returns and latecomers never block a mission | 4,000 random sessions for each exchange, plus live dropouts |
| Encouragement is private | All traffic to every participant and the dashboard searched for message text; only sender and recipient had it |
| Reconnecting keeps one avatar and all progress | Refresh, second tab and server restart |
| Canvas matches real responses, including missing ones | Counts compared with what was submitted |
| A path always comes with a suggestion | Empty suggestions and unknown paths refused |
| AI summaries | Against a stand-in AI service: each part drafted once when its mission closes, no names or room code sent, key never leaves the server, facilitator edits win, failures fall back to the original responses |
| Another quest starts fresh | New code, no people, first stage |
| No timed transitions | A finished mission stayed open until the facilitator acted |
| Expired rooms are erased | Record and file both removed |

## In real browsers (`test/browser-walkthrough.mjs`)

One facilitator and five participants in separate browser sessions played the whole quest by clicking, typing and walking. This covered joining by code and by link, WASD movement seen on another screen, typing without moving the avatar, one refresh, one dropout and return, reading colleagues' suggestions live, reviewing and editing the summary, all downloads, reopening the canvas, and starting a new room. It was run both with the stand-in AI service and with no AI set up. No browser errors occurred.

The same quest was also played by touch at three phone sizes (390 x 844, 360 x 640 and sideways 844 x 390), simulated in Chromium.

Two further checks: the server was killed and restarted mid-session, and both browsers reconnected and continued; and a 30-person room with Chinese names, long text and a 15-way tie was inspected on screen, in the canvas and in the group photo.

## Not tested

- Summaries from the real Claude API, because no API key was available. The request follows the current documentation. Try it once with your key before the session.
- The live internet host, the school network and separate physical laptops. All sessions ran on one computer.
- Real phones, Safari, Firefox and Edge.
- Use with a screen reader.

Hold one trial with two or three colleagues on their school laptops before the session.
