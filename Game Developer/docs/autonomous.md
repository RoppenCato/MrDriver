# What the Game Developer may do alone

Robin, 2026-11-04 (the template): a list the Game Developer works through on his own in a long session, while Robin is
away or asleep, asking the Art and Sound Directors for what is needed as he goes. The rules first, then the list.

## The rules of a session alone

1. Only items that need no decision of Robin's: a build, a fix, a test, a check, a doc, a request to a studio, a
   stand-in. Never a design change, a felt number set as final, a pick between concepts or songs, an install, a
   deploy, a cost, or anything that touches his save or his page.
2. One item at a time, in the order below. Tests and the build, and the pane at the judging size before the commit.
   A commit per item, pushed when there is a remote. An item that fails twice is left with a note and the next is taken.
3. The studios are asked with the form in `requests.md`; a stand-in goes in the game meanwhile; a drop that lands during
   the session is copied in and committed.
4. Everything learnt goes where it belongs at once: a bug into a test, an idea into `idea-bank.md`, a mistake into
   `lessons.md`, a changed system into `docs\state\`.
5. The session ends with the morning report (the form in `requests.md`): done, asked, checked, waits for Robin, found,
   next. Robin's usage rule holds: at 90% of the weekly limit, switch to Opus.

## The list (kept current; from `plan-chapter-1.md`, the items marked "alone")

- `[ ]` The settings with a version (mute, fewer effects, the pixel ratio), `localStorage` under one key, a migration
  ready; the test: a settings blob at version 0 migrates, a broken one gives the defaults.
- `[ ]` The frame log and the error log on the phone: a small panel behind `?fps=1` and a button in the settings that
  copies both; the test: the log holds the last 240 frames and says the average and the worst.
- `[ ]` Lite mode picked by the device: shadows off when the first second's frames are slow; the test in the pane.
- `[ ]` Bridges: a road tagged `bridge=yes` raised 5 m with sloped ends, so the car drives over the river in
  Norrköping and not through it; the test: a town with a bridge has a road above water.
- `[ ]` A third town as a check that adding one is one line and one command (Uppsala centre); its test passes.
- `[ ]` The install prompt (`beforeinstallprompt`) on the menu; checked in the pane.
- `[ ]` The request to the AD for wave 1 (the form in `requests.md`), with the budgets; the request to the SD.
- `[ ]` The stand-in engine sound in code (a tone that follows the speed, muted by `?mute=1`) until the SD's lands.

## Never alone

- The felt numbers as final (the top speed, how fast it turns, the camera's distance): Robin judges them.
- The look (the AD's three stills are his pick), the music (his pick), the name, the deploy, a new town's choice.

## The last report

2026-11-04: the setup. Waits for Robin: the open questions in the brief (the repo, friends, his devices, the
publishing, his look references, the music, what may be done alone, the name), and his first drive on the phone.
