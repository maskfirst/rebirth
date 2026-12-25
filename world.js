/* ===== Rebirth · znane destinacije po Evropi in svetu =====
   Vrstica: id | ime | država | koda države | iskanje | članek (slika) | lat,lng | vrste | pot | noči | stroški | meseci | emoji | ideje
   pot: L = letalo, številka = ure vožnje iz Ljubljane
   stroški: prevoz,prenočišče,hrana,aktivnosti (OKVIRNE ocene na osebo, 2–4 ljudje skupaj)
   meseci: 4-10, 11-3 (čez novo leto) ali prazno = vse leto. Vrstni red = najbolj znane najprej. */
const EUROPE_ROWS = `
pariz|Pariz|Francija|FR|Paris|Eiffel Tower|48.857,2.352|mesto|L|3|130,190,120,60|4-10|🗼|Eifflov stolp ob mraku, ko zasveti;Louvre in sprehod ob Seni;Rogljički na Montmartru
rim|Rim|Italija|IT|Rome|Colosseum|41.89,12.492|mesto|L|2|100,120,75,45|3-11|🏛️|Kolosej in Forum Romanum;Kovanec v Fontano di Trevi;Testenine cacio e pepe v Trastevereju
barcelona|Barcelona|Španija|ES|Barcelona|Sagrada Família|41.385,2.173|mesto,morje,zabava|L|3|110,170,100,60|4-10|🦎|Sagrada Família od znotraj;Park Güell nad mestom;Tapas in večer ob morju v Barceloneti
london|London|Združeno kraljestvo|GB|London|Tower Bridge|51.507,-0.128|mesto,zabava|L|3|120,210,120,60|4-10|💂|Tower Bridge in sprehod ob Temzi;Brezplačni British Museum;Muzikal na West Endu
amsterdam|Amsterdam|Nizozemska|NL|Amsterdam|Amsterdam|52.373,4.893|mesto,zabava|L|2|130,150,80,50|4-9|🚲|S kolesom ob kanalih;Van Goghov muzej;Aprila polja tulipanov pri Lisseju
praga|Praga|Češka|CZ|Prague|Charles Bridge|50.087,14.421|mesto,zabava|7|2|60,80,55,30||🏰|Karlov most ob sončnem vzhodu;Praški grad;Češko pivo v stari pivnici
lizbona|Lizbona|Portugalska|PT|Lisbon|Belém Tower|38.722,-9.139|mesto,morje|L|3|170,140,80,45|3-11|🚋|Vožnja s tramvajem 28;Pastel de nata v Belému;Izlet v pravljično Sintro
atene|Atene|Grčija|GR|Athens|Parthenon|37.984,23.728|mesto|L|3|130,120,75,45|3-11|🏛️|Akropola zgodaj zjutraj;Souvlaki v četrti Plaka;Sončni zahod z griča Likavitos
istanbul|Istanbul|Turčija|TR|Istanbul|Hagia Sophia|41.008,28.978|mesto|L|3|160,110,65,50|4-11|🕌|Hagija Sofija in Modra mošeja;Barantanje na Velikem bazarju;Z ladjo po Bosporju med celinama
santorini|Santorini|Grčija|GR|Santorini|Oia, Greece|36.393,25.461|morje|L|4|200,300,130,70|5-10|🌅|Sončni zahod v Oii;Pohod po robu kaldere od Fire do Oie;Rdeča plaža in vulkanski otoček
firence|Firence|Italija|IT|Florence|Florence Cathedral|43.77,11.256|mesto|5|2|50,120,70,45|3-11|🎨|Vzpon na Brunelleschijevo kupolo;Michelangelov David;Pogled na mesto s Piazzale Michelangelo
dubrovnik|Dubrovnik|Hrvaška|HR|Dubrovnik|Walls of Dubrovnik|42.65,18.094|mesto,morje|7.5|2|70,130,70,50|4-10|⚔️|Sprehod po obzidju;Kajak okoli otoka Lokrum;Lokacije iz serije Igra prestolov
milano|Milano|Italija|IT|Milan|Milan Cathedral|45.464,9.19|mesto,zabava|5|2|50,120,70,35||🛍️|Na streho milanske stolnice;Aperitiv ob kanalih Navigli;Leonardova Zadnja večerja (rezerviraj prej)
neapelj|Neapelj in Pompeji|Italija|IT|Naples Italy|Pompeii|40.852,14.268|mesto|L|3|110,110,65,50|3-11|🍕|Pica tam, kjer so jo izumili;Ulice zasutih Pompejev;Vzpon na rob Vezuva
cinque-terre|Cinque Terre|Italija|IT|Cinque Terre|Vernazza|44.127,9.71|morje,narava|6|2|60,120,65,35|4-10|🏘️|Pohod med vasicami nad morjem;Skok v morje v Manaroli;Pesto na izviru v Liguriji
berlin|Berlin|Nemčija|DE|Berlin|Brandenburg Gate|52.52,13.405|mesto,zabava|L|3|120,130,80,40|4-10|🎧|Ostanki zidu v East Side Gallery;Klubska noč do jutra;Kupola Reichstaga (prijava je brezplačna)
madrid|Madrid|Španija|ES|Madrid|Royal Palace of Madrid|40.417,-3.704|mesto,zabava|L|3|140,140,85,45|3-11|💃|Muzej Prado;Čolnarjenje v parku Retiro;Churros s čokolado ob dveh zjutraj
sevilla|Sevilla|Španija|ES|Seville|Plaza de España, Seville|37.389,-5.984|mesto|L|3|160,130,75,45|3-5,9-11|💃|Plaza de España;Pravi flamenko v Triani;Palača Alcázar in njeni vrtovi
granada|Granada|Španija|ES|Granada Spain|Alhambra|37.177,-3.599|mesto|L|3|170,110,65,45|3-6,9-11|🕌|Alhambra (vstopnice rezerviraj tedne prej);Brezplačne tapas ob pijači;Razgled z Mirador de San Nicolás
porto|Porto|Portugalska|PT|Porto|Dom Luís I Bridge|41.158,-8.629|mesto|L|3|160,120,70,40|4-10|🍷|Čez zgornji most Dom Luís I;Degustacija portovca v Gaii;Z vlakom v dolino Douro
kopenhagen|København|Danska|DK|Copenhagen|Nyhavn|55.676,12.568|mesto|L|3|140,220,130,60|5-9|🧜|Barvite hiše v Nyhavnu;Zabavišče Tivoli;Kopanje v čistem mestnem pristanišču
stockholm|Stockholm|Švedska|SE|Stockholm|Gamla stan|59.329,18.069|mesto,morje|L|3|140,200,120,55|5-9|⛴️|Staro mesto Gamla stan;Potopljena ladja v muzeju Vasa;S trajektom med otoki arhipelaga
islandija|Islandija|Islandija|IS|Reykjavik|Skógafoss|64.147,-21.943|narava|L|5|280,420,220,250|6-9|🌋|Slapovi in gejzirji Zlatega kroga;Kopanje v vroči reki;Črna plaža Reynisfjara
edinburg|Edinburg|Združeno kraljestvo|GB|Edinburgh|Edinburgh Castle|55.953,-3.188|mesto,narava|L|3|160,190,100,50|5-9|🏴|Vzpon na Arthur's Seat;Grad nad mestom;Avgusta največji festival umetnosti Fringe
dublin|Dublin|Irska|IE|Dublin|Ha'penny Bridge|53.35,-6.26|mesto,zabava|L|3|140,210,110,55|4-10|🍀|Glasba v živo v pubu;Knjižnica Trinity College;Izlet do klifov Moher
bruselj|Bruselj|Belgija|BE|Brussels|Grand-Place|50.85,4.352|mesto|L|2|110,120,75,35|4-10|🧇|Trg Grand-Place ponoči;Vaflji in krompirček na ulici;Muzej stripa
brugge|Brugge|Belgija|BE|Bruges|Belfry of Bruges|51.209,3.225|mesto|L|2|130,130,75,35|4-10|🍫|S čolnom po kanalih;366 stopnic na zvonik;Belgijska čokolada pri mojstrih
krakov|Krakov|Poljska|PL|Krakow|Wawel Castle|50.065,19.945|mesto,zabava|8|3|80,90,55,50|4-10|🐉|Grad Wawel in zmajeva jama;Rudnik soli Wieliczka;Spominski obisk Auschwitza
kotor|Boka Kotorska|Črna gora|ME|Kotor|Bay of Kotor|42.425,18.771|morje,gore|9.5|3|80,100,65,35|5-10|⛰️|1350 stopnic do trdnjave nad Kotorjem;Otoček Gospa od Škrpjela;Serpentine do Lovčena
mikonos|Mikonos|Grčija|GR|Mykonos|Mykonos windmills|37.447,25.329|morje,zabava|L|4|200,320,150,90|5-9|🪩|Mlini na vetru ob zahodu;Zabava na plaži Paradise;Ruševine na otoku Delos
kreta|Kreta|Grčija|GR|Crete|Balos|35.51,24.02|morje,narava|L|5|180,220,130,80|5-10|🏝️|Laguna Balos;Pohod skozi sotesko Samaria;Palača Knosos
majorka|Majorka|Španija|ES|Mallorca|Cap de Formentor|39.57,2.65|morje,gore|L|4|150,220,120,60|5-10|🚴|Cesta do rta Formentor;Zalivi s turkizno vodo;Z vlakom iz leta 1912 v Sóller
ibiza|Ibiza|Španija|ES|Ibiza|Es Vedrà|38.907,1.421|morje,zabava|L|4|170,280,150,150|5-10|🎶|Noč v legendarnem klubu;Zahod pri skali Es Vedrà;S trajektom na Formentero
tenerife|Tenerife|Španija|ES|Tenerife|Teide|28.292,-16.629|narava,morje,gore|L|6|250,260,150,90||🌋|Vulkan Teide, najvišji vrh Španije;Opazovanje kitov;Vasica Masca med prepadi
madeira|Madeira|Portugalska|PT|Madeira|Pico do Arieiro|32.735,-16.928|narava,gore|L|5|260,220,130,70||🌺|Sončni vzhod nad oblaki na Pico do Arieiro;Pohod ob levadah;S pletenimi sanmi po ulicah Funchala
nica|Nica in Monako|Francija|FR|Nice France|Promenade des Anglais|43.71,7.262|morje,mesto|8|3|90,180,100,40|4-10|🌴|Promenade des Anglais;Vasica Èze nad morjem;Kazino in jahte v Monaku
zermatt|Zermatt|Švica|CH|Zermatt|Matterhorn|46.02,7.749|gore,narava|9|3|130,300,140,130||🏔️|Odsev Matterhorna v jezeru Riffelsee;Z zobato železnico na Gornergrat;Smučanje skoraj vse leto
interlaken|Interlaken in Lauterbrunnen|Švica|CH|Interlaken|Lauterbrunnen|46.686,7.863|gore,narava|8.5|3|120,260,130,140|5-10|🪂|Tandemski polet z jadralnim padalom;Dolina 72 slapov;Pohod nad jezero Bachalpsee
neuschwanstein|Neuschwanstein|Nemčija|DE|Füssen|Neuschwanstein Castle|47.558,10.75|gore,mesto|5|2|50,90,55,35||🏰|Grad, ki je navdihnil Disneyja;Razgled z mostu Marienbrücke;Jezero Alpsee
lofoti|Lofoti|Norveška|NO|Lofoten|Reine, Norway|67.932,13.089|narava,gore,morje|L|5|380,400,200,120|2-9|🎣|Vzpon na Reinebringen;Spanje v ribiški hišici;Polnočno sonce ali severni sij
tromso|Tromsø|Norveška|NO|Tromso|Tromsø|69.649,18.955|narava,zabava|L|4|330,360,180,250|9-3|🌌|Lov na severni sij;S pasjo vprego po snegu;Opazovanje kitov (nov.–jan.)
helsinki|Helsinki|Finska|FI|Helsinki|Helsinki Cathedral|60.17,24.938|mesto,morje|L|3|180,190,110,50|5-9|🧖|Savna in skok v Baltik;Otoška trdnjava Suomenlinna;Cerkev, vklesana v skalo
talin|Talin|Estonija|EE|Tallinn|Tallinn Old Town|59.437,24.754|mesto|L|3|160,110,70,35|5-9,12|🏰|Srednjeveško staro mesto;Razgled s Kohtuotse;Ustvarjalna četrt Telliskivi
malta|Malta|Malta|MT|Malta|Valletta|35.899,14.514|morje,mesto|L|4|140,180,100,60|4-11|🛶|Modra laguna na Cominu;Trdnjavsko mesto Valletta;Potapljanje ob otoku Gozo
sicilija|Sicilija|Italija|IT|Sicily|Taormina|37.852,15.288|morje,narava,mesto|L|5|130,210,120,80|4-10|🌋|Vzpon na Etno;Antično gledališče v Taormini;Arancini in cannoli v Palermu
`;

const WORLD_ROWS = `
new-york|New York|ZDA|US|New York|Statue of Liberty|40.713,-74.006|mesto,zabava|L|6|550,800,350,200|4-6,9-12|🗽|Peš čez Brooklynski most;Razgled z nebotičnika ob mraku;Kolesarjenje po Central Parku
tokio|Tokio|Japonska|JP|Tokyo|Shibuya Crossing|35.676,139.65|mesto,zabava|L|8|850,700,320,200|3-5,10-11|🍣|Najbolj prometno križišče Shibuya;Suši za zajtrk na tržnici;Izlet do gore Fudži
dubaj|Dubaj|ZAE|AE|Dubai|Burj Khalifa|25.205,55.271|mesto,zabava|L|5|350,400,220,200|11-3|🏙️|Vrh Burdž Kalife;Safari po puščavskih sipinah;S čolničkom čez Dubai Creek
bangkok|Bangkok|Tajska|TH|Bangkok|Wat Arun|13.756,100.502|mesto,zabava|L|8|700,250,150,130|11-2|🛺|Tempelj Wat Arun ob zahodu;Ulična hrana v Kitajski četrti;S tuk-tukom na nočno tržnico
bali|Bali|Indonezija|ID|Bali|Tanah Lot|-8.41,115.189|morje,narava|L|10|850,350,220,200|4-10|🌴|Sončni vzhod na vulkanu Batur;Riževe terase Tegallalang;Prve ure surfanja v Canggu
singapur|Singapur|Singapur|SG|Singapore|Marina Bay Sands|1.352,103.82|mesto|L|4|750,450,160,140||🌆|Svetlobna drevesa v Gardens by the Bay;Poceni vrhunska hrana v hawker centrih;Največji slap v stavbi na letališču
kairo|Kairo in piramide|Egipt|EG|Cairo|Giza pyramid complex|29.979,31.134|mesto|L|4|330,160,80,120|10-4|🐫|Pred Keopsovo piramido in Sfingo;Veliki egipčanski muzej;Bazar Khan el-Khalili
petra|Petra in Wadi Rum|Jordanija|JO|Petra Jordan|Petra|30.329,35.444|narava,mesto|L|5|280,220,120,200|3-5,9-11|🏜️|Skozi sotesko do Zakladnice;Noč pod zvezdami v Wadi Rumu;Lebdenje v Mrtvem morju
machu-picchu|Machu Picchu|Peru|PE|Machu Picchu|Machu Picchu|-13.163,-72.545|gore,narava|L|10|1100,400,250,450|4-10|🦙|Sončni vzhod nad Machu Picchujem;Sveta dolina Inkov;Mavrična gora Vinicunca
rio|Rio de Janeiro|Brazilija|BR|Rio de Janeiro|Christ the Redeemer (statue)|-22.907,-43.173|mesto,morje,zabava|L|8|900,400,250,180||🎉|Kristus na Corcovadu;Zahod s Sladkorne glave;Samba v četrti Lapa
sydney|Sydney|Avstralija|AU|Sydney|Sydney Opera House|-33.869,151.209|mesto,morje|L|10|1300,850,450,250|10-4|🎭|Operna hiša in Harbour Bridge;Obalna pot Bondi–Coogee;Izlet v Modre gore
kapstadt|Cape Town|Južna Afrika|ZA|Cape Town|Table Mountain|-33.925,18.424|narava,morje,mesto|L|8|800,400,250,200|10-4|🐧|Na Mizasto goro;Pingvini na plaži Boulders;Rt dobrega upanja
maldivi|Maldivi|Maldivi|MV|Maldives|Meeru Island|3.203,73.22|morje|L|7|850,700,250,200|11-4|🐠|Snorkljanje z mantami;Lokalni otok namesto dragega resorta;Spanje nad laguno
marakes|Marakeš|Maroko|MA|Marrakesh|Jemaa el-Fnaa|31.63,-7.981|mesto,zabava|L|4|200,140,80,110|3-5,9-11|🧞|Trg Jemaa el-Fnaa ponoči;Spanje v tradicionalnem riadu;Izlet v Atlas ali puščavo Agafay
san-francisco|San Francisco|ZDA|US|San Francisco|Golden Gate Bridge|37.775,-122.419|mesto|L|6|700,800,320,170|4-11|🌉|S kolesom čez Golden Gate;Nekdanji zapor Alcatraz;Obešen na boku žičniškega tramvaja
los-angeles|Los Angeles|ZDA|US|Los Angeles|Hollywood Sign|34.052,-118.244|mesto,morje,zabava|L|7|700,850,350,250||🎬|Pohod do napisa Hollywood;Venice Beach in Santa Monica;Filmski studii
las-vegas|Las Vegas|ZDA|US|Las Vegas|Las Vegas Strip|36.17,-115.14|zabava,mesto|L|4|750,350,250,250|3-5,9-11|🎰|Strip ponoči;Vrhunska predstava;Izlet v Dolino ognja
grand-canyon|Veliki kanjon|ZDA|US|Grand Canyon|Grand Canyon|36.107,-112.113|narava,gore|L|6|800,550,280,200|3-6,9-11|🏜️|Sončni vzhod na južnem robu;Pohod po poti Bright Angel;Ovinek Horseshoe Bend
miami|Miami|ZDA|US|Miami|Miami Beach, Florida|25.762,-80.192|morje,mesto,zabava|L|6|600,750,330,200|11-5|🦩|Art déco na Ocean Drivu;Aligatorji v Evergladesu;Po cesti čez morje do Key Westa
kjoto|Kjoto|Japonska|JP|Kyoto|Fushimi Inari-taisha|35.012,135.768|mesto,narava|L|7|870,550,280,170|3-5,10-11|⛩️|Tisoč oranžnih vrat Fushimi Inari;Bambusov gozd Arashiyama;Srne v bližnji Nari
hongkong|Hongkong|Hongkong|HK|Hong Kong|Central, Hong Kong|22.319,114.169|mesto|L|5|700,450,200,120|10-3|🏙️|Razgled z Victoria Peaka;Dim sum za zajtrk;Pohod Dragon's Back
peking|Peking in Kitajski zid|Kitajska|CN|Beijing|Great Wall of China|40.432,116.57|mesto,gore|L|7|650,350,180,150|4-5,9-10|🐉|Pohod po Kitajskem zidu pri Mutianyuju;Prepovedano mesto;Prava pekinška raca
sanghaj|Šanghaj|Kitajska|CN|Shanghai|The Bund|31.23,121.474|mesto|L|6|650,350,180,120|3-5,10-11|🌃|Bund ponoči;Vlak na magnetni blazini, 300 km/h;Vodno mesto Zhujiajiao
seul|Seul|Južna Koreja|KR|Seoul|Gyeongbokgung|37.567,126.978|mesto,zabava|L|7|800,450,230,130|4-6,9-11|🎤|Palača Gyeongbokgung v hanboku;Korejski žar in karaoke;Izlet na mejo s Severno Korejo
agra|Tadž Mahal|Indija|IN|Agra|Taj Mahal|27.175,78.042|mesto|L|7|600,200,110,150|10-3|🕌|Tadž Mahal ob sončnem vzhodu;Rdeča trdnjava v Agri;Zlati trikotnik Delhi–Agra–Džajpur
angkor|Angkor Wat|Kambodža|KH|Siem Reap|Angkor Wat|13.412,103.867|mesto,narava|L|6|850,170,110,130|11-3|🛕|Sončni vzhod nad Angkor Watom;Tempelj Ta Prohm med koreninami;Plavajoče vasi na jezeru Tonle Sap
ha-long|Zaliv Ha Long|Vietnam|VN|Ha Long Bay|Hạ Long Bay|20.91,107.184|morje,narava|L|9|800,250,140,250|10-4|🛶|Nočitev na ladji med otočki;S kajakom skozi jame;Ulična hrana v Hanoju
phuket|Phuket in Phi Phi|Tajska|TH|Phuket|Phi Phi Islands|7.74,98.778|morje,zabava|L|9|780,320,170,200|11-4|🏝️|S čolnom do zaliva Maya Bay;Otoček Jamesa Bonda;Tečaj tajske kuhinje
kapadokija|Kapadokija|Turčija|TR|Goreme|Cappadocia|38.643,34.829|narava,gore|L|4|240,180,80,250|4-6,9-11|🎈|Polet z balonom ob vzhodu;Spanje v jamskem hotelu;Podzemno mesto Derinkuyu
zanzibar|Zanzibar|Tanzanija|TZ|Zanzibar|Nungwi|-6.165,39.202|morje|L|8|750,350,180,150|6-10,1-2|🏖️|Kamnito mesto Stone Town;Izlet med začimbe;Plaža Nungwi ob zahodu
serengeti|Safari v Serengetiju|Tanzanija|TZ|Serengeti National Park|Serengeti National Park|-2.333,34.833|narava|L|7|850,900,200,900|6-10,1-2|🦁|Velika selitev gnujev;Krater Ngorongoro;Noč v šotoru sredi savane
viktorijini-slapovi|Viktorijini slapovi|Zimbabve|ZW|Victoria Falls|Victoria Falls|-17.924,25.857|narava|L|5|1000,400,180,350|2-9|💦|Slap, ki ga slišiš kilometre daleč;Rafting po Zambeziju;Križarjenje med povodnimi konji
havana|Havana|Kuba|CU|Havana|Havana|23.114,-82.367|mesto,zabava|L|8|750,250,180,130|11-4|🚗|Vožnja v kabrioletu iz petdesetih;Salsa na ulici;Izlet v dolino tobaka Viñales
cancun|Cancún in Chichén Itzá|Mehika|MX|Cancun|Chichen Itza|21.161,-86.852|morje,mesto,zabava|L|8|750,450,250,250|11-4|🏝️|Piramida Chichén Itzá;Kopanje v cenoti;Majevske ruševine nad morjem v Tulumu
mexico-city|Ciudad de México|Mehika|MX|Mexico City|Palacio de Bellas Artes|19.433,-99.133|mesto,zabava|L|7|750,350,170,130|10-5|🌮|Piramide v Teotihuacanu;Tacosi na ulici;Modra hiša Fride Kahlo
buenos-aires|Buenos Aires|Argentina|AR|Buenos Aires|Casa Rosada|-34.604,-58.382|mesto,zabava|L|8|1050,350,230,120|9-12,3-5|🥩|Tango v San Telmu;Barvita četrt La Boca;Argentinski steak z malbecom
iguazu|Slapovi Iguazu|Argentina|AR|Puerto Iguazu|Iguazu Falls|-25.695,-54.437|narava|L|5|1200,250,150,170|3-5,8-11|🌈|Hudičevo žrelo od blizu;S čolnom pod slap;Tukani in nosati medvedki
patagonija|Patagonija|Čile|CL|Puerto Natales|Torres del Paine National Park|-50.942,-73.407|gore,narava|L|12|1450,700,380,300|11-3|🏔️|Pohod do stolpov Torres del Paine;Ledenik Perito Moreno;Kondorji nad glavo
niagara|Toronto in Niagarski slapovi|Kanada|CA|Niagara Falls|Niagara Falls|43.083,-79.074|narava,mesto|L|6|600,650,300,180|5-10|🌊|Z ladjo tik pod slap;Stolp CN Tower;Vinske kleti Niagara-on-the-Lake
banff|Banff|Kanada|CA|Banff|Moraine Lake|51.178,-115.571|gore,narava|L|8|850,950,380,200|6-9|🐻|Turkizno jezero Moraine;Cesta Icefields Parkway;Kanu na jezeru Louise
havaji|Havaji|ZDA|US|Hawaii|Nā Pali Coast State Park|21.307,-157.858|morje,narava|L|10|1200,1200,450,300||🌺|Obala Nā Pali;Surfanje na Waikikiju;Vulkan Kīlauea
yellowstone|Yellowstone|ZDA|US|Yellowstone National Park|Grand Prismatic Spring|44.428,-110.588|narava|L|8|950,900,350,150|6-9|🦬|Mavrični vrelec Grand Prismatic;Gejzir Old Faithful;Bizoni na cesti
new-orleans|New Orleans|ZDA|US|New Orleans|French Quarter|29.951,-90.072|mesto,zabava|L|5|750,550,270,130|2-5,10-11|🎷|Jazz na ulici Frenchmen;Beignets v Café du Monde;Mardi Gras februarja
queenstown|Queenstown|Nova Zelandija|NZ|Queenstown New Zealand|Milford Sound|-45.031,168.663|gore,narava,zabava|L|14|1500,1000,550,500|10-4|🪂|Izvirni bungee jumping;Fjord Milford Sound;Pokrajine iz Gospodarja prstanov
bora-bora|Bora Bora|Francoska Polinezija|PF|Bora Bora|Mount Otemanu|-16.5,-151.741|morje|L|9|2000,1800,500,350|5-10|🐚|Laguna v vseh odtenkih modre;Plavanje z morskimi psi in skati;Pohod proti gori Pahia
koralni-greben|Veliki koralni greben|Avstralija|AU|Cairns|Whitehaven Beach|-16.919,145.778|morje,narava|L|9|1400,700,400,450|6-10|🐠|Potapljanje na največjem grebenu na svetu;Pragozd Daintree;Bele sipine Whitehaven
uluru|Uluru|Avstralija|AU|Uluru|Uluru|-25.344,131.036|narava|L|8|1600,850,420,300|5-9|🪨|Skala, ki ob zahodu zažari;Pohod med kupolami Kata Tjuṯa;Nebo brez svetlobnega onesnaženja
kilimandzaro|Kilimandžaro|Tanzanija|TZ|Moshi Tanzania|Mount Kilimanjaro|-3.068,37.356|gore,narava|L|9|850,300,150,1700|1-3,6-10|🥾|Vzpon na streho Afrike (5895 m);Štiri podnebja v enem tednu;Vroči izviri Chemka
mavricij|Mavricij|Mavricij|MU|Mauritius|Le Morne Brabant|-20.348,57.552|morje,narava|L|8|900,550,250,170|5-12|🏝️|Vzpon na Le Morne;Sedembarvna zemlja Chamarel;Plavanje v laguni
sejseli|Sejšeli|Sejšeli|SC|Seychelles|Anse Source d'Argent|-4.36,55.841|morje|L|8|900,800,300,170|4-5,10-11|🐢|Plaža Anse Source d'Argent;S kolesom po otoku La Digue;Velikanske želve
abu-dabi|Abu Dabi|ZAE|AE|Abu Dhabi|Sheikh Zayed Grand Mosque|24.454,54.377|mesto,zabava|L|4|340,320,180,170|11-3|🕌|Bela mošeja šejka Zajeda;Louvre Abu Dhabi;Najhitrejši vlakec v Ferrari Worldu
luksor|Luksor|Egipt|EG|Luxor|Karnak|25.687,32.64|mesto|L|5|380,170,90,180|10-4|🛕|Grobnice v Dolini kraljev;Z balonom nad Nilom;Tempelj Karnak
kuala-lumpur|Kuala Lumpur|Malezija|MY|Kuala Lumpur|Batu Caves|3.139,101.687|mesto|L|6|730,230,120,100||🏙️|Stolpa Petronas ponoči;272 pisanih stopnic do jam Batu;Hrana na ulici Jalan Alor
dzajpur|Džajpur|Indija|IN|Jaipur|Hawa Mahal|26.912,75.787|mesto|L|6|620,180,100,120|10-3|🐘|Palača vetrov Hawa Mahal;Trdnjava Amber;Barviti bazarji rožnatega mesta
galapagos|Galapaški otoki|Ekvador|EC|Galapagos Islands|Galápagos Islands|-0.953,-90.966|narava,morje|L|9|1300,700,300,700||🦎|Plavanje z morskimi levi;Orjaške želve v naravi;Morski legvani na plaži
`;

(() => {
  const parseMonths = s => {
    if (!s) return null;
    const out = [];
    s.split(',').forEach(p => {
      const [a, b = a] = p.split('-').map(Number);
      for (let m = a; ; m = m % 12 + 1) { out.push(m); if (m === b) break; }
    });
    return out;
  };
  const flag = cc => String.fromCodePoint(...[...cc].map(c => 127397 + c.charCodeAt(0)));
  const add = (rows, region) => rows.trim().split('\n').forEach(r => {
    const [id, name, country, cc, query, wiki, pos, types, way, nights, cost, months, emoji, ideas] = r.split('|');
    const [lat, lng] = pos.split(',').map(Number);
    const flight = way === 'L';
    DESTINATIONS.push({
      id, name, country, flag: flag(cc), query, wiki, lat, lng, region, flight,
      types: types.split(','), hours: flight ? 0 : +way, transport: flight ? 'Letalo' : 'Avto ali vlak',
      nights: +nights, cost: cost.split(',').map(Number), months: parseMonths(months), emoji, ideas: ideas.split(';'),
    });
  });
  DESTINATIONS.forEach(d => { d.region = 'near'; });
  add(EUROPE_ROWS, 'europe');
  add(WORLD_ROWS, 'world');
})();
