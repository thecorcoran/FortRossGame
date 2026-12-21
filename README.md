# Fort Ross: Thirty Years at Metini

A turn-based strategy game about the Sonoma coast, 1812 to 1841. One turn is one year, and you have thirty of them, which is how long the real Fort Ross lasted.

**Play:** https://thecorcoran.github.io/FortRossGame/

Works on phones and computers, needs no install or account, and saves by itself.

## The game

Choose one of four peoples, each played differently:

- **Russian-American Company**: carpenters, clerks and a supply ship from Sitka
- **Kashaya Pomo**: at home here, quick through the redwoods, good at accords
- **Alutiiq and Unangan Artel**: sea hunters who go farther and fight from their boats
- **Alta California**: riders and ranches

Explore through the fog, make accords with villages, work the land inside your border, learn, trade, and leave the greatest Legacy by 1841. War is possible and costly. Sea otters pay at once, but a raft that is hunted out never comes back.

Play on a squeezed map of the real coast, or on a newly imagined one each time. The Almanac (under More) tells the real history, says what the game changed, and lists sources.

**Controls:** tap to select, tap a white ring to move. Drag to pan, pinch to zoom, twist to turn. On a keyboard: Q and E turn, arrows pan, N next unit, T knowledge, Enter ends the year.

## The code

Plain JavaScript, no build step and no dependencies. Open `index.html`.

| File | What it holds |
| --- | --- |
| `js/data.js` | Peoples, knowledge, units, map, yearly events, almanac. **Most changes start here.** |
| `js/engine.js` | The rules. No screen code. |
| `js/ai.js` | Computer players |
| `js/sprites.js` | Voxel models written in code and drawn as sprite stacks |
| `js/render.js` | The board |
| `js/ui.js` | Touch, panels, sound, saving |
| `tests/sim.js` | `node tests/sim.js 100` plays 100 games on each map, checks the rules and prints balance figures |
| `classic/` | The first version, a real-time strategy game, still playable |
