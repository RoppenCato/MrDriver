// What a place offers, as the panel's rows (step 7 of the plan): the services the rules sell (fuel, a wash, a
// snack, a repair, a night at the hotel, the train) with their prices from the rules, and the doors to the bigger
// screens (the garage's shop, the dealer, the houses, the jobs) when the game has them. The words are Swedish.
import { priceOf, activeCar } from '../rules/game.js';
import { houseIncome, HOUSE_SLOTS } from '../data/economy.js';
import { kr } from '../ui/status.js';
import { JOB_KINDS } from '../sim/jobs.js';

// The jobs a place starts (step 8): the door's key, the job's kind, the row's words.
export const JOB_OF_DOOR = { taxi: 'taxi', groceries: 'delivery', food: 'food', pharmacy: 'pharmacy', cardelivery: 'cardelivery' };
const DOOR_ROWS = {
  taxi: { icon: '🚕', label: 'Kör taxi', note: 'En passagerare väntar här' },
  groceries: { icon: '🛒', label: 'Leverera varor', note: 'Till en adress i stan' },
  food: { icon: '🍕', label: 'Leverera mat', note: 'Varm mat, kör snabbt' },
  pharmacy: { icon: '💊', label: 'Leverera medicin', note: 'Ömtåligt, kör mjukt' },
  cardelivery: { icon: '🔑', label: 'Leverera en kunds bil', note: 'Kör en finare bil, utan en skråma' },
};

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
        // A row for every other map there is (`ctx.others`: [{ id, name }]), four at most.
        const price = priceOf(state, 'train');
        for (const o of (ctx.others || []).slice(0, 4)) rows.push({ key: `train:${o.id}`, icon: '🚆', label: `Tåget till ${o.name}`, note: 'Bilen följer med', price, disabled: state.money < price });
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
      case 'groceries':
      case 'food':
      case 'pharmacy':
      case 'cardelivery': {
        if (!doors.has(key)) break;
        const kind = JOB_OF_DOOR[key];
        const need = JOB_KINDS[kind].level;
        const row = DOOR_ROWS[key];
        if (state.level < need) rows.push({ key, icon: row.icon, label: row.label, note: `Öppnas på nivå ${need}`, disabled: true });
        else rows.push({ key, icon: row.icon, label: row.label, note: row.note, go: true });
        break;
      }
      // The houses (step 11).
      case 'buyHouse':
        rows.push({ key, icon: '🔑', label: place.flat ? 'Köp lägenheten' : 'Köp huset', note: `${place.area} m² · +${HOUSE_SLOTS} garageplatser · ${kr(houseIncome(place.price))} om dagen`, price: place.price, disabled: state.money < place.price });
        break;
      case 'setHome':
        rows.push(place.home ? { key, icon: '🏠', label: 'Ditt hem', note: 'Här startar du', disabled: true } : { key, icon: '🏠', label: 'Gör till ditt hem', note: 'Starta här nästa gång', go: true });
        break;
      case 'cars':
        rows.push({ key, icon: '🚗', label: 'Byt bil', note: `Dina bilar: ${state.cars.length}`, go: true });
        break;
      default:
        break;
    }
  }
  return rows;
}
