# Zhonghua Leadership Quest

*Different Strengths. Shared Purpose.*

A real-time multiplayer village where a committee of teachers explores the Five Practices of Exemplary Leadership together. One small Node.js server runs everything: it serves the website, holds every room, and checks every action. There is no build step, database or third-party account system.

- Running a session: [docs/FACILITATOR-GUIDE.md](docs/FACILITATOR-GUIDE.md)
- Putting it online: [docs/DEPLOY.md](docs/DEPLOY.md)
- What was tested: [docs/TESTS.md](docs/TESTS.md)

## Try it on your computer

Install [Node.js](https://nodejs.org) 20 or newer, then in this folder:

```
npm install
npm start
```

Open http://localhost:3000 and choose **Host a new room**. Join from a second browser or a private window. Other laptops on the same network can join through the address shown with the room code, if the network lets devices reach each other.

## How it is organised

| Folder | Contents |
|---|---|
| `server/room.js` | One room: joining, missions, permissions, canvas |
| `server/exchange.js` | Plank and lantern exchanges, including dropouts and latecomers |
| `server/index.js` | Website, WebSocket connections, limits |
| `server/synthesis.js` | Optional AI summaries for the canvas |
| `server/store.js` | Temporary storage and expiry |
| `shared/` | Wording, values, superpowers and the village map, used by both sides |
| `public/` | The website. All artwork is drawn in code |
| `test/` | Automated tests |

To change wording, edit `shared/constants.js`. The committee name and year on the canvas are in `buildCanvas` in `server/room.js`.

## Data and security

There is no database schema to install. Each room is one record with a random internal ID. The six-digit code only finds the room; it does not grant access.

| Data | Who can see it |
|---|---|
| Names, avatars, superpowers, values, aspirations, suggestions, progress | Everyone in that room |
| Encouragement messages | The sender and the recipient only. Not shown on the dashboard, the canvas or any export |
| Facilitator controls | Browsers holding that room's facilitator key |
| Access keys | Held in each person's browser. The server stores only a SHA-256 hash |

- The server checks every action against the person's own key, so nobody can answer or move for someone else.
- Each action is handled completely before the next, which prevents double planks, double lanterns and duplicate records.
- Rooms are copied to `DATA_DIR` so that a restart does not lose a session. These files include encouragement messages until the room expires, and anyone who administers the server could read them.
- Rooms are erased 12 hours after last activity, 24 hours once completed, or 2 hours once closed. You can change these in `.env.example`.
- The app contains no secret API keys. If you add a Claude API key for summaries, it stays on the server. Only the text of aspirations and suggestions is sent to Anthropic: no names, room codes or encouragement messages. Participants see a short notice before they submit.

## Sources behind the design

- Kouzes, J. M., & Posner, B. Z. (2023). *The Leadership Challenge* (7th ed.), and *The Student Leadership Challenge*.
- Ministry of Education, Singapore. (2021). *Character and Citizenship Education Syllabus (Secondary)*.
- [Zhonghua Secondary School Student Leadership Programme](https://www.zhonghuasec.moe.edu.sg/programmes/zhonghua-signature-programmes/student-leadership-prog/)

The six leadership superpowers are original game elements. They are self-selected strengths, not a validated assessment, and are not from Kouzes and Posner. Fonts: Jersey 20 and Atkinson Hyperlegible and Noto Color Emoji, reduced to the symbols used here (licences in `public/fonts`).
