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

// "På gatan" (Robin, 2026-11-20): on foot, the hidden aliens and the fight, taking cars, the scrapyard. Told first.
// The police are off for now (Robin, same day: "skip the police for now"), so they are not told.
const STREET = [
  ['👽', 'De är redan här', 'Några av människorna på gatan är utomjordingar i förklädnad. Hitta dem och slå dem. Varje en ger pengar, och när stadens våg är slagen får du en bonus.'],
  ['🚶', 'Gå och spring', 'Dra med tummen var som helst på skärmen. En liten bit går han, längre ut springer han. Släpp så står han still.'],
  ['📡', 'Hitta dem', 'Pejlen uppe till höger visar fler staplar ju närmare en gömd utomjording är. Sedan gäller det att se vem det är. Fyra tecken: 1) den går med stela armar som inte svänger, 2) den stannar och stirrar på dig när du kommer nära, 3) då blinkar ögonen grönt, 4) den hoppar inte till när du tutar. Står du kvar nära den för länge anfaller den.'],
  ['👊', 'Slå', 'Tryck på den röda knappen: slag, slag, spark. Han vänder sig själv mot den närmaste. Slår du först får du in ett dubbelt slag. Slår du en riktig människa ber du om ursäkt och betalar 100 kr.'],
  ['❤', 'Hälsa', 'När en utomjording lyfter armarna kommer slaget: kliv åt sidan. Hälsan kommer tillbaka när det är lugnt, och något att äta på macken eller i affären hjälper. Tar hälsan slut svimmar du och vaknar där du började.'],
  ['🎯', 'Uppdrag och pengar', 'Under pejlen står ett uppdrag, till exempel "Slå 3 utomjordingar". När det är klart får du pengar direkt och ett nytt kommer. Pengar får du också för varje utomjording, för taxi och bud (Jobb, när du sitter i en bil), för gatulopp på tid och på Skroten.'],
  ['🚨', 'Det händer saker', 'Då och då siktas en efterlyst utomjording: större, starkare, lila, och värd minst 2 000 kr. Ibland ropar en människa på hjälp: en utomjording har trängt in den i ett hörn, och du har en minut på dig. En rad uppe till höger säger vad som pågår och hur långt bort, och en blinkande prick på kartan visar var.'],
  ['📦', 'Paket', 'Till fots: stanna i en ring vid en butik eller en annan plats och välj "Bär ett paket". Gå det till platsen på kartan. I tid ger mest. Genvägar genom parker lönar sig. Sätter du dig i en bil lämnas paketet tillbaka.'],
  ['💵', 'Gömda pengar', 'Till fots hittar du sedelbuntar i parker, på torg och längs gångvägar. De syns först när du är nära: en grön bunt med ett ljus över. Gå på den så är den din.'],
  ['🛒', 'Butiken', 'Tryck på pengarna uppe till höger, var du än är. Där köper du bilar (den nya ställs bredvid dig) och delar till din egen bil: motor, däck, bromsar och en kofångare som kör ner utomjordingar hårdare. Delar och bilar kräver en viss nivå.'],
  ['🚗', 'Bilar', 'Gå fram till en bil och tryck på den blå knappen. Din egen kliver du in i direkt, en annan tar en stund att öppna. Går larmet lockar det dit dem. I fart kör bilen ner en utomjording: bäst mot de stora.'],
  ['♻️', 'Skroten', 'Skroten köper bilar som inte är dina. De tre bilarna på listan betalar bäst. Med nya skyltar kan du behålla en bil.'],
];

const POINTS = [
  ['💼', 'Jobb', 'I en bil: tryck på Jobb för uppdrag nära dig: taxi, varor, mat, medicin och gatulopp. Följ den blå linjen.'],
  ['⭕', 'Ringarna', 'Stanna i en ring för att hämta, lämna eller gå in: macken, biltvätten, verkstan, bilhallen, mäklaren, stationen.'],
  ['⭐', 'Stjärnor och pengar', 'Snabbt och utan krockar ger tre stjärnor och mest pengar. Pengarna räcker till fälgar, lack, motor, nya bilar och hus.'],
  ['🏠', 'Hus', 'Köp ett hem: där startar du, du får fler platser för bilar och lite hyra varje dag.'],
  ['🚆', 'Tåget', 'På stationen tar du tåget till en annan stad. Bilen följer med.'],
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
