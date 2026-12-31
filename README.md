# Doodle Derby

A racing game where you draw your own track, paint it with different terrains, and then race on it. It's split screen for up to 4 players and works offline.

## Play

Download `doodle-derby.html` and open it in a web browser. The whole game, music included, is in that one file.

| | Controller | Keyboard, player 1 | Keyboard, player 2 |
|---|---|---|---|
| Steer | Stick or D-pad | Left and right arrows | A and D |
| Gas | Right trigger | Up arrow | W |
| Brake, then reverse | Left trigger | Down arrow | S |
| Drift | X (left button) | Space | Left Shift |
| Use a power, join, pick | A (bottom button) | Enter | E |
| Look behind | Right bumper | Period | R |
| Pause | Start | Escape | P |

Small controllers with no triggers use the bumpers for gas and brake, and the top button to look behind.

## Change the game

The code is in `source/src`. Building it needs [Node.js](https://nodejs.org):

```bash
cd source
npm install
node build.mjs
```

This makes a new `source/doodle-derby.html`. Copy it over the one at the top level to release it. Keep that file's name and place, because players download updates from there.

## Credits

- [three.js](https://github.com/mrdoob/three.js), MIT License
- [Permanent Marker](https://fonts.google.com/specimen/Permanent+Marker) font by Font Diner, Apache License 2.0
- Music: "Extreme Racing", "Game On" and "Iron Electric", public domain
