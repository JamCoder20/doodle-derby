# Doodle Derby

Draw-your-own-track racing game for up to 4 players, in one offline HTML file.

- **This repository is public.** Never add personal names, emails, or folder paths to files or commits.
- `doodle-derby.html`: the finished game. Players download updates from it, so never move or rename it.
- `source/src/`: game code. `source/music/`: the two songs. `source/build.mjs`: builds the single file.
- Build: in `source/`, run `npm install`, then `node build.mjs`, then copy `source/doodle-derby.html` to the top level.
- The other `.mjs` files in `source/` are automated tests that need Playwright.
