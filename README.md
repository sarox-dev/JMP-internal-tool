# JMP / Laukumu reģistrs

Latviska iekšējā lietotne pabeigto laukumu reģistram. React + TypeScript frontend, Node.js 24/26 + SQLite backend. Viens process, viena izcelsme, viena datubāze. Nav nepieciešams instalēt atsevišķu DB vai palaist otru termināli.

## Windows: palaist un atjaunināt ar dubultklikšķi

Vienreiz uzstādi **Node.js 24 vai 26** ([nodejs.org](https://nodejs.org/)) un **Git for Windows** ([git-scm.com](https://git-scm.com/)). Git jābūt pieejamam PATH. Izveido Git klonu no piešķirtā JMP repozitorija (GitHub Desktop vai `git clone`), izvēlies `main` zaru un turpmāk lieto vienu un to pašu mapi. ZIP kopiju var palaist, bet bez Git to nevar atjaunināt.

1. Failu pārlūkā divreiz nospied **Palaist-JMP.cmd**. Pirmajā reizē instalē atkarības, sagatavo būvējumu un automātiski atver http://127.0.0.1:4173/ noklusējuma pārlūkā. Serveris darbojas tikai šajā datorā. Termināli atstāj atvērtu, kamēr strādā ar reģistru.
2. Lai apturētu, terminālī spied **Ctrl+C**; ja CMD vaicā, apstiprini ar Y. Pārlūka aizvēršana serveri pati neaptur.
3. Lai saņemtu jaunāko versiju, apturi JMP (arī citus manuāli palaistus JMP procesus), divreiz nospied **Atjauninat-JMP.cmd**, sagaidi paziņojumu par veiksmīgu atjaunināšanu un pēc tam atkal atver **Palaist-JMP.cmd**. Ja GitHub pieprasa autorizāciju privātajā repo, izmanto piešķirto piekļuvi.

Atjauninātājs pārbauda tīru Git darba mapi un `main`, paņem tikai `origin/main`, neveic piespiedu pārrakstīšanu, neveic demo inicializāciju un neizdzēš datu mapi. Pirms koda aizstāšanas saglabā datētu rezerves kopiju mapē `.jmp-local/backups/` ar pārbaudītu SQLite kopiju (arī WAL ierakstus), datu failiem un lokālajām konfigurācijām (piem., `.env`). Esošie rezerves failu katalogi paliek savās vietās un atkārtoti netiek kopēti. Ja jaunais kods mainītu privātu datu ceļu, Git ir lokālas izmaiņas vai atjaunināšana neizdodas, process apstājas. Ja instalācija/būvējums neizdodas pēc koda atjaunināšanas, dati paliek neskarti; novērs kļūdu un palaid atjauninātāju vēlreiz. Rezerves kopiju mapes glabā tikai privāti, ar Windows lietotāja piekļuves tiesībām.

Pēc sākotnējā instalējuma nav jāizmanto terminālis ikdienas palaišanai. Ja lietots cits `JMP_DATA_DIR` vai `JMP_ADDRESS_INDEX`, saglabā tos pašus vides iestatījumus abiem skriptiem. Standarta dubultklikšķa palaišana nekad neizveido demo datus, pat ja mantots `JMP_DEMO`; jaunas DB sākuma parole tiek ģenerēta automātiski. Esošā datubāze un esošā admin parole paliek spēkā.

### Administratora paroles maiņa

Atver **Lietotāji → Mainīt savu paroli** savā konta rindā (vai **Mans konts → Mainīt paroli**). Ievadi pašreizējo paroli, jauno paroli divreiz (12–256 rakstzīmes) un saglabā. Pieslēdzies ar jauno paroli; visas šī konta iepriekšējās sesijas ir atsauktas. Sākuma paroles failu `data/initial-admin.txt` pēc pirmās veiksmīgās maiņas izdzēs. Darbiniekiem pašiem ir tā pati iespēja sadaļā Mans konts.

## Palaist lokāli

Nepieciešams **Node.js 24 vai 26** un npm (SQLite ir Node iebūvēts).

```sh
npm ci
npm run dev -- --host 0.0.0.0
```

Atver terminālī norādīto adresi (parasti http://localhost:5173/). Tajā pašā uzticamajā lokālajā tīklā citam datoram vari atvērt terminālī norādīto Network adresi. Frontend un API strādā automātiski tajā pašā portā.

Pirmajā palaišanā serveris izveido **tukšu** reģistru, vienu administratoru (`admin`) un kriptogrāfiski nejaušu paroli. Parole **nav** repo vai tīmekļa lapā; lokāli nolasāma failā `data/initial-admin.txt`. Faila tiesības Linux/macOS ir 0600. Pēc pirmās ieiešanas sadaļā **Mans konts** nomaini paroli un izdzēs šo failu. Ja vēlies savu sākuma paroli, iestati `JMP_ADMIN_PASSWORD` pirms pirmās palaišanas (vismaz 12 rakstzīmes, glabā to droši, neraksti komandvēsturē). Esošas DB gadījumā inicializācijas iestatījumi neko nemaina.

### Testa vide ar sintētiskiem datiem

Lai pirmo izmēģinājumu veiktu ar 12 izdomātiem projektiem, izmanto **atsevišķu, vēl neeksistējošu datu direktoriju**:

```sh
JMP_DATA_DIR=data/demo JMP_DEMO=1 npm run dev -- --host 0.0.0.0
```

Demo administratora parole ir `data/demo/initial-admin.txt`. Demo tiek marķēts saskarnē, un dati neietekmē pamata reģistru. Summas, uzņēmumu nosaukumi un adreses nav uzņēmuma faktiskie dati.

### Būvējums un lokāls pārskats

```sh
npm run build
npm start -- --host 127.0.0.1
```

Arī Vite preview ietver autentificēto API. Iepriekšējais viena HTML faila demonstrācijas režīms vairs nav vajadzīgs un **nav** piemērots šai servera lietotnei.

## Darba plūsmas

- MapLibre GL WebGL karte ar OpenStreetMap vektordatiem, pakāpenisku ielu/ēku ielādi, Latvijas robežas masku un kameras ierobežojumu; VZD adrešu meklētājs pēc skaidra klikšķa, manuāli novietojams punkts, pieci plānošanas reģioni; atsevišķa tabula; kombinējami filtri. Sānjoslu datorā var sakļaut.
- Jauns projekts, labošana, viena kopskata foto augšupielāde, kategorijas un sērijas (vairākas vienam projektam). Vēsturiskos nezināmos laukus atstāj tukšus; 0 EUR ir zināma vērtība.
- Arhīvs, atjaunošana, dzēšana tikai arhīvā. Dati un foto glabājas privātā SQLite failā, nav publisku attēlu URL. Ierakstus redz tikai autorizēti darbinieki.
- Atsevišķi garantiju termiņi; vizuāls brīdinājums trīs kalendāra mēnešus pirms beigām; nezināms datums nav beidzies.
- Statistika un eksports no atlasītajiem aktīvajiem projektiem. XLSX ar datiem un statistiku (tukša nezināma summa, ievades teksts netiek interpretēts kā formula); mārketinga PNG 3200 × 1900 px ar precīzu Latvijas kontūru, atlasītajiem punktiem un obligāto avota atribūciju, bez projektu adrešu vai citu detaļu teksta. Pirms lejupielādes redzams tiešs priekšskatījums.
- Administrators izveido/deaktivizē/aktivizē darbinieku kontus un var mainīt to lietotājvārdus vai atiestatīt paroles, apstiprinot ar savu pašreizējo paroli. Ģenerēto paroli rāda vienu reizi; nodod to drošā veidā. Darbinieks maina savu paroli un/vai lietotājvārdu, ievadot pašreizējo paroli. Lietotājvārdam jābūt unikālam. Paroles maiņa/atiestatīšana un deaktivizēšana atsauc atbilstošās servera sesijas. Visiem darbiniekiem ir vienādas projektu tiesības; publiskas reģistrācijas nav.
- Audits tikai administratoram: servera laiks, lietotājs, darbība, objekts, pirms/pēc vērtības (foto saturu un paroles neieraksta). Auditā paliek arī dzēsta projekta notikums, un lietotnei nav audita dzēšanas API. Pieteikšanās/izrakstīšanās, ierobežots skaits noraidītu autentifikācijas mēģinājumu, lietotājvārdu un kontu izmaiņas tiek reģistrētas; paroles un nezināmu kontu ievadītie lietotājvārdi netiek ierakstīti. Jaunie notikumi satur arī nemainīgo lietotāja ID; vecās audita rindas bez ID saglabājas. Administrators var lejupielādēt pašreiz filtrētos notikumus CSV formātā (UTF-8 BOM, semikols, aizsardzība pret formulu injekciju).
- Mainoties ierakstiem citā sesijā, novecojis saglabāšanas mēģinājums tiek noraidīts ar 409. Atjauno datus ar pogu **Atjaunot datus** un atver ierakstu vēlreiz. Visu darbinieku izmaiņas saglabājas kopīgā datubāzē, nevis pārlūkā.

## Dati, backup un restore

`data/registry.sqlite` satur reģistru, klasifikatorus, foto, individuālos kontus, scrypt paroļu jaucējvērtības, sesiju marķieru jaucējvērtības un audita vēsturi. Datu direktorijs ir ignorēts Git. Vite dev servera piekļuve datu failiem ir bloķēta. Papildus SQLite var izveidot WAL/SHM failus. Nekopē darbībā esošo DB ar failu kopēšanu; izmanto SQLite backup:

```sh
npm run backup -- /pilns/cels/rezerves-kopija.sqlite
```

Bez argumenta skripts izveido datētu backup zem `data/backups/`. Ja izmanto citu DB direktoriju, norādi to pašu `JMP_DATA_DIR`. Skripts pārbauda rezerves kopijas integritāti. Uzglabā rezerves kopijas šifrētā, privātā vietā. Lai atjaunotu, apturi serveri, izveido JAUNU privātu datu mapi, nokopē backup kā `registry.sqlite` tajā (neaizvieto darbojošos DB/WAL), palaid ar `JMP_DATA_DIR=/cels/uz/jauno-mapi npm run dev`, pārbaudi kontu, projektus, foto un auditu. Veco DB atstāj līdz veiksmīgai pārbaudei.

## Drošība un izvietošana

Šobrīd paredzēta lokālai lietošanai vai uzticamam testēšanas LAN. HTTP pa LAN nešifrē paroles vai datus pārraidē. **Neatver portu internetam; sensitīvus uzņēmuma datus izmanto tikai ar pareizi konfigurētu HTTPS.** Lokālai lietošanai uz viena datora drošāk `--host 127.0.0.1`. Autentifikācija ir īsta: HttpOnly SameSite=Strict cookie, 12 stundu servera sesijas, scrypt ar nejaušu salt, nejauši sākuma/paroles atiestatīšanas kodi, origin pārbaude rakstošiem API un pielaides kontrole serverī. Aiz HTTPS proxy iestati `JMP_SECURE_COOKIE=1`. Dev/preview serveris nav produkcijas infrastruktūra. Sākuma un atiestatītā parole ir nejauši ģenerēta, tomēr nav obligāti vienreizlietojama; lietotājam pašam tā jānomaina. MFA/SSO nav ieviesti.

Pirms ražošanas: drošības pārskats, HTTPS reverse proxy un drošu izvietošanas/žurnālu politika, autentifikācijas aizsardzības paplašināšana un atjaunošanas izmēģinājums. Pašreizējā SQLite shēma glabā vienu versētu JSON reģistra dokumentu un atsevišķas lietotāju/audita/sesiju tabulas; der mazai komandai un dažiem desmitiem projektu gadā. Lielākam mērogam pāriet uz normalizētām projektu/kategoriju tabulām un privātu foto objektu krātuvi, nepieciešamības gadījumā PostgreSQL, per-project revīzijām un atsevišķu ražošanas API procesu. Audits nav neaizskarams pret servera administratoru, kuram ir piekļuve DB failam.

## Karte un adrešu meklēšana

Karte izmanto [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) ar WebGL un [OpenFreeMap Liberty stilu](https://openfreemap.org/quick_start/) (OpenStreetMap dati). Atbilstoši pietuvinot, karte ielādē ielas, ēkas un papildu detaļas; ārpus Latvijas teritorijas saturs tiek aizsegts, kameras centrs un jauni/rediģēti punkti tiek ierobežoti ar valsts robežas poligonu. Pašas vektoru flīzes ir taisnstūri un uz robežas var saturēt blakus teritorijas datus, kas netiek attēloti. Bez interneta izmanto vietējo kontūru; WebGL neatbalstošā ierīcē tiek rādīta statiska pamatkarte. Veci ārpus Latvijas koordinātu ieraksti netiek dzēsti un tos var labot; tie netiek rādīti kartē/PNG.

Adrešu meklējums notiek tikai pēc pogas **Meklēt** vai Enter. Tiek izmantota VZD [ēku un zemes vienību adrešu datu kopa](https://data.gov.lv/dati/dataset/varis-atvertie-dati/resource/a510737a-18ce-400f-ad4b-04fce5228272) (CC BY 4.0), nevis vispasaules meklētājs. Ja lokāls indekss nav izveidots, serveris nosūta tikai lietotāja apzināti meklēto adreses tekstu uz Latvijas Atvērto datu portāla oficiālo CKAN API. Klientu nosaukumi, projektu dati un koordinātas netiek nosūtītas. Nav automātisku autocomplete pieprasījumu. Oficiālā servisa pieejamība nav garantēta. Meklējuma rezultāts tiek pārbaudīts pret to pašu LV robežpoligonu serverī un pārlūkā. Izvēloties rezultātu projekta ievades formā, adrese un punkts tiek aizpildīti.

### Pilnīgi lokāls adrešu indekss (ieteicams privātai lietošanai)

1. Lejupielādē no VZD datu kopas **Ēku un zemes vienību adreses** CSV (AW_EKA.CSV, aptuveni 135 MB; CC BY 4.0).
2. Importē datni ar `npm run addresses:import -- /cels/uz/AW_EKA.CSV`. No kolonnām STD, DD_N, DD_E tiek izveidots atsevišķs `data/addresses.sqlite` (tikai Latvijas adreses). Imports atrod komatu vai semikola atdalītāju un pārbauda integritāti.
3. Palaid serveri ar `JMP_ADDRESS_OFFLINE=1 npm run dev -- --host 0.0.0.0`, lai pilnīgi liegtu ārēju adrešu meklējumu. Pēc importa parastā palaišanā vietējais indekss ir prioritārs automātiski. Ja ir cita darba datu mape, importā norādi to pašu JMP_DATA_DIR. Indeksa atjaunošanai vienkārši importē jaunāko CSV; tas aizvieto tikai atjaunojamo adreses indeksu, ne projektu DB.

### Kartes avoti un eksports

- Interaktīvā detalizētā karte: [OpenFreeMap](https://openfreemap.org/quick_start/) / OpenMapTiles / [OpenStreetMap](https://www.openstreetmap.org/copyright). Atribūcija pieejama kartes labajā apakšējā stūrī. Pakalpojums bez SLA; ielu slānis internetā tiek pieprasīts tikai atbilstoši skatītajai teritorijai, nevis masveidā lejupielādēts.
- Latvijas robeža: Geoportal of Latvia, 2021, [geoBoundaries gbOpen LVA ADM0](https://www.geoboundaries.org/api/current/gbOpen/LVA/ADM0/), CC BY 4.0. Sākotnējais [konkrētais datu fails](https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/LVA/ADM0/geoBoundaries-LVA-ADM0.geojson) vienkāršots ar aptuveni 5 m toleranci un kodēts 6 decimāldaļu precizitātē; 13 905 virsotnes. Skripts `scripts/latvia-boundary.py`. Tas ir kartogrāfisks, nevis juridiski saistošs robežu attēlojums.
- PNG eksports netērē publiskā karšu servisa flīzes: lokāli zīmē to pašu LV robežu, [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) ūdenstilpes (public domain) un atlasītos punktus. Saglabāta obligātā robeždatņu atribūcija; nav projekta detaļu, virsraksta vai logo.

## Testi

```sh
npm ci
npx playwright install chromium
npm test
npm run build
```

Ar `npm run test:local` pārbauda Git atjaunināšanu izolētās testa mapēs ar atšķirīgām versijām, SQLite WAL, foto failiem un privāto konfigurāciju. Windows CMD dubultklikšķis jāpārbauda uz faktiskā Windows datora; kopīgais Node skripts darbojas arī Linux ar `node scripts/local-app.mjs start|update`.

Pārbaudes izmanto atsevišķu sintētisku datubāzi zem `data/test-*`, nevis darba reģistru. Ja Chromium uzstādīts: `CHROMIUM_PATH=/pilns/cels/uz/chromium npm test`. Testos pārbaudīti reālie API, lomas, lietotājvārdu un paroļu maiņa, projektu dzīves cikls, kopīga DB, revīzijas konflikts, audits un CSV, privātie dati, Latvijas robeža, adreses meklējums, WebGL kamera, PNG pikseļi, paneļa sakļaušana un mobilais skats. Adrešu testi izmanto izolētu vietējo indeksu. Testa mapes pēc pārbaudēm drīkst izdzēst.
