# Mycelium Abacus — Updated 5-Level Build

## Run the game
1. Keep `index.html`, `style.css`, and `game.js` in the same folder.
2. Open `index.html` in a modern browser.
3. No server, package installation, or external assets are required.

## Controls
- Click a bead to select it.
- Click another column to move the selected bead.
- Use Left / Right arrow keys to move a selected bead to an adjacent column.
- Press Escape to cancel selection.
- Pause, resume, restart, toggle sound, or choose any unlocked level.

## Game features
- Five increasingly complex balancing puzzles.
- Beads have values of 1, 2, or 3; each column must match its target sum.
- Moving spore clouds create temporary dead-end columns on later levels.
- EMP pulses temporarily lock a random column on levels 2–5.
- Timer, move counter, sound effects, pause, restart, and win/lose states.
- Completed levels unlock the next level. Progress is saved locally in the browser.

## Notes
- Browser local storage is used only to remember unlocked levels.
- Sound uses the Web Audio API and starts after the first user interaction in browsers that require it.
- The project uses plain HTML, CSS, and JavaScript with Canvas 2D.
