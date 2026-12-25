# Pike Street Swimmers

The page on the tablet by the pool door. Members write down what they swam, the lanes show this week.

- `npm start` opens it on http://localhost:3000 (`PORT` changes that). `npm test` runs the tests.
- No packages to install, and it stays that way: Node and the browser are enough.
- Swims are kept in `data/swims.json`. A first start without that file writes a few sample swims.
- The coach's PIN is needed to remove a swim. It is `COACH_PIN`, 2468 when nothing is set.
- Distances are in metres in the data and in the code. People read kilometres.
- The sums are in `lib/swims.js`, away from the server and the page, so that they can be tested.
