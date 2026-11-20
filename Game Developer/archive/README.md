# Archive: code that is no longer used

Kept, not deleted, in case it is needed again (the template's rule). Newest at the bottom.

- `townMesh.js` (2026-11-04, Arthur, GD): the town as one mesh per kind for the whole town. Replaced in step 2 of the
  plan by `src\view\town\` (the same meshes cut into 200 m tiles, so the phone draws only what is near).
- `carMesh.js` (2026-11-04, Arthur, GD): the white Up as two extruded side profiles. Replaced in step 4 of the plan
  by the car builder (`src\view\car\`) and `src\view\playerCar.js`.
- `view\walker.js` (2026-11-20, Arthur, GD): the player on foot as a figure of boxes with four swinging limbs, the
  first stand-in of "På gatan". Replaced the same day by `src\view\figures.js` (one body with knees and elbows for
  the hero, the people and the aliens), after Robin: "make a nicer character model and better models for people
  walking around". The people's own box figure in `src\view\traffic.js` went the same way (in git: cdb3406).
