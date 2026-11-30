// The kinds of places as the screen shows them (step 5 and 7 of the plan): the Swedish word, the chip's words on
// the map ("Närmaste mack"), the colour of the icon and the ring, the icon, and `what`: a line on what is done or
// bought there, shown on the map when the place is tapped (Robin, 2026-11-21: "stores on the map should give you a
// basic tooltip of what type of stuff you could buy (type of cars, bikes, etc)"). Pure data.
export const PLACE_KINDS = {
  fuel: { name: 'Bensinmack', near: 'Närmaste mack', color: '#ff8a1f', icon: '⛽', what: 'Tanka bilen. Här finns också något att äta på vägen.' },
  dealer: { name: 'Bilhandlare', near: 'Bilhandlare', color: '#ffd400', icon: '🚗', what: 'Köp och provkör: bilar, cyklar, skateboards, sparkcyklar, mopeder, motorcyklar och gokart. Byt in eller sälj din bil.' },
  garage: { name: 'Verkstad', near: 'Verkstad', color: '#94a3b8', icon: '🔧', what: 'Lack, fälgar, spoiler, dekaler, skylt. Motor, däck, bromsar. Lagar skador.' },
  carwash: { name: 'Biltvätt', near: 'Biltvätt', color: '#38bdf8', icon: '🫧', what: 'Tvättar bilen ren.' },
  estate: { name: 'Mäklare', near: 'Mäklare', color: '#e07a3f', icon: '🏠', what: 'Hus och lägenheter till salu: en egen start och fler garageplatser.' },
  station: { name: 'Station', near: 'Stationen', color: '#3b82f6', icon: '🚆', what: 'Ta tåget med bilen till en annan stad, eller flyget till Miami.' },
  airport: { name: 'Flygplats', near: 'Flygplatsen', color: '#3b82f6', icon: '✈️', what: 'Ta flyget med bilen till en annan stad.' },
  // A road to another town (2026-11-30): at the map's edge, on the road itself.
  road: { name: 'Väg till en annan stad', near: 'Vägen ut', color: '#16a34a', icon: '🛣️', what: 'Kör själv till en annan stad. Det kostar inget, och bilen du kör följer med.' },
  hotel: { name: 'Hotell', near: 'Hotell', color: '#14b8a6', icon: '🛏️', what: 'Sov över och vakna när du vill.' },
  food: { name: 'Restaurang', near: 'Restaurang', color: '#f2a007', icon: '🍔', what: 'Fyra rätter. Varje rätt ger en bonus i tio minuter: mer lön, mer erfarenhet, snabbare bil eller snålare tank.' },
  supermarket: { name: 'Butik', near: 'Butik', color: '#ef4444', icon: '🛒', what: 'Här hämtas varor till budjobb.' },
  pharmacy: { name: 'Apotek', near: 'Apotek', color: '#22c55e', icon: '💊', what: 'Här hämtas medicin till apoteksjobb.' },
  // The houses (step 11): for sale, and the player's own.
  house: { name: 'Till salu', near: 'Hus till salu', color: '#f59e0b', icon: '🏡', what: 'Till salu. Köp det för en egen start, ett garage och hyra varje dag.' },
  myhouse: { name: 'Ditt hus', near: 'Ditt hus', color: '#22c55e', icon: '🏠', what: 'Ditt hem: sov, garaget och Blocket.' },
  // The sights to find and the made-up villa (group 9 of Robin's second list).
  sight: { name: 'Sevärdhet', near: 'Sevärdhet', color: '#d946ef', icon: '📸', what: 'En sevärdhet: stanna i ringen första gången för en belöning.' },
  villa: { name: 'Villa', near: 'Villan', color: '#39d353', icon: '🏰', what: 'En grön Lamborghini står på uppfarten att provköra.' },
  // The evening's car meet (data/meets.js): on a big shop's car park, from six to midnight.
  meet: { name: 'Bilträff', near: 'Bilträffen', color: '#f97316', icon: '🚘', what: 'Kvällens bilträff, 18 till midnatt. Visa upp din bil: de tre snyggaste vinner pengar.' },
  // The skatepark (on the map only: it has no ring and no panel).
  skatepark: { name: 'Skatepark', near: 'Skateparken', color: '#a855f7', icon: '🛹', what: 'Ramper, en box och en rail. Hoppa med ett tryck på vänster tumme, och tryck igen i luften för ett trick.' },
  // A vehicle hidden in the town (the achievements): its ring, seen only when he is there.
  hidden: { name: 'Gömt fordon', near: 'Gömt fordon', color: '#f472b6', icon: '🔎', what: 'Ett gömt fordon: stanna här så låses det upp i bilhallen.' },
  // A boat station (2026-11-30): a jetty at the water's edge.
  boats: { name: 'Båtstation', near: 'Båtar', color: '#06b6d4', icon: '⛵', what: 'Hyr eller köp en båt, en vattenskoter eller en kajak och kör ut på vattnet. I Everglades: en sumpbåt, och leta alligatorer. Kom tillbaka till en brygga för att gå iland.' },
  // An alligator to show the tourists on a safari (its ring only).
  gatorSpot: { name: 'Alligator', near: 'Alligator', color: '#84cc16', icon: '🐊' },
  // A buoy of a buoy race (its ring only).
  buoy: { name: 'Boj', near: 'Boj', color: '#f97316', icon: '🚩' },
  // A job's own spots: a home's door, a race's checkpoint.
  home: { name: 'Adress', near: 'Adress', color: '#a78bfa', icon: '📍' },
  race: { name: 'Kontroll', near: 'Kontroll', color: '#f8fafc', icon: '🏁' },
};
