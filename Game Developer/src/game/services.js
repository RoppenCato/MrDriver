// What a place offers, as the panel's rows (step 7 of the plan): the services the rules sell (fuel, a wash, a
// snack, a repair, a night at the hotel, the train) with their prices from the rules, and the doors to the bigger
// screens (the garage's shop, the dealer, the houses, the jobs) when the game has them. The words are Swedish.
import { priceOf, activeCar, gameDay, buffNow, WAKE_HOURS, RIDE_RENT } from '../rules/game.js';
import { houseIncome, HOUSE_SLOTS, RENT_WEEK, MEALS, MEAL_BY_ID, MEAL_MINUTES } from '../data/economy.js';
import { CAR_BY_ID } from '../data/cars.js';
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
        // Every other town: the train within the country, a flight abroad (five times the ticket). A town with
        // an airport flies from there and takes the train at its stations.
        for (const t of ctx.towns || []) {
          if (place.kind === 'airport' ? !t.far : t.far && ctx.airport) continue;
          const price = priceOf(state, 'train') * (t.far ? 5 : 1);
          rows.push({ key: `train:${t.id}`, icon: t.far ? '✈️' : '🚆', label: `${t.far ? 'Flyget' : 'Tåget'} till ${t.name}`, note: 'Bilen följer med', price, disabled: state.money < price });
        }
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
      case 'road':
        // The road to another town: he drives himself, for nothing.
        rows.push({ key: `road:${place.to}`, icon: '🛣️', label: place.label, note: place.note, go: true });
        break;
      case 'boats':
        // A swamp's station has the airboat and the kayak, and a job of the marsh's own: show the tourists five
        // alligators. Any other has the boats and the jet skis.
        if (doors.has(key) && place.swamp) rows.push({ key, icon: '🚤', label: 'Sumpbåt och kajak', note: 'Hyr för en tur eller köp, kör ut i träsket och leta alligatorer', go: true });
        else if (doors.has(key)) rows.push({ key, icon: '⛵', label: 'Båtar och vattenskotrar', note: 'Hyr för en tur eller köp, och kör ut på vattnet', go: true });
        // (A station on a beach hires out a buggy for the sand: a road car wades there.)
        if (!place.swamp && place.beach && doors.has('buggy')) rows.push({ key: 'buggy', icon: '🏖️', label: 'Hyr en strandbuggy', note: 'Fem minuter. Den flyger fram på sanden, där en vanlig bil kör fast.', price: RIDE_RENT.buggy, disabled: state.money < RIDE_RENT.buggy });
        // (On the sea: a race round buoys, on the station's jet ski.)
        if (!place.swamp && doors.has('buoys')) rows.push({ key: 'buoys', icon: '🚩', label: 'Kör ett bojlopp', note: 'Runda bojarna på två och en halv minut. Vattenskotern ingår, och du får betalt.', go: true });
        if (place.swamp && doors.has('safari')) rows.push({ key: 'safari', icon: '🐊', label: 'Kör en alligatorsafari', note: 'Visa turisterna fem alligatorer på fyra minuter. Sumpbåten ingår, och du får betalt.', go: true });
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
      // Home (group 5 and 6 of Robin's second list): sleep, the garage, Blocket, the rent.
      case 'sleep': {
        const owes = place.rented && state.rental.debt > 0;
        rows.push({ key, icon: '🛏️', label: 'Sov', note: owes ? 'Betala hyran först' : 'Vakna klockan 06, 12, 18 eller 24', go: true, disabled: owes });
        break;
      }
      case 'homeGarage':
        rows.push({ key, icon: '🧰', label: 'Garaget', note: state.parts.length ? `Flytta delar mellan bilarna · ${state.parts.length} i förrådet` : 'Flytta fälgar, spoiler och takbox mellan bilarna', go: true });
        break;
      case 'blocket':
        rows.push({ key, icon: '📰', label: 'Blocket', note: 'Köp begagnat, pruta, sälj dina bilar', go: true });
        break;
      case 'rent': {
        if (!state.rental.on) break;
        const debt = state.rental.debt;
        const days = Math.max(0, state.rental.paidTo - gameDay(state));
        if (debt > 0) rows.push({ key, icon: '🧾', label: 'Betala hyran', note: 'Du ligger efter med hyran', price: debt, disabled: state.money < debt });
        else rows.push({ key, icon: '🧾', label: `Hyra ${kr(RENT_WEEK)} i veckan`, note: days <= 1 ? 'Dras i morgon' : `Dras om ${days} dagar`, disabled: true });
        break;
      }
      case 'endRental':
        if (state.rental.on) rows.push({ key, icon: '📦', label: 'Säg upp hyreslägenheten', note: `Slipp hyran på ${kr(RENT_WEEK)} i veckan`, go: true, disabled: state.rental.debt > 0 });
        break;
      case 'sight': {
        const town = place.id.split(':')[1];
        const found = state.sights.filter((x) => x.split(':')[1] === town).length;
        rows.push({ key, icon: '📸', label: state.sights.includes(place.id) ? 'Hittad!' : 'En sevärdhet', note: `${found} av ${ctx.sights || '?'} kända platser i stan`, disabled: true });
        if (place.fact) rows.push({ key, icon: '💡', label: 'Visste du?', note: place.fact, disabled: true });
        break;
      }
      case 'hiddenDrive': {
        const m = CAR_BY_ID[place.model];
        rows.push({ key, icon: '🔎', label: `Du hittade en ${m.name.toLowerCase()}!`, note: `Den finns i bilhallen nu, för ${kr(m.price)}`, disabled: true });
        rows.push({ key, icon: '🔑', label: 'Provkör den', note: 'En och en halv minut', go: true });
        break;
      }
      case 'meetShow': {
        const shown = state.meet && state.meet.day === gameDay(state);
        const model = CAR_BY_ID[activeCar(state).model];
        rows.push({ key, icon: '🚘', label: `${ctx.meetCars || 'Några'} bilar har kommit i kväll`, note: 'Kör runt och titta. Träffen håller på till midnatt.', disabled: true });
        if (shown) rows.push({ key, icon: '🏅', label: 'Du har visat upp en bil i kväll', note: 'Kom tillbaka i morgon kväll, då är träffen på ett annat ställe.', disabled: true });
        else if (model.ride) rows.push({ key, icon: '🚗', label: 'Träffen är för bilar', note: 'Byt till en bil hemma och kom tillbaka.', disabled: true });
        else rows.push({ key, icon: '🏆', label: `Visa upp din ${model.name}`, note: 'Domarna tittar på bilen, vad du gjort med den och om den är ren och hel.', go: true });
        break;
      }
      case 'villaDrive':
        rows.push({ key, icon: '🟢', label: 'Provkör Lamborghinin', note: 'Den gröna på uppfarten, en och en halv minut', go: true });
        break;
      case 'meal': {
        const b = buffNow(state, ctx.now || 0);
        const m = b ? MEAL_BY_ID[b.meal] : null;
        rows.push({ key, icon: '🍽️', label: 'Ät något', note: m ? `${m.name} verkar ${Math.max(1, Math.ceil((b.until - ctx.now) / 60000))} min till` : `En rätt hjälper dig i ${MEAL_MINUTES} minuter`, go: true });
        break;
      }
      default:
        break;
    }
  }
  return rows;
}

/** The rows for "Sov": the four hours to wake at, and back. */
export function sleepRows() {
  const names = { 6: 'Tidig morgon', 12: 'Mitt på dagen', 18: 'Kväll', 24: 'Midnatt' };
  return [...WAKE_HOURS.map((h) => ({ key: `sleep:${h}`, icon: h === 24 ? '🌙' : h === 18 ? '🌇' : h === 6 ? '🌅' : '☀️', label: `Vakna ${String(h % 24).padStart(2, '0')}:00`, note: names[h], go: true })), { key: 'back', icon: '‹', label: 'Tillbaka', note: '' }];
}

/** The rows for "Ät något": the meals with their prices and what each does, and back. */
export function mealRows(state) {
  return [...MEALS.map((m) => ({ key: `meal:${m.id}`, icon: m.icon, label: m.name, note: `${m.note} · ${MEAL_MINUTES} min`, price: m.price, disabled: state.money < m.price })), { key: 'back', icon: '‹', label: 'Tillbaka', note: '' }];
}
