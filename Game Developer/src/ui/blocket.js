// Blocket (Robin, 2026-11-20: "When you're in your apartment you should be able to access blocket, where you can
// buy vehicles second hand with a lot cheaper price and also haggle the price. You can also sell your vehicles."):
// a sheet opened at home. The day's four used cars, each to buy at its price or to bid on (10, 20 or 30% under);
// the seller takes the bid, says his last word, or hangs up. Below, his own cars, each with three prices to ask;
// the buyer pays, offers less, or walks away. The money moves only through the rules. Swedish words.
import { kr } from './status.js';
import { CAR_BY_ID } from '../data/cars.js';
import { blocketOffers, askPrices } from '../data/blocket.js';
import { carValue } from '../data/economy.js';
import { gameDay, garageSlots, carCount } from '../rules/game.js';

const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

export function createBlocket({ session, onClose }) {
  const el = document.createElement('div');
  el.id = 'blocket';
  el.className = 'sheet';
  el.dataset.ui = '';
  el.hidden = true;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.appendChild(el);
  let say = null; // { text, kind } the last thing a seller or a buyer said
  let bidding = null; // the ad whose bids are open

  function act(action) {
    const r = session.act(action);
    const refused = r.events.find((e) => e.t === 'refused');
    if (refused) say = { text: refused.reason, kind: 'warn' };
    return r.events;
  }

  function render() {
    const s = session.state;
    const day = gameDay(s);
    const fresh = s.blocket.day === day ? s.blocket : { gone: [], counter: {}, sellGone: [], sellCounter: {} };
    const offers = blocketOffers(day, s.level).filter((o) => !fresh.gone.includes(o.id));
    const full = carCount(s) >= garageSlots(s);
    const ads = offers.map((o) => {
      const m = CAR_BY_ID[o.model];
      const last = fresh.counter[o.id];
      const price = last || o.ask;
      const bids = bidding === o.id
        ? `<div class="bids">${[10, 20, 30].map((p) => {
            const bid = Math.round((o.ask * (1 - p / 100)) / 100) * 100;
            return `<button type="button" data-bid="${o.id}" data-sum="${bid}">Bjud ${kr(bid)}<small>−${p} %</small></button>`;
          }).join('')}</div>`
        : '';
      return `<div class="ad">
        <i class="sw" style="background:${hex(o.paint)}"></i>
        <div class="at"><b>${m.name}</b><small>${m.year} · ${o.km} 000 km · skick ${Math.round(o.condition * 100)} % · ${o.seller}</small>${last ? `<small class="last">Säljarens sista ord: ${kr(last)}</small>` : ''}</div>
        <div class="ap">${kr(o.ask)}${m.price ? `<small>ny ${kr(m.price)}</small>` : ''}</div>
        <div class="ab"><button type="button" data-buy="${o.id}" data-sum="${price}" ${full || s.money < price ? 'disabled' : ''}>Köp för ${kr(price)}</button><button type="button" data-open="${o.id}" ${full ? 'disabled' : ''}>${bidding === o.id ? 'Stäng' : 'Pruta'}</button></div>
        ${bids}
      </div>`;
    });
    const mine = s.cars.filter((c) => !CAR_BY_ID[c.model].water).map((c) => {
      const m = CAR_BY_ID[c.model];
      const gone = fresh.sellGone.includes(c.uid);
      const offer = fresh.sellCounter[c.uid];
      let buttons;
      if (s.cars.filter((x) => !CAR_BY_ID[x.model].water).length <= 1) buttons = '<small class="last">Din enda bil: den säljer du inte.</small>';
      else if (gone) buttons = '<small class="last">Köparen har tröttnat. Försök i morgon.</small>';
      else {
        buttons = `<div class="bids">${askPrices(c).map((p, i) => `<button type="button" data-ask="${c.uid}" data-sum="${p}">${kr(p)}<small>${['snabb affär', 'rimligt', 'hoppfullt'][i]}</small></button>`).join('')}</div>`;
        if (offer) buttons = `<small class="last">Köparen bjuder ${kr(offer)}.</small><div class="ab"><button type="button" data-take="${c.uid}">Ta budet ${kr(offer)}</button></div>${buttons}`;
      }
      return `<div class="ad mine">
        <i class="sw" style="background:${hex(c.look.paint)}"></i>
        <div class="at"><b>${m.name}${c.uid === s.active ? ' (kör nu)' : ''}</b><small>skick ${Math.round(c.condition * 100)} % · bilhallen ger ${kr(carValue(c))}</small></div>
        <div class="ap"></div>
        ${buttons}
      </div>`;
    });
    el.innerHTML = `
      <div class="sh"><b>Blocket</b><span class="money">${kr(s.money)}</span><button type="button" class="x">Stäng</button></div>
      ${say ? `<p class="say ${say.kind}">${say.text}</p>` : '<p class="note">Begagnade bilar, billigare än i bilhallen. Pruta gärna, men bjud inte för lågt två gånger: då lägger säljaren på.</p>'}
      <h4>Till salu i dag${full ? ' · du har ingen plats för en bil till' : ''}</h4>
      ${ads.join('') || '<p class="empty">Inga annonser kvar i dag. Sov, så kommer nya.</p>'}
      <h4>Sälj en av dina bilar</h4>
      ${mine.join('')}`;
    el.querySelector('.x').addEventListener('click', () => api.hide(true));
    el.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => {
      bidding = bidding === b.dataset.open ? null : b.dataset.open;
      render();
    }));
    const buy = (id, sum) => {
      const ev = act({ t: 'blocketBuy', id, bid: sum });
      const got = ev.find((e) => e.t === 'boughtCar');
      const counter = ev.find((e) => e.t === 'blocketCounter');
      if (got) {
        say = { text: `Affär! ${CAR_BY_ID[got.model].name} för ${kr(got.price)} står hemma hos dig. Byt bil under "Byt bil".`, kind: 'ok' };
        bidding = null;
      } else if (counter) say = { text: `"Nej, men ${kr(counter.price)} kan jag gå med på. Det är mitt sista ord."`, kind: 'talk' };
      else if (ev.some((e) => e.t === 'blocketWalked')) {
        say = { text: '"Nu slösar du min tid." Säljaren lade på. Annonsen är borta i dag.', kind: 'warn' };
        bidding = null;
      }
      render();
    };
    el.querySelectorAll('[data-buy], [data-bid]').forEach((b) => b.addEventListener('click', () => buy(b.dataset.buy || b.dataset.bid, Number(b.dataset.sum))));
    const sold = (ev) => {
      const s2 = ev.find((e) => e.t === 'sold');
      const counter = ev.find((e) => e.t === 'blocketBuyerCounter');
      if (s2) say = { text: `Såld för ${kr(s2.amount)}! Delarna du satt dit har du kvar.`, kind: 'ok' };
      else if (counter) say = { text: `"Det är för dyrt. Jag kan ge ${kr(counter.price)}."`, kind: 'talk' };
      else if (ev.some((e) => e.t === 'blocketBuyerWalked')) say = { text: '"Då får det vara." Köparen gick. Försök i morgon.', kind: 'warn' };
      render();
    };
    el.querySelectorAll('[data-ask]').forEach((b) => b.addEventListener('click', () => sold(act({ t: 'blocketSell', uid: b.dataset.ask, ask: Number(b.dataset.sum) }))));
    el.querySelectorAll('[data-take]').forEach((b) => b.addEventListener('click', () => sold(act({ t: 'blocketSell', uid: b.dataset.take, accept: true }))));
  }

  const api = {
    show() {
      say = null;
      bidding = null;
      render();
      el.hidden = false;
      el.scrollTop = 0;
    },
    hide(tell = false) {
      el.hidden = true;
      if (tell && onClose) onClose();
    },
    get open() {
      return !el.hidden;
    },
  };
  return api;
}
