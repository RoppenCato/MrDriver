# The driving game, the second list (the branch `main`)

Robin, 2026-11-20: "Lets leave the branch and go back to the MrDriver game. There are things we can improve." He
sent some thirty things; Arthur, GD sorted them into eleven groups in the order to build them, and he said: "Order
is good", then "do that, then 2-4". His own words for each thing are in `playtests.md`, round 8 of the driving
game. Three answers of his: the celebrity's villa in Lindö is a made-up one with no name ("Yeah that makes sense");
the starting car stays the Up ("Up"); the order below.

Marks: [x] built, [ ] not yet. "Checked by Robin" is his to say.

## 1. Bugs first [x] (commit bd6681e)
- [x] a. A race starts facing along its course, after a fade to black.
- [x] b. "Dina bilar" says plainly how many cars he has; a button a car.
- [x] c. Tilt steering reads the lean for the way the phone is held.

## 2. A bigger Norrköping
- [x] a. The whole town: a 7.2 km square (Eneby and Haga in the west, Ingelsta and Stadium's warehouse in the
  north, Hageby in the south). Its picture is built a 600 m square at a time (`src\view\town\chunks.js`).
  **Lindö is not in yet** (it lies east of the square; it comes with 9c).
- [x] b. He starts in a rented flat on Lindövägen (the lowest-numbered block of flats there), the car on the
  street beside it. The rent is 5c.

## 3. Clean the map [ ]
- [ ] a. Lampposts, trees and models that stand in or clip into a street.
- [ ] b. Pedestrians keep to pavements and cross only at zebra crossings.
- [ ] c. Other cars turn smoothly in corners.
- [ ] d. Traffic lights where the map has them, obeyed by the traffic.

## 4. How driving feels [ ]
- [ ] a. Physics on a hit by what hits what, and how fast.
- [ ] b. Things to knock over: bins, signs, cones, fences.
- [ ] c. Drift with a second finger; more dust the longer and faster.
- [ ] d. The horn bottom left; pressing it never drifts.
- [ ] e. Half and full beam; other cars easier to see at night.

## 5. Time and home [ ]
a. a small clock; b. sleep at home, wake at 06, 12, 18 or 24; c. weekly rent; d. modify vehicles at home.

## 6. Money that adds up [ ]
a. prices and pay set together (2 to 3 missions for a simple vehicle, 10 to 15 for a supercar); b. Blocket
(second-hand cars from the flat, haggling, selling); c. meals with a 10-minute buff.

## 7. Cars and parts [ ]
a. ten cars, balanced; b. parts owned and moved between cars; c. paint by colour, decals; d. his own plate; e.
shops for vehicles and parts. (Paint, rims, spoilers and the plate exist in the workshop today.)

## 8. Races [ ]
a. against the clock, against one car, against five, streets cleared for the last two; b. if racing others does not
drive well, say so and keep the clock.

## 9. A town worth looking at [ ]
a. trees, bushes, flowers in the green; b. the harbour by Rådhuset; c. places of interest, statues, local missions,
and a made-up celebrity villa in Lindö with a green Lamborghini (no name on it); d. the tram, its route and colours;
e. pedestrians with faces.

## 10. Other vehicles [ ]
a. bikes, skateboards, scooters, electric kick-scooters, three models each; b. start with the Up and a simple bike;
c. their own handling and crash physics.

## 11. Sound [ ]
a. a less monotonous drive, engines by car; b. whether a free or local radio stream may play in the car.

## What the big town changed, and what is open

- The file is 4.8 MB (1.2 MB before it is unpacked by the phone); read whole, about 200 MB in memory at the start
  where building it whole took 1.3 GB.
- A save's owned houses are named by the house's place in the map's list, which changed: a house bought in the old
  small map is not found in the new one. (Robin had none.)
- One corner in a hundred of the "back to the road" lifts is let through by the test in the new outskirts; to be
  found in group 3.
- The street game (`gatan`) still has the small map: the two branches have grown apart (its map-file reader, its
  layout in two flows and its steady camera are not here). Which of that should come over is Robin's to say.
- Not tried on a real phone: how fast the big town loads and whether a chunk built while driving is felt.
