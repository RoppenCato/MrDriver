# Every page and flag the browser pane can open

The dev server (`npm run dev` in `Game Developer\`, or the root `.claude\launch.json` entry `game`) serves one page.
The AI always adds `?mute=1`. The judging size is 412 by 915 upright (the pane's mobile preset, then the custom size).

| URL | What it is for |
| --- | --- |
| `http://localhost:5174/?mute=1` | the map select screen |
| `http://localhost:5174/?mute=1&town=knivsta` | straight into Knivsta, the clock running |
| `http://localhost:5174/?mute=1&town=norrkoping&fps=1` | Norrköping with the frame log in the corner |
| `http://localhost:5174/?mute=1&town=knivsta&drive=1` | the clock stopped: `window.dev.step(60, { gas: 1 })` drives a second and draws |
| `http://localhost:5174/?mute=1&town=knivsta&lite=1` | no shadows, pixel ratio 1: how a weak phone sees it |
| `http://localhost:5174/?mute=1&page=cars` | every car of the line-up on the turntable, with buttons for the parts; `dev.carsPage.sheet('testarossa')` lays one vehicle from six sides over the page |
| `http://localhost:5174/?mute=1&town=miami` | straight into Miami; `dev.launch('vattenskoter')` puts a jet ski in the water at the nearest boat station |
| `http://localhost:4174/?mute=1` | the built app (`npm run build && npm run preview`), the one that installs |

No editor or test scene yet; the numbers are edited in `src\sim\car.js` (`CAR`) and `src\view\townMesh.js` (`PALETTE`).
