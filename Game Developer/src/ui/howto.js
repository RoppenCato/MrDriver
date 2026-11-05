// "Så spelar du" (step 17 of the plan): the game on one screen, for a new player: how to drive, the jobs, the
// rings, the money, the shops, the houses, the train, and what to do when stuck. Shown once at the first start and
// from the start screen's button. Swedish, short, an icon a point.

const POINTS = [
  ['🚗', 'Köra', 'Tryck på GAS för att öka farten ett steg i taget och på BROMS för att sakta ner. Håll BROMS för att stanna. Bilen håller farten själv.'],
  ['👆', 'Styra', 'Håll fingret på vänster eller höger sida av skärmen. Längre ut från mitten svänger mer. Du kan också luta telefonen (Inställningar).'],
  ['💨', 'Sladda', 'Tryck två gånger snabbt på BROMS: handbromsen! Bakdelen glider ut i kurvan.'],
  ['💼', 'Jobb', 'Tryck på Jobb för uppdrag nära dig: taxi, varor, mat, medicin och gatulopp. Följ den blå linjen.'],
  ['⭕', 'Ringarna', 'Stanna i en ring för att hämta, lämna eller gå in: macken, biltvätten, verkstan, bilhallen, mäklaren, stationen.'],
  ['⭐', 'Stjärnor och pengar', 'Snabbt och utan krockar ger tre stjärnor och mest pengar. Pengarna räcker till fälgar, lack, motor, nya bilar och hus.'],
  ['🏠', 'Hus', 'Köp ett hem: där startar du, du får fler platser för bilar och lite hyra varje dag.'],
  ['🚆', 'Tåget', 'På stationen tar du tåget till den andra staden. Bilen följer med.'],
  ['🗺️', 'Karta', 'Tryck på den runda kartan för att se hela stan. Tryck på en plats och "Kör dit".'],
  ['🛟', 'Fastnat?', 'Tryck på "Till vägen" så hamnar bilen på närmaste gata.'],
];

export function createHowTo({ onClose } = {}) {
  const el = document.createElement('div');
  el.id = 'howto';
  el.className = 'sheet';
  el.dataset.ui = '';
  el.hidden = true;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.innerHTML = `
    <div class="sh"><b>Så spelar du</b><button type="button" class="x">Kör!</button></div>
    ${POINTS.map(([icon, title, text]) => `<div class="hp"><span>${icon}</span><div><b>${title}</b><p>${text}</p></div></div>`).join('')}
    <button type="button" class="go">Nu kör vi!</button>`;
  document.body.appendChild(el);
  const close = () => {
    el.hidden = true;
    if (onClose) onClose();
  };
  el.querySelector('.x').addEventListener('click', close);
  el.querySelector('.go').addEventListener('click', close);
  return {
    show() {
      el.hidden = false;
      el.scrollTop = 0;
    },
    get open() {
      return !el.hidden;
    },
  };
}
