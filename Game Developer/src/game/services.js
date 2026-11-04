// What a place offers, as the panel's rows (step 7 of the plan): the services the rules sell (fuel, a wash, a
// snack, a repair, a night at the hotel, the train) with their prices from the rules, and the doors to the bigger
// screens (the garage's shop, the dealer, the houses, the jobs) when the game has them. The words are Swedish.
import { priceOf, activeCar } from '../rules/game.js';
import { kr } from '../ui/status.js';

/**
 * The rows for a place: { key, icon, label, note, price, disabled, go }. `doors` is the set of screens and jobs the
 * game can open now; `ctx` the other town's name (for the train) and the clock (for the snack's boost).
 */
export function rowsFor(place, state, doors, ctx = {}) {
  const car = activeCar(state);
  const rows = [];
  for (const key of place.services) {
    switch (key) {
      case 'refuel': {
        const price = priceOf(state, 'refuel');
        if (price === null) rows.push({ key, icon: '⛽', label: 'Tanka fullt', note: 'Tanken är full', disabled: true });
        else if (state.money < price) rows.push({ key, icon: '⛽', label: 'Tanka för det du har', note: `Full tank kostar ${kr(price)}`, price: Math.floor(state.money), disabled: state.money < 10 });
        else rows.push({ key, icon: '⛽', label: 'Tanka fullt', note: `Tanken är på ${Math.round(car.fuel * 100)}%`, price });
        break;
      }
      case 'wash': {
        const price = priceOf(state, 'wash');
        rows.push(price === null ? { key, icon: '🫧', label: 'Tvätta bilen', note: 'Bilen är redan ren', disabled: true } : { key, icon: '🫧', label: 'Tvätta bilen', note: 'Ren och blank igen', price, disabled: state.money < price });
        break;
      }
      case 'snack': {
        const price = priceOf(state, 'snack');
        const boosted = state.boostUntil > (ctx.now || 0);
        rows.push({ key, icon: '🥤', label: 'Köp fika', note: boosted ? 'Du är redan pigg' : 'Mer fart i en minut', price, disabled: state.money < price });
        break;
      }
      case 'repair': {
        const price = priceOf(state, 'repair');
        rows.push(price === null ? { key, icon: '🔧', label: 'Laga bilen', note: 'Bilen är hel', disabled: true } : { key, icon: '🔧', label: 'Laga bilen', note: `Skick ${Math.round(car.condition * 100)}%`, price, disabled: state.money < price });
        break;
      }
      case 'hotel': {
        const price = priceOf(state, 'hotel');
        rows.push({ key, icon: '🛏️', label: 'Sov till morgonen', note: 'Vakna klockan sju', price, disabled: state.money < price });
        break;
      }
      case 'train': {
        if (!ctx.otherTown) break;
        const price = priceOf(state, 'train');
        rows.push({ key, icon: '🚆', label: `Tåget till ${ctx.otherTown}`, note: 'Bilen följer med', price, disabled: state.money < price });
        break;
      }
      case 'shop':
        if (doors.has(key)) rows.push({ key, icon: '🎨', label: 'Verkstan', note: 'Lack, fälgar, spoiler, motor', go: true });
        break;
      case 'dealer':
        if (doors.has(key)) rows.push({ key, icon: '🚗', label: 'Bilhallen', note: 'Köp, sälj och provkör', go: true });
        break;
      case 'houses':
        if (doors.has(key)) rows.push({ key, icon: '🏠', label: 'Hus till salu', note: 'Ett hem att starta från', go: true });
        break;
      case 'taxi':
        if (doors.has(key)) rows.push({ key, icon: '🚕', label: 'Taxi', note: 'Passagerare väntar här', go: true });
        break;
      case 'groceries':
        if (doors.has(key)) rows.push({ key, icon: '🛒', label: 'Leverera varor', note: 'Till en adress i stan', go: true });
        break;
      case 'food':
        if (doors.has(key)) rows.push({ key, icon: '🍕', label: 'Leverera mat', note: 'Varm mat, kör snabbt', go: true });
        break;
      case 'pharmacy':
        if (doors.has(key)) rows.push({ key, icon: '💊', label: 'Leverera medicin', note: 'Ömtåligt, kör mjukt', go: true });
        break;
      default:
        break;
    }
  }
  return rows;
}
