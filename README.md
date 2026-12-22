# Haul the Sun

An original online co-op game for 1 to 8 friends, played in the browser. Chop wood, mine stone, forge rails and lay track ahead of a train that never stops, so a sleepy little Sun gets home before the night wins.

## Play together

1. One person opens the site, picks **Start a room** and sends the invite link.
2. Everyone else opens the link, or types the four-letter code.
3. Practice in the yard, dress up, then start the trip.

| Do | Keyboard | Gamepad |
|---|---|---|
| Move | WASD or arrows | Left stick |
| Load, take, lay, pick up, bridge | E or Space (hold to repeat) | A |
| Throw, swap tool, pull up last rail | Q | X |
| Dash | Shift | B |
| Quick chat | 1 to 8 | |
| Robot orders | B | |

Keys can be changed in Settings. Phones get on-screen controls.

## Run it on your computer

`python3 -m http.server` in this folder, then open http://localhost:8000. Nothing to build.

## How online play works

Free public relay servers introduce the players. After that, everyone connects straight to the host's browser, which means friends in a room can see each other's IP address, as in most peer-to-peer games. If a network blocks direct links, play continues through the relays with more delay. If the host drops, the next player reopens the room from the last station.

## Change things

- `js/content.js`: places, route twists, difficulty, perks, train cars, characters, hats
- `js/sim.js`: the rules, run by the host
- `js/bot.js`: robot helpers
- `js/render.js`, `js/chars.js`, `js/audio.js`: look and sound, all made in code
- `npm test`: robots play whole trips and report crashes per stop

Uses [three.js](https://threejs.org) (MIT) and the Grandstander font (OFL), both in `vendor/`.
