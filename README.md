# JMP / Laukumu reģistrs

Latvisks, interaktīvs frontend prototips pabeigto laukumu reģistram. 12 izdomāti ieraksti (11 aktīvi, 1 arhīvā); nosaukumi, adreses, klienti un summas nav uzņēmuma dati. Dažām kartītēm ir skaidri marķētas koncepta ilustrācijas, nevis reālu objektu fotogrāfijas.

## Palaist

Nepieciešams Node.js 24 LTS un npm.

```sh
npm ci
npm run dev
```

Atver terminālī norādīto vietējo adresi. Produkcijas būvējuma pārbaude: `npm run build && npm run preview`. Drošība šeit ir tikai lomu demonstrācija. Nepublicē to ar uzņēmuma datiem.

**Bez instalēšanas:** ja saņēmi sagatavoto failu `JMP-prieksskatijums.html`, lejupielādē un atver to ar datora Chrome vai Firefox. Lai to uzģenerētu no šī koda, palaid `npm run portable`; fails būs mapē `dist/`.

## Izmēģini 5 minūtēs

1. Atver kartes punktu, apskati projekta kartīti. Izmēģini adreses meklēšanu, reģiona filtru un pogu **Tabula**. Viena atlase tiek lietota kartē, tabulā, statistikā un eksportā.
2. **Jauns projekts**: pietiek ar nosaukumu. Ievadi adresi vai klikšķini kartē; tās ir neatkarīgas vērtības. Vari pievienot vienu testa foto (JPG, PNG, WebP), vairākas kategorijas, sērijas vai savu sēriju. Nezināmu summu atstāj tukšu; 0 ir zināma vērtība.
3. **Projekta kartīte → Labot projektu** vai **Arhivēt**. Arhīvs ļauj atjaunot, vai pēc otra apstiprinājuma dzēst. Darbības saglabājas auditā arī pēc dzēšanas. Klasifikatora pārdēvēšana atjauno saistītos projektus.
4. **Statistika** rāda atlasītos aktīvos projektus un zināmās summas. Multivērtību griezumā viens projekts var parādīties vairākās grupās; kopskaitā tas ir viens. Abām garantijām statusu aprēķina atsevišķi pēc vietējā datuma. Brīdinājums ir no šodienas līdz trīs kalendāra mēnešiem ieskaitot; nezināms datums nav beigusies garantija.
5. **Eksports**: pielāgo filtrus vai atlasi konkrētus projektus. XLSX satur projekta un statistikas lapas. Summas ir skaitļi, nezināma summa ir tukša. Ievadītais teksts rakstīts kā teksts, nevis Excel formulas. PNG ir 3200 × 1900, bez uzrakstiem un privātiem datiem; tajā ir tikai karte un vispārīgi punkti.
6. **Lietotāji**: administrators var pievienot darbinieku, atiestatīt testa kodu vai deaktivizēt kontu. **Darbību vēsture** redzama tikai administratoram. Izraksties sānjoslas apakšā un pārbaudi darbinieka skatu. Darbiniekam ir tādas pašas projektu darbības, nevis kontu pārvaldība. **Mans konts** ļauj ģenerēt jaunu testa kodu.

### Tikai demo konti

Pirmajā cilnē automātiski tiek atvērta administratora demonstrācija. Izrakstoties pieejama testa ieeja. Sākumkodi: `admin / DEMO-ADMIN`, `darbinieks / DEMO-TEAM`. Pēc koda nomaiņas izmanto jauno kodu, ko parāda vienreiz dialogā. **Neievadi īstas paroles vai persondatus.** Šie kodi ir publiski testa marķieri, nevis droša autentifikācija. Dati, foto un audita imitācija tiek saglabāti tikai lokālajā pārlūka krātuvē (`jmp-preview-v1`); aktīvā loma ir cilnes sesijā (`jmp-session`). Pārlūka izstrādātāja rīkos tos var mainīt. Atsevišķas pārlūka cilnes nav koplietojamas daudzlietotāju DB aizstājējs. Lai atsāktu, notīri šīs lapas abu krātuvju datus.

## Karte un licences

Pamatkarte un mārketinga PNG tiek zīmēti lokāli no [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 1:50m valstu kontūrām, upēm un ezeriem (public domain). Šis nav kadastra vai reģionu robežu slānis. Reģionu izvēlas manuāli; nav ģeokodēšanas. Attiecīgie datu faili ir [Natural Earth vektordatu repozitorijā](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson): ne_50m_admin_0_countries, ne_50m_rivers_lake_centerlines, ne_50m_lakes. Saspiestā vietējā izgriezuma ģenerators: `scripts/basemap.py`.

Izvēles ielu slānis izmanto [OpenStreetMap](https://www.openstreetmap.org/copyright) ar redzamu atribūciju un tīkla pieprasījumiem tikai pēc izvēles. To neeksportē un neielādē masveidā. Nedarbojoties ielu slānim, atgriežas vietējā karte. Produkcijā jāizvēlas slodzei piemērots flīžu pakalpojums saskaņā ar [lietošanas politiku](https://operations.osmfoundation.org/policies/tiles/). Karte: Leaflet (BSD-2-Clause); ikonas: Lucide (ISC); pārējās licences skatīt atkarību pakotnēs.

## Testi

```sh
npm ci
npx playwright install chromium
npm test
npm run build
```

Ja Chromium jau uzstādīts: `CHROMIUM_PATH=/pilns/cels/uz/chromium npm test`. Testi aptver arī lejupielādētos XLSX/PNG, datu noturību, lomu atšķirības, auditu un šauru ekrānu. Testēšanai netiek izmantoti reāli dati.

## No prototipa uz darba sistēmu

Ieteicamais nākamais solis: Django REST API + PostgreSQL, viena izcelsme ar HTTPS, individuālas drošas servera sesijas un CSRF aizsardzība; servera lomu pārbaudes pilnīgi visām darbībām, tai skaitā privātiem attēliem un eksportiem; paroles droši apstrādā izvēlētais autentifikācijas ietvars. Fiksētu darījumu auditu un objektu izmaiņas rakstīt vienā datubāzes transakcijā, realizēt konkurentu rediģējumu novēršanu. Foto glabāt privāti ārpus pārlūka; pievienot datubāzes un foto rezerves kopijas, restaurācijas pārbaudi un piekļuves atsaukšanu. Šajā repo nav produkcijas servera, autentifikācijas, publiskas reģistrācijas, ģeokodēšanas, publiskas kartes vai e-pasta paziņojumu.
