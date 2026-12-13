/* ===== Rebirth · baza destinacij =====
   Izhodišče: Ljubljana. Stroški so OKVIRNE ocene na osebo za vikend,
   ob predpostavki, da gre 2–4 ljudi skupaj (deljen avto / sobe).
   cost: [prevoz, prenočišče, hrana, aktivnosti]
   months: najboljši meseci (1–12), null = vse leto */

const D = (id, name, country, flag, query, types, hours, transport, nights, cost, months, emoji, ideas) =>
  ({ id, name, country, flag, query, types, hours, transport, nights, cost, months, emoji, ideas });

const SUMMER = [5, 6, 7, 8, 9];
const WARM = [4, 5, 6, 7, 8, 9, 10];
const NOT_WINTER = [3, 4, 5, 6, 7, 8, 9, 10, 11];

const DESTINATIONS = [
  // ---------- Slovenija ----------
  D('bohinj', 'Bohinj', 'Slovenija', '🇸🇮', 'Bohinj', ['narava', 'gore'], 1.2, 'Avto ali bus', 1, [10, 40, 30, 20], null, '🏞️',
    ['Pohod do slapa Savica', 'Z gondolo na Vogel in razgled nad jezerom', 'Poleti kopanje v jezeru, pozimi sankanje']),
  D('piran', 'Piran', 'Slovenija', '🇸🇮', 'Piran', ['morje', 'mesto'], 1.5, 'Avto ali bus', 1, [15, 50, 35, 15], null, '⛵',
    ['Sončni zahod z obzidja', 'Peš do klifa v Strunjanu', 'Večerja ob ribah na Tartinijevem trgu']),
  D('soca', 'Soška dolina (Bovec)', 'Slovenija', '🇸🇮', 'Bovec', ['narava', 'gore'], 2, 'Avto', 2, [15, 50, 35, 60], SUMMER, '🛶',
    ['Rafting ali kanuing po Soči', 'Velika korita Soče', 'Kopanje v ledeno mrzli reki']),
  D('velika-planina', 'Velika planina', 'Slovenija', '🇸🇮', 'Velika planina', ['gore', 'narava'], 1, 'Avto + gondola', 1, [10, 35, 25, 20], [1, 2, 6, 7, 8, 9, 10], '🛖',
    ['Noč v pastirski koči', 'Sončni vzhod nad meglo', 'Žganci in kislo mleko pri pastirjih']),
  D('kras', 'Kras in Škocjanske jame', 'Slovenija', '🇸🇮', 'Divača', ['narava'], 1, 'Avto', 1, [10, 40, 35, 30], null, '🍷',
    ['Ogled Škocjanskih jam', 'Teran in pršut pri osmici', 'Sprehod po kamniti vasi Štanjel']),
  D('logarska', 'Logarska dolina', 'Slovenija', '🇸🇮', 'Logarska dolina', ['narava', 'gore'], 1.5, 'Avto', 1, [12, 40, 30, 10], WARM, '🌲',
    ['Slap Rinka', 'Solčavska panoramska cesta', 'Robanov kot in kmečka kosila']),
  D('maribor', 'Maribor in Pohorje', 'Slovenija', '🇸🇮', 'Maribor', ['mesto', 'zabava', 'gore'], 1.5, 'Avto ali vlak', 1, [12, 40, 30, 30], null, '🍇',
    ['Najstarejša trta na svetu na Lentu', 'Bike park ali smučanje na Pohorju', 'Večer v lokalih ob Dravi']),
  D('brda', 'Goriška brda', 'Slovenija', '🇸🇮', 'Dobrovo', ['narava'], 1.5, 'Avto', 1, [12, 45, 40, 25], [4, 5, 6, 9, 10], '🍒',
    ['Degustacija pri vinarjih', 'Razgledni stolp Gonjače', 'Češnje v juniju, trgatev v jeseni']),
  D('kranjska-gora', 'Kranjska Gora in Planica', 'Slovenija', '🇸🇮', 'Kranjska Gora', ['gore'], 1, 'Avto ali bus', 1, [10, 45, 30, 50], [12, 1, 2, 3, 7, 8], '⛷️',
    ['Smučanje ali tek na smučeh', 'Planica in velikanke od blizu', 'Poleti čez Vršič do Trente']),

  // ---------- Italija ----------
  D('trst', 'Trst', 'Italija', '🇮🇹', 'Trieste', ['mesto', 'morje'], 1.3, 'Avto ali bus', 1, [20, 45, 35, 15], null, '☕',
    ['Grad Miramare ob morju', 'Kava v starih tržaških kavarnah', 'Poleti kopanje na Barcoli z domačini']),
  D('benetke', 'Benetke', 'Italija', '🇮🇹', 'Venice', ['mesto'], 2.5, 'Avto + vlak ali bus', 1, [35, 65, 45, 25], [2, 3, 4, 5, 9, 10, 11], '🛶',
    ['Izgubi se v Cannaregiu brez zemljevida', 'Cicchetti v bacarih', 'Z vaporettom na barviti Burano']),
  D('verona', 'Verona', 'Italija', '🇮🇹', 'Verona', ['mesto'], 3.5, 'Avto ali bus', 1, [40, 55, 40, 30], [4, 5, 6, 7, 8, 9], '🎭',
    ['Opera v rimski areni (poleti)', 'Razgled s hriba San Pietro', 'Skok do Gardskega jezera']),
  D('garda', 'Gardsko jezero', 'Italija', '🇮🇹', 'Malcesine', ['narava', 'morje'], 4, 'Avto', 2, [45, 70, 45, 30], SUMMER, '🏖️',
    ['Gondola na Monte Baldo', 'Sirmione in grad na vodi', 'Kolesarjenje ob obali pri Rivi']),
  D('dolomiti', 'Dolomiti (Tre Cime)', 'Italija', '🇮🇹', 'Auronzo di Cadore', ['gore', 'narava'], 3.5, 'Avto', 2, [40, 60, 40, 40], [6, 7, 8, 9], '🏔️',
    ['Krog okoli Treh Cin', 'Jezero Braies zgodaj zjutraj', 'Prva ferata z vodnikom']),
  D('bologna', 'Bologna', 'Italija', '🇮🇹', 'Bologna', ['mesto', 'zabava'], 4.5, 'Avto ali bus', 2, [45, 60, 45, 15], NOT_WINTER, '🍝',
    ['Tortellini in mortadela na tržnici', 'Na vrh stolpa Asinelli', 'Pod arkadami do San Luce']),

  // ---------- Avstrija ----------
  D('gradec', 'Gradec', 'Avstrija', '🇦🇹', 'Graz', ['mesto'], 2, 'Avto ali vlak', 1, [25, 55, 40, 20], null, '🏛️',
    ['Schlossberg in urni stolp', 'Otok na Muri', 'Božični sejem v decembru']),
  D('dunaj', 'Dunaj', 'Avstrija', '🇦🇹', 'Vienna', ['mesto', 'zabava'], 4.5, 'Vlak ali bus', 2, [40, 70, 50, 30], null, '🎡',
    ['Veliko kolo v Pratru', 'Stojišče v operi za par evrov', 'Naschmarkt za zajtrk']),
  D('salzburg', 'Salzburg', 'Avstrija', '🇦🇹', 'Salzburg', ['mesto', 'gore'], 3, 'Avto ali vlak', 1, [35, 60, 45, 25], null, '🎻',
    ['Trdnjava Hohensalzburg', 'Gondola na Untersberg', 'Pivovarna Augustiner']),
  D('hallstatt', 'Hallstatt', 'Avstrija', '🇦🇹', 'Hallstatt', ['narava'], 4, 'Avto', 1, [40, 65, 35, 30], null, '🏘️',
    ['Razgledna ploščad nad jezerom', 'Ogled solnega rudnika', 'Jezero Gosausee']),
  D('innsbruck', 'Innsbruck', 'Avstrija', '🇦🇹', 'Innsbruck', ['mesto', 'gore'], 4, 'Avto ali vlak', 2, [40, 65, 40, 40], null, '🚠',
    ['Z vzpenjačo iz mesta na Nordkette', 'Skakalnica Bergisel', 'Zlata streha v starem mestu']),

  // ---------- Hrvaška ----------
  D('zagreb', 'Zagreb', 'Hrvaška', '🇭🇷', 'Zagreb', ['mesto', 'zabava'], 2, 'Avto, bus ali vlak', 1, [25, 40, 35, 20], null, '🎄',
    ['Muzej prekinjenih zvez', 'Večer na Tkalčićevi', 'Advent v decembru']),
  D('plitvice', 'Plitvička jezera', 'Hrvaška', '🇭🇷', 'Plitvice Lakes', ['narava'], 3, 'Avto', 1, [30, 40, 30, 40], WARM, '💧',
    ['Jezera takoj ob odprtju, pred množicami', 'Vasica Rastoke v Slunju', 'Jesenske barve oktobra']),
  D('rovinj', 'Rovinj', 'Hrvaška', '🇭🇷', 'Rovinj', ['morje', 'mesto'], 2.5, 'Avto', 2, [30, 60, 40, 15], WARM, '🌅',
    ['Sončni zahod pri cerkvi sv. Evfemije', 'Kajak med otočki', 'Park Zlatni rt']),
  D('pula', 'Pulj in Kamenjak', 'Hrvaška', '🇭🇷', 'Pula', ['morje', 'mesto'], 3, 'Avto', 2, [30, 50, 40, 20], SUMMER, '🏟️',
    ['Rimska arena', 'Skoki s skal na rtu Kamenjak', 'Izlet na Brione']),
  D('krk', 'Otok Krk', 'Hrvaška', '🇭🇷', 'Baška', ['morje'], 2, 'Avto', 2, [25, 50, 35, 20], SUMMER, '🏝️',
    ['Plaže v Stari Baški', 'Vrbnik in žlahtina', 'Pohod nad Baško do razgleda']),
  D('opatija', 'Opatija in Učka', 'Hrvaška', '🇭🇷', 'Opatija', ['morje', 'narava'], 1.5, 'Avto', 1, [20, 45, 35, 15], null, '🌊',
    ['Lungomare ob morju', 'Na vrh Učke (Vojak)', 'Večer v Rijeki']),
  D('motovun', 'Motovun in Istra', 'Hrvaška', '🇭🇷', 'Motovun', ['narava'], 2, 'Avto', 1, [25, 45, 45, 20], [4, 5, 6, 9, 10, 11], '🍄',
    ['Tartufi v konobi', 'Kolo po stari trasi Parenzane', 'Umetniški Grožnjan']),
  D('zadar', 'Zadar', 'Hrvaška', '🇭🇷', 'Zadar', ['morje', 'mesto'], 3.5, 'Avto ali bus', 2, [35, 45, 35, 20], WARM, '🎶',
    ['Morske orgle ob sončnem zahodu', 'Laguna in blato v Ninu', 'Kopanje na otoku Ugljan']),
  D('paklenica', 'Paklenica', 'Hrvaška', '🇭🇷', 'Starigrad Paklenica', ['gore', 'narava'], 3.5, 'Avto', 2, [35, 35, 30, 15], [4, 5, 6, 9, 10], '🧗',
    ['Kanjon Velika Paklenica', 'Prvo plezanje z inštruktorjem', 'Kopanje v morju po pohodu']),
  D('krka', 'Krka in Šibenik', 'Hrvaška', '🇭🇷', 'Sibenik', ['narava', 'morje'], 4.5, 'Avto', 2, [40, 45, 35, 35], WARM, '🌿',
    ['Slapovi Skradinski buk', 'Staro mesto Šibenik', 'Trdnjava Barone ob sončnem zahodu']),
  D('split', 'Split', 'Hrvaška', '🇭🇷', 'Split', ['morje', 'zabava', 'mesto'], 5, 'Avto ali bus', 2, [45, 50, 40, 25], WARM, '🌴',
    ['Dioklecijanova palača zvečer', 'Pohod na Marjan', 'S trajektom na Brač']),

  // ---------- Dlje ----------
  D('budimpesta', 'Budimpešta', 'Madžarska', '🇭🇺', 'Budapest', ['mesto', 'zabava'], 4.5, 'Avto ali bus', 2, [40, 50, 40, 35], null, '♨️',
    ['Terme Széchenyi', 'Večer v ruševinskih barih', 'Ribiška utrdba ob sončnem zahodu']),
  D('bratislava', 'Bratislava', 'Slovaška', '🇸🇰', 'Bratislava', ['mesto'], 5, 'Avto ali bus', 2, [45, 45, 35, 20], NOT_WINTER, '🏰',
    ['Razgled z mostu UFO', 'Grad Devín ob Donavi', 'Staro mesto peš']),
  D('munchen', 'München', 'Nemčija', '🇩🇪', 'Munich', ['mesto', 'zabava'], 4.5, 'Avto ali bus', 2, [45, 75, 50, 25], null, '🍺',
    ['Surferji na reki v Angleškem vrtu', 'Tradicionalne pivnice', 'Oktoberfest (sept.) za pogumne']),
  D('sarajevo', 'Sarajevo', 'BiH', '🇧🇦', 'Sarajevo', ['mesto'], 6.5, 'Avto ali bus', 2, [50, 35, 25, 15], null, '🕌',
    ['Ćevapi na Baščaršiji', 'Stara bob steza na Trebeviću', 'Tunel spasa']),
  D('mostar', 'Mostar in Kravice', 'BiH', '🇧🇦', 'Mostar', ['mesto', 'narava'], 7, 'Avto', 2, [55, 30, 25, 20], WARM, '🌉',
    ['Skakalci s Starega mosta', 'Kopanje pod slapovi Kravice', 'Tekija v Blagaju']),
  D('beograd', 'Beograd', 'Srbija', '🇷🇸', 'Belgrade', ['mesto', 'zabava'], 6, 'Avto ali bus', 2, [50, 35, 30, 30], null, '🎉',
    ['Noč na splavih ob Savi', 'Kalemegdan ob sotočju', 'Večerja v Skadarliji']),
];

/* Članek na angleški Wikipediji, iz katerega vzamemo glavno fotografijo */
const WIKI = {
  bohinj: 'Lake Bohinj', piran: 'Piran', soca: 'Soča', 'velika-planina': 'Velika Planina', kras: 'Škocjan Caves',
  logarska: 'Logarska Dolina', maribor: 'Maribor', brda: 'Goriška Brda', 'kranjska-gora': 'Kranjska Gora',
  trst: 'Trieste', benetke: 'Venice', verona: 'Verona', garda: 'Lake Garda', dolomiti: 'Tre Cime di Lavaredo', bologna: 'Bologna',
  gradec: 'Graz', dunaj: 'Schönbrunn Palace', salzburg: 'Salzburg', hallstatt: 'Hallstatt', innsbruck: 'Nordkette',
  zagreb: 'Zagreb', plitvice: 'Plitvice Lakes National Park', rovinj: 'Rovinj', pula: 'Pula Arena', krk: 'Baška, Croatia',
  opatija: 'Učka', motovun: 'Motovun', zadar: 'Sea organ', paklenica: 'Paklenica', krka: 'Krka National Park', split: 'Split, Croatia',
  budimpesta: 'Hungarian Parliament Building', bratislava: 'Bratislava Castle', munchen: 'Marienplatz',
  sarajevo: 'Baščaršija', mostar: 'Stari Most', beograd: 'Belgrade Fortress',
};

/* Koordinate destinacij [lat, lng] */
const COORDS = {
  bohinj: [46.28, 13.88], piran: [45.528, 13.568], soca: [46.338, 13.552], 'velika-planina': [46.296, 14.643],
  kras: [45.684, 13.97], logarska: [46.395, 14.63], maribor: [46.557, 15.646], brda: [45.997, 13.53], 'kranjska-gora': [46.485, 13.786],
  trst: [45.65, 13.777], benetke: [45.44, 12.316], verona: [45.438, 10.992], garda: [45.765, 10.808], dolomiti: [46.556, 12.43],
  bologna: [44.494, 11.343], gradec: [47.07, 15.439], dunaj: [48.208, 16.373], salzburg: [47.8, 13.045], hallstatt: [47.562, 13.649],
  innsbruck: [47.269, 11.404], zagreb: [45.815, 15.982], plitvice: [44.865, 15.582], rovinj: [45.081, 13.639], pula: [44.866, 13.85],
  krk: [44.97, 14.75], opatija: [45.338, 14.305], motovun: [45.336, 13.828], zadar: [44.119, 15.231], paklenica: [44.31, 15.46],
  krka: [43.735, 15.889], split: [43.508, 16.44], budimpesta: [47.497, 19.04], bratislava: [48.148, 17.107], munchen: [48.137, 11.575],
  sarajevo: [43.856, 18.413], mostar: [43.343, 17.807], beograd: [44.787, 20.457],
};

DESTINATIONS.forEach(d => { d.wiki = WIKI[d.id] || d.query; [d.lat, d.lng] = COORDS[d.id]; });

/* Izhodišča (čas vožnje v bazi je izračunan iz Ljubljane) */
const ORIGINS = [
  { id: 'ljubljana', name: 'Ljubljana', lat: 46.056, lng: 14.506 },
  { id: 'maribor', name: 'Maribor', lat: 46.557, lng: 15.646 },
  { id: 'celje', name: 'Celje', lat: 46.231, lng: 15.26 },
  { id: 'kranj', name: 'Kranj', lat: 46.239, lng: 14.355 },
  { id: 'koper', name: 'Koper', lat: 45.548, lng: 13.73 },
  { id: 'nova-gorica', name: 'Nova Gorica', lat: 45.956, lng: 13.648 },
  { id: 'novo-mesto', name: 'Novo mesto', lat: 45.804, lng: 15.169 },
  { id: 'velenje', name: 'Velenje', lat: 46.36, lng: 15.11 },
  { id: 'ptuj', name: 'Ptuj', lat: 46.42, lng: 15.87 },
  { id: 'murska-sobota', name: 'Murska Sobota', lat: 46.662, lng: 16.166 },
];

const MAX_HOURS = [
  { v: 0, name: 'Brez omejitve' },
  { v: 1.5, name: 'Do 1,5 h' },
  { v: 2.5, name: 'Do 2,5 h' },
  { v: 4, name: 'Do 4 h' },
  { v: 6, name: 'Do 6 h' },
];

const COUNTRIES = ['Slovenija', 'Italija', 'Avstrija', 'Hrvaška', 'Madžarska', 'Slovaška', 'Nemčija', 'BiH', 'Srbija'];

const TYPES = [
  { id: 'all', name: 'Vse' },
  { id: 'mesto', name: 'Mesto' },
  { id: 'narava', name: 'Narava' },
  { id: 'morje', name: 'Voda' },
  { id: 'gore', name: 'Gore' },
  { id: 'zabava', name: 'Zabava' },
];

const TYPE_GRADIENTS = {
  mesto: ['#5856D6', '#AF52DE'],
  morje: ['#007AFF', '#30B0C7'],
  narava: ['#34C759', '#30B0C7'],
  gore: ['#5AC8FA', '#5856D6'],
  zabava: ['#FF2D55', '#FF9500'],
};
