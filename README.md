# ECOFe
 
**Powering the city, one ride at a time.**
 
ECOFe is a prototype sustainable-mobility platform for Ferrara, built for an IB Collaborative Sciences Project (Group 4). Cyclists generate electricity with a bicycle attachment, store it in removable batteries and deliver it to collection columns. EcoPoints can be spent with local businesses.
 
**The only way to earn EcoPoints is at a column:**
 
1. Scan the QR code on the column. This connects your phone to the column, and only one person can be connected at a time.
2. Insert the battery. The column takes it, extracts the stored energy and measures how much arrives.
3. The column sends the measured energy to the app, which converts it into EcoPoints (1 Wh = 5 points).
4. Tap **Disconnect** so the next person can connect. Sessions also end on their own after 15 minutes without activity.
 
There are no welcome bonuses or challenge bonuses. The weekly goals are for motivation only.
 
**The battery's GPS is for anti-theft only.** It doesn't track journeys and never affects points. A battery reported stolen is locked: no column accepts it, and if someone inserts it, the column records where it was found and alerts the operator.
 
> **Everything in this prototype is simulated.** No physical attachment, battery, station, business or municipal partnership exists. The app labels every piece of simulated data as simulated.
 
---
 
## 1. Running the app
 
The app is a static website with no build step: just HTML, CSS and JavaScript.
 
```bash
# from the project folder
python3 -m http.server 8000        # or: npx serve .
# then open http://localhost:8000
```
 
Opening `index.html` directly from disk also works for most features.
 
**To use GPS, the camera and the full map on a phone,** host the folder on an HTTPS site, for example GitHub Pages (Settings → Pages → deploy from branch) or Netlify Drop (drag the folder onto app.netlify.com/drop). The Claude preview blocks location, the camera and map tiles. In the preview the app falls back to simulation, photo upload and a simplified city-walls outline.
 
Libraries are loaded from CDNs. No API keys or paid services are needed:
 
| Library | Purpose |
|---|---|
| Leaflet 1.9.4 + OpenStreetMap tiles | Station map |
| qrcode-generator 1.4.4 | Battery labels and voucher QR codes |
| jsQR 1.4.0 (loaded on demand) | Reading QR codes from the camera or a photo |
| Lucide 0.460 | Icons |
 
### Demo account and Live Demo
 
* **Try the demo account** on the sign-in screen opens Giulia's account, which comes with about 10 weeks of sample rides and deposits.
* **Menu → Live Demo** starts a guided 14-step walkthrough for the presentation: connect an attachment and an empty battery, ride at ×300 speed, deposit, verify, earn points, climb the leaderboard, redeem a voucher, view the community total and simulate the monthly reset. When you finish, press **Return to real time**.
* **Municipality dashboard**: demo PIN `2026`. **Stations → Column QR code** shows each column's QR. Show it on a second screen and scan it with a phone during the presentation. Inside Claude's preview the camera is blocked, so use **Simulate scanning (demo)** instead.
* **Menu → About ECOFe** shows the project text, and **Menu → Presentations** shows the four Group 4 presentations as scrollable slides.
 
### Tests
 
```bash
npm test              # or: node --test tests/core.test.js
```
 
There are 15 tests. The newest check the column connection (one user at a time, disconnect, timeout), that points are only given while connected, and that stolen batteries are refused. They cover the energy integration, battery capacity limits, charging efficiency and energy conservation, reward conversion (10/25/50/100 Wh → 50/125/250/500 points), refused duplicate deposits and reused transaction IDs, the Europe/Rome monthly reset (including New Year and summer time), ranking by Wh, FIFO points expiry, device operating time and telemetry validation.
 
---
 
## 2. Project structure
 
```
index.html          layout and styles
manifest.webmanifest  app name and home-screen icon
assets/             logos and icons (see below)
js/core.js          all calculations (pure functions, also used by the tests)
js/app.js           interface, storage, simulation, deposits, map, live demo
js/i18n-it.js       Italian translation (English is built in)
js/decks.js         list of presentations (titles, slide counts, order)
assets/presentations/<folder>/01.jpg …   slide images
tests/core.test.js  automated tests (Node 18+)
```
 
### Logos (`assets/`)
 
| File | Used for |
|---|---|
| `ecofe-logo-header.png` | Cyclist logo in the top bar (transparent background, 442 × 144 px) |
| `ecofe-logo-header-dark.png` | Same logo with light lettering, shown automatically in dark mode |
| `ecofe-icon-192.png`, `ecofe-icon-512.png` | Leaf app logo: sign-in screen, browser and "Add to Home Screen" icon |
| `apple-touch-icon.png` | Leaf icon for iPhone home screens (180 × 180) |
| `favicon-32.png` | Browser tab icon |
 
To change a logo, replace the file and keep the same name.
 
### Presentations (`assets/presentations/`)
 
| Order | Folder | Presentation |
|---|---|---|
| 1 | `1-four-sciences` | ECOFe Four Sciences (10 slides) |
| 2 | `2-physics` | Energy from biking: ECOFe V2 (11 slides) |
| 3 | `3-chemistry` | The Chemistry of Cycling Energy (12 slides) |
| 4 | `4-biology` | A greener Ferrara through cycling (9 slides) |
 
Each slide is a JPG named `01.jpg`, `02.jpg` and so on. To replace a presentation, export its slides as JPGs into its folder and update the slide count in `js/decks.js`. The order in that file is the order shown in the app. If a file is missing, the app falls back to a built-in drawn logo.
 
Every number in the interface comes from `js/core.js`, so results are consistent across the app.
 
### Data and storage
 
Data is saved in the browser's `localStorage` under the key `ecofe.v2`. Collections: `users`, `bikes`, `batteries`, `rides` (with their power samples), `journeys`, `deposits`, `ledger` (reward transactions), `vouchers`, `stations`, `rewards`, `issues`, `rankHistory` (monthly ranking snapshots) and `community`.
 
Storage is one small adapter (`store` at the top of `app.js`). Replacing it with a server database such as Supabase or PostgreSQL is the main step towards a real service.
 
**Migration:** on first load, accounts from the earlier FerraraGo prototype (`ferrarago.v1`) are carried over. That includes names, passwords, journeys and vouchers, and any unspent points, which become a labelled promotional bonus.
 
---
 
## 3. Scientific assumptions
 
Every value marked ⚙ can be changed in **Municipality dashboard → Settings**.
 
| Quantity | Default | Notes |
|---|---|---|
| Battery capacity ⚙ | 50 Wh | Illustrative. Set per battery at registration. |
| Battery pack | 4-cell LiFePO₄, 12.8 V nominal | Pack voltage is modelled as 12.0 + 1.6 × state of charge (+0.25 V while charging). |
| Mechanical power into the generator ⚙ | 40 W | Adjustable live during a ride. This is the extra power the rider supplies. A casual cyclist produces roughly 75–150 W in total. |
| Generator efficiency ⚙ | 65 % | Small hub generators are roughly 50–80 % efficient. |
| Charging efficiency ⚙ | 90 % | Rectifier plus battery charging losses. |
| Station transfer efficiency | 90–93 % per station | Editable per station. The simulated meter adds ±0.5 % noise. |
| Battery wear | −0.025 % health per full equivalent cycle | About 80 % capacity after 800 cycles. Illustrative. |
| Reward rate ⚙ | 1 Wh delivered = 5 EcoPoints | Points = ⌊Wh × rate⌋. |
| Minimum deposit ⚙ | 5 Wh | |
| CO₂ factor ⚙ | 160 g CO₂ per car-km replaced | An assumption for cars on the road. ISPRA reports an average of 119.3 g/km (WLTP) for *new* cars sold in Italy, and real on-road emissions are higher. Your group should check and justify this value. |
| Device powers ⚙ | LED streetlight 30 W, air sensor 2 W, small device 10 W, USB point 15 W | Used for the theoretical "Powering Ferrara" equivalents. |
| Infrastructure losses ⚙ | 10 % | Applied before operating time is calculated. |
| Point value / electricity price ⚙ | €0.01 per point, €0.25 per kWh | Used for reward programme costs. |
 
### Formulas used
 
* Electrical power: `P_elec = P_mech × η_gen`
* Power from sensors: `P = V × I`
* Energy for a variable power, using the trapezoidal rule at each step: `E += (P₁ + P₂)/2 × Δt / 3600` (Wh)
* Charging: `stored += min(E × η_charge, capacity × health − stored)`. Generation that cannot be stored is recorded as rejected. Energy is conserved: input = stored + charging loss + rejected.
* Extra force at the wheel: `F = P_mech / v`
* Station transfer: `delivered = stored × η_station (± meter noise)`, and never more than `stored`
* Theoretical operating time: `t (h) = E × (1 − losses) / P_device`
 
**Generating electricity takes extra mechanical work from the rider. ECOFe never creates free energy.**
 
### Rewards and funding
 
The market value of the electricity is tiny: at the defaults, the rewards cost about 200× the electricity's market value. The programme assumes rewards are funded by a municipal clean-mobility budget and by partner businesses, not by selling the electricity. The **Costs** tab of the municipality dashboard shows the figures.
 
---
 
## 4. Simulation limitations
 
* **Energy generation is always simulated.** Even in Phone GPS mode, GPS supplies only speed and distance. Power is still calculated from the simulation inputs.
* No real battery management system, station meter or hardware is connected. Station readings are simulated unless an operator types in a reading, for example from your group's own dynamo experiment.
* Accounts are stored in one browser, and passwords are hashed with SHA-256 in the browser. This is suitable for a demonstration, not for real accounts.
* Voucher signatures use a secret stored in the same browser. A real system would sign and verify vouchers on a server.
* The citizens, schools, stations, businesses and offers are fictional samples. Station locations near real landmarks are for demonstration only and are not existing municipal infrastructure.
* The leaderboard resets on the first day of each month in the Europe/Rome time zone. The **Simulate monthly reset** button moves a demonstration clock. Records created while the clock is moved keep their simulated dates.
* The Web Bluetooth button only scans for a device named `ECOFe…`. It does not read any telemetry.
 
---
 
## 5. Future hardware integration
 
### Proposed prototype
 
| Part | Example | Role |
|---|---|---|
| Generator | Bottle dynamo or hub dynamo (6 V / 3 W class, or a larger BLDC motor used as a generator) | Converts the wheel's rotation into AC |
| Rectifier and regulator | Bridge rectifier, buck/boost converter | Converts AC to regulated DC for charging |
| Battery and BMS | 4S LiFePO₄ pack with a 4S BMS board | Stores energy safely and stops charging when full |
| Sensors | INA219 / INA226 (I²C voltage and current) | Measure V and I so that P = V × I |
| Temperature | NTC thermistor or DS18B20 | Safety and degradation data |
| Microcontroller | ESP32 | Samples the sensors, integrates energy, sends telemetry |
| Link | Bluetooth Low Energy (phone) or Wi-Fi (station) | Sends telemetry frames |
 
### Telemetry frame (identical for simulation and hardware)
 
```json
{
  "batteryId": "ECOFE-BAT-DEMO01",
  "deviceId": "ECOFE-ATT-DEMO01",
  "voltage": 13.67,
  "current": 1.881,
  "power": 25.72,
  "storedWh": 43.2,
  "tempC": 22.7,
  "chargePct": 88.7,
  "timestamp": "2026-12-09T10:16:50.153Z",
  "source": "simulated"
}
```
 
`ECO.validateFrame()` in `js/core.js` checks that every field is present, that the values are in range, that `power ≈ voltage × current` and that `source` is either `"simulated"` or `"hardware"`. Hardware frames must use `"source": "hardware"`, and the app must never relabel simulated data as hardware.
 
### Proposed BLE service
 
* Service UUID: `0000ec0f-0000-1000-8000-00805f9b34fb` (placeholder)
* Characteristic `telemetry` (notify): the JSON frame above as UTF-8, sent once per second
* Characteristic `batteryId` (read)
 
### Firmware outline (ESP32, Arduino-style)
 
```cpp
// every 200 ms
float v = ina.getBusVoltage_V(), i = ina.getCurrent_mA() / 1000.0;
float p = v * i;
storedWh += (pPrev + p) / 2.0 * (dtMs / 3600000.0);   // trapezoidal rule
pPrev = p;
// every 1 s: build the JSON frame with source = "hardware" and notify over BLE
```
 
### Steps to connect real hardware
 
1. Add a `HardwareSource` next to the simulator in `app.js`. It should use Web Bluetooth `requestDevice` → `getPrimaryService` → `startNotifications`.
2. Parse each notification with `JSON.parse`, check it with `ECO.validateFrame`, and drop any invalid frame.
3. Feed `power` into the same integration used by the simulator. Show the label **Measured** instead of **Simulated**.
4. Give stations their own meter (another ESP32 + INA226) that posts deposits to a server. Award points on the server, never in the phone.
 
---
 
## 6. Credits
 
Map data © OpenStreetMap contributors. IB Group 4 project, Ferrara, 2026.
 
