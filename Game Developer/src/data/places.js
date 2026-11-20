// The kinds of places as the screen shows them (step 5 and 7 of the plan): the Swedish word, the chip's words on
// the map ("Närmaste mack"), the colour of the icon and the ring, the icon. Pure data.
export const PLACE_KINDS = {
  fuel: { name: 'Bensinmack', near: 'Närmaste mack', color: '#ff8a1f', icon: '⛽' },
  dealer: { name: 'Bilhandlare', near: 'Bilhandlare', color: '#ffd400', icon: '🚗' },
  garage: { name: 'Verkstad', near: 'Verkstad', color: '#94a3b8', icon: '🔧' },
  carwash: { name: 'Biltvätt', near: 'Biltvätt', color: '#38bdf8', icon: '🫧' },
  estate: { name: 'Mäklare', near: 'Mäklare', color: '#e07a3f', icon: '🏠' },
  station: { name: 'Station', near: 'Stationen', color: '#3b82f6', icon: '🚆' },
  hotel: { name: 'Hotell', near: 'Hotell', color: '#14b8a6', icon: '🛏️' },
  food: { name: 'Restaurang', near: 'Restaurang', color: '#f2a007', icon: '🍔' },
  supermarket: { name: 'Butik', near: 'Butik', color: '#ef4444', icon: '🛒' },
  pharmacy: { name: 'Apotek', near: 'Apotek', color: '#22c55e', icon: '💊' },
  // The houses (step 11): for sale, and the player's own.
  house: { name: 'Till salu', near: 'Hus till salu', color: '#f59e0b', icon: '🏡' },
  myhouse: { name: 'Ditt hus', near: 'Ditt hus', color: '#22c55e', icon: '🏠' },
  // The sights to find and the made-up villa (group 9 of Robin's second list).
  sight: { name: 'Sevärdhet', near: 'Sevärdhet', color: '#d946ef', icon: '📸' },
  villa: { name: 'Villa', near: 'Villan', color: '#39d353', icon: '🏰' },
  // A job's own spots: a home's door, a race's checkpoint.
  home: { name: 'Adress', near: 'Adress', color: '#a78bfa', icon: '📍' },
  race: { name: 'Kontroll', near: 'Kontroll', color: '#f8fafc', icon: '🏁' },
};
