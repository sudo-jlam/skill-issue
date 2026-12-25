# Hilltop Radio 98.4

The programme of a small station run by volunteers: what is on air now, the shows of each day, a note for tonight.

- `npm start` opens it on http://localhost:3000 (`PORT` changes that). `npm test` runs the tests.
- Plain Node and a plain page, no packages. We want to keep it like this.
- The shows are in `data/shows.json`, written by hand. Days are 0 for Sunday to 6 for Saturday.
- A presenter can leave a note on a show. That needs the studio word: `STUDIO_WORD`, or "vinyl" when nothing is set.
- Notes are kept in `data/notes.json`, made at the first note.
- What can be worked out without a server or a page is in `lib/programme.js`, with its tests.
