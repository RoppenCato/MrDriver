// "Så spelar du" (step 17 of the plan): the game on one screen, for a new player: how to drive, the jobs, the
// rings, the money, the shops, the houses, the train, and what to do when stuck. Shown once at the first start and
// from the start screen's button. Swedish, short, an icon a point. Driving is told for the controls chosen.

// The stick (Robin, 2026-11-05), the default.
const STICK = [
  ['🕹️', 'Köra', 'Håll tummen på spaken längst ner. Högre upp kör fortare: 15, 30, 50, 70, 90. STOPP står still, BACKA backar. Släpp så stannar bilen.'],
  ['👆', 'Styra', 'Flytta tummen åt vänster eller höger på spaken. I mitten kör du rakt fram, längre ut svänger mer. Telefonen surrar när du byter fart. Spaken kan stå till vänster, i mitten eller till höger (Inställningar).'],
  ['💨', 'Sladda', 'Tryck två gånger snabbt med tummen: handbromsen! Bakdelen glider ut i kurvan.'],
];
// The pedals (Robin, 2026-11-04), a setting.
const PEDALS = [
  ['🚗', 'Köra', 'Tryck på GAS för att öka farten ett steg i taget och på BROMS för att sakta ner. Håll BROMS för att stanna. Bilen håller farten själv.'],
  ['👆', 'Styra', 'Håll fingret på vänster eller höger sida av skärmen. Längre ut från mitten svänger mer. Du kan också luta telefonen (Inställningar).'],
  ['💨', 'Sladda', 'Tryck två gånger snabbt på BROMS: handbromsen! Bakdelen glider ut i kurvan.'],
];

// "På gatan" (Robin, 2026-11-20): on foot, taking cars, the police, the scrapyard. Told first.
const STREET = [
  ['🚶', 'Gå och spring', 'Dra med tummen var som helst på skärmen. En liten bit går han, längre ut springer han. Släpp så står han still.'],
  ['🚗', 'Kliv in i bilar', 'Gå fram till en bil och tryck på den runda knappen. Din egen bil kliver du in i direkt. En annan bil tar en stund att öppna, och ibland går larmet.'],
  ['🚦', 'Bilar i trafiken', 'Ställ dig i vägen så stannar bilen. Gå fram till den och tryck på knappen. Föraren springer iväg och ringer polisen.'],
  ['⭐', 'Polisen', 'Stjärnor uppe till höger betyder att polisen jagar dig. Står du still bredvid en polisbil blir du gripen och får böter. Kör ifrån dem eller göm dig bakom ett hus tills stjärnorna slocknar. En omlackering på verkstan hjälper också.'],
  ['♻️', 'Skroten', 'Skroten köper bilar som inte är dina. De tre bilarna på listan betalar bäst. Med nya skyltar kan du behålla en bil.'],
];

const POINTS = [
  ['💼', 'Jobb', 'I en bil: tryck på Jobb för uppdrag nära dig: taxi, varor, mat, medicin och gatulopp. Följ den blå linjen.'],
  ['⭕', 'Ringarna', 'Stanna i en ring för att hämta, lämna eller gå in: macken, biltvätten, verkstan, bilhallen, mäklaren, stationen.'],
  ['⭐', 'Stjärnor och pengar', 'Snabbt och utan krockar ger tre stjärnor och mest pengar. Pengarna räcker till fälgar, lack, motor, nya bilar och hus.'],
  ['🏠', 'Hus', 'Köp ett hem: där startar du, du får fler platser för bilar och lite hyra varje dag.'],
  ['🚆', 'Tåget', 'På stationen tar du tåget till den andra staden. Bilen följer med.'],
  ['🗺️', 'Karta', 'Tryck på den runda kartan för att se hela stan. Tryck på en plats och "Kör dit".'],
  ['🛟', 'Fastnat?', 'Tryck på "Till vägen" (den kommer efter en krock, och finns alltid i ☰) så hamnar bilen på gatan.'],
];

/** `controls()` gives the controls chosen ('stick' or 'pedals'), read each time the screen opens. */
export function createHowTo({ onClose, controls = () => 'stick' } = {}) {
  const el = document.createElement('div');
  el.id = 'howto';
  el.className = 'sheet';
  el.dataset.ui = '';
  el.hidden = true;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.appendChild(el);
  const close = () => {
    el.hidden = true;
    if (onClose) onClose();
  };
  function render() {
    const points = [...STREET, ...(controls() === 'pedals' ? PEDALS : STICK), ...POINTS];
    el.innerHTML = `
    <div class="sh"><b>Så spelar du</b><button type="button" class="x">Kör!</button></div>
    ${points.map(([icon, title, text]) => `<div class="hp"><span>${icon}</span><div><b>${title}</b><p>${text}</p></div></div>`).join('')}
    <button type="button" class="go">Nu kör vi!</button>`;
    el.querySelector('.x').addEventListener('click', close);
    el.querySelector('.go').addEventListener('click', close);
  }
  render();
  return {
    show() {
      render();
      el.hidden = false;
      el.scrollTop = 0;
    },
    get open() {
      return !el.hidden;
    },
  };
}
