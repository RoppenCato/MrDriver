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

## 3. Clean the map [x]
- [x] a. Nothing stands in a street: the lamp posts, signs, bins and trees are one list the game makes
  (`src\sim\furniture.js`, the world's `free`), never on a road's surface, in a house or in the water. Bushes,
  benches and flagpoles are checked the same way.
- [x] b. Pedestrians keep to the pavement they are on, follow it round the corner, and cross only at zebra
  crossings. At a dead end they turn back. (They do not wait for a green light; mine, not asked.)
- [x] c. Other cars drive a curve through a junction and slow for a sharp one; a kink in a street is a bend, not a
  snap. A turn right round is done slowly across the street.
- [x] d. Traffic lights at the 47 junctions where the map has them: a post at each stop line, the lamps lit by a
  clock (10 s green, 2 s amber, mine), obeyed by the traffic. The player may run a red; nothing happens yet.

## 4. How driving feels [x]
- [x] a. A hit goes by what is hit and how fast: a wall and a tree stop the car as before; a car of the traffic is
  sent off by the blow and turned by it, and the player keeps the share of speed his car's weight earns (a small
  car nearly stops against a van, a heavy one goes through a small one). A parked car still stands like a wall.
- [x] b. Things to knock over: cones (a few small roadworks), bins, road signs and lamp posts. A cone costs
  nothing, a lamp post a quarter of the speed and a dent; slowly, a post stands and stops the car. **Fences are
  not in**: they are still walls.
- [x] c. Drift with a second finger: the first finger steers, a second one held (0.15 s) is the handbrake for as
  long as it is down; with the stick, a finger on the picture. More and thicker dust the longer and faster.
- [x] d. The horn is bottom left, over the pedals; a button never counts as a drift finger.
- [x] e. Half and full beam on a button beside the horn; the road itself is lit now. Other cars have headlights
  and tail lights at night.

All the numbers in 3 and 4 are mine until Robin has felt them: the lights' clock, the drift's 0.15 s, what each
thing costs in speed, how far a hit car is sent, the two beams.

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
