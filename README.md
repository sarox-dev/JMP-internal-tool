# JMP / Laukumu reģistrs

Latviska iekšējā lietotne pabeigto laukumu reģistram. React + TypeScript frontend, Node.js 24 + SQLite backend. Viens process, viena izcelsme, viena datubāze. Nav nepieciešams instalēt atsevišķu DB vai palaist otru termināli.

## Palaist lokāli

Nepieciešams **Node.js 24 LTS** un npm (SQLite ir Node iebūvēts).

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

- Karte, manuāli novietojams punkts (adrese neatkarīga), pieci plānošanas reģioni; atsevišķa tabula; kombinējami meklēšanas un filtrēšanas lauki.
- Jauns projekts, labošana, viena kopskata foto augšupielāde, kategorijas un sērijas (vairākas vienam projektam). Vēsturiskos nezināmos laukus atstāj tukšus; 0 EUR ir zināma vērtība.
- Arhīvs, atjaunošana, dzēšana tikai arhīvā. Dati un foto glabājas privātā SQLite failā, nav publisku attēlu URL. Ierakstus redz tikai autorizēti darbinieki.
- Atsevišķi garantiju termiņi; vizuāls brīdinājums trīs kalendāra mēnešus pirms beigām; nezināms datums nav beidzies.
- Statistika un eksports no atlasītajiem aktīvajiem projektiem. XLSX ar datiem un statistiku (tukša nezināma summa, ievades teksts netiek interpretēts kā formula); mārketinga PNG 3200 × 1900 px bez teksta un adresēm.
- Administrators izveido/deaktivizē/aktivizē darbinieku kontus un atiestata paroles. Ģenerēto paroli rāda vienu reizi; nodod to drošā veidā. Darbinieks maina savu paroli, ievadot pašreizējo. Paroles maiņa/atiestatīšana un deaktivizēšana atsauc atbilstošās servera sesijas. Visiem darbiniekiem ir vienādas projektu tiesības; publiskas reģistrācijas nav.
- Audits tikai administratoram: servera laiks, lietotājs, darbība, objekts, pirms/pēc vērtības (foto saturu un paroles neieraksta). Auditā paliek arī dzēsta projekta notikums, un lietotnei nav audita dzēšanas API.
- Mainoties ierakstiem citā sesijā, novecojis saglabāšanas mēģinājums tiek noraidīts ar 409. Atjauno datus ar pogu **Atjaunot datus** un atver ierakstu vēlreiz. Visu darbinieku izmaiņas saglabājas kopīgā datubāzē, nevis pārlūkā.

## Dati, backup un restore

`data/registry.sqlite` satur reģistru, klasifikatorus, foto, individuālos kontus, scrypt paroļu jaucējvērtības, sesiju marķieru jaucējvērtības un audita vēsturi. Datu direktorijs ir ignorēts Git. Vite dev servera piekļuve datu failiem ir bloķēta. Papildus SQLite var izveidot WAL/SHM failus. Nekopē darbībā esošo DB ar failu kopēšanu; izmanto SQLite backup:

```sh
npm run backup -- /pilns/cels/rezerves-kopija.sqlite
```

Bez argumenta skripts izveido datētu backup zem `data/backups/`. Ja izmanto citu DB direktoriju, norādi to pašu `JMP_DATA_DIR`. Skripts pārbauda rezerves kopijas integritāti. Uzglabā rezerves kopijas šifrētā, privātā vietā. Lai atjaunotu, apturi serveri, izveido JAUNU privātu datu mapi, nokopē backup kā `registry.sqlite` tajā (neaizvieto darbojošos DB/WAL), palaid ar `JMP_DATA_DIR=/cels/uz/jauno-mapi npm run dev`, pārbaudi kontu, projektus, foto un auditu. Veco DB atstāj līdz veiksmīgai pārbaudei.

## Drošība un izvietošana

Šobrīd paredzēta lokālai lietošanai vai uzticamam testēšanas LAN. HTTP pa LAN nešifrē paroles vai datus pārraidē. **Neatver portu internetam; sensitīvus uzņēmuma datus izmanto tikai ar pareizi konfigurētu HTTPS.** Lokālai lietošanai uz viena datora drošāk `--host 127.0.0.1`. Autentifikācija ir īsta: HttpOnly SameSite=Strict cookie, 12 stundu servera sesijas, scrypt ar nejaušu salt, nejauši sākuma/paroles atiestatīšanas kodi, origin pārbaude rakstošiem API un pielaides kontrole serverī. Aiz HTTPS proxy iestati `JMP_SECURE_COOKIE=1`. Dev/preview serveris nav produkcijas infrastruktūra.

Pirms ražošanas: drošības pārskats, HTTPS reverse proxy un drošu izvietošanas/žurnālu politika, autentifikācijas aizsardzības paplašināšana un atjaunošanas izmēģinājums. Pašreizējā SQLite shēma glabā vienu versētu JSON reģistra dokumentu un atsevišķas lietotāju/audita/sesiju tabulas; der mazai komandai un dažiem desmitiem projektu gadā. Lielākam mērogam pāriet uz normalizētām projektu/kategoriju tabulām un privātu foto objektu krātuvi, nepieciešamības gadījumā PostgreSQL, per-project revīzijām un atsevišķu ražošanas API procesu. Audits nav neaizskarams pret servera administratoru, kuram ir piekļuve DB failam.

## Karte un licences

Pamatkarte un mārketinga PNG: [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 1:50m valstu kontūras, upes un ezeri (public domain); nav kadastra vai reģionu robežu slānis. [Datu avots](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson), ģenerators `scripts/basemap.py`. Izvēles ielu slānis izmanto [OpenStreetMap](https://www.openstreetmap.org/copyright) ar redzamu atribūciju; bezsaistē pamatkarte paliek. OSM flīzes neeksportē. Ielu slānis nosūta tīkla pieprasījumus par aplūkoto kartes apgabalu; nepārsūta projektu datus. Produkcijā izvērtēt [OSM flīžu politiku](https://operations.osmfoundation.org/policies/tiles/). Eksportā tikai Natural Earth ģeometrija un vispārīgi punkti.

## Testi

```sh
npm ci
npx playwright install chromium
npm test
npm run build
```

Pārbaudes izmanto atsevišķu sintētisku datubāzi zem `data/test-*`, nevis darba reģistru. Ja Chromium uzstādīts: `CHROMIUM_PATH=/pilns/cels/uz/chromium npm test`. Testos pārbaudīti reālie API, lomas, projektu dzīves cikls, kopīga DB, revīzijas konflikts, audits, privātie dati, eksports un mobilais skats. Testa mapes pēc pārbaudēm drīkst izdzēst.
