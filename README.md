# Harbour Ships

A live, animated map of ships near a harbour. Pick a port, tap a ship, and see its name, type, flag, destination, speed, heading and size. Inspired by [Tiny BLR](https://tiny-blr.notacp.workers.dev/), a live model of Bengaluru airport.

- Ship icons by type (tanker, cargo with containers, passenger, fishing, tug, pleasure craft), sized by real length and turned to their heading
- Smooth movement between reports, wakes and trails
- Animated waves on the sea (drawn only on water, not land)
- Tap a ship to see its route: where it has been (GPS positions), one hour ahead on its course, and a straight line to its destination port when the port is known (about 30 ports recognised)
- 22 harbours built in, plus "Watch this area" for any spot on the map
- Search, type filters, selected-ship card, mobile bottom sheet
- Demo mode (add `?demo` to the address) when no real ships are in range

It is a static website with no backend and no API key.

## Also new

- **Night look** – ships show red and green side lights and a white masthead light at night, the port glows, and a small sky widget shows the sun or moon with sunrise and sunset times. Day, dusk and night fade into each other.
- **Realistic water** – waves are a lit height field: swells line up across the real wind, the sun or moon makes glints on the surface, tall crests get whitecaps, and shallow water near the coast turns turquoise and laps in and out. Strength follows the real wave height.
- **Living scene** – moving ships leave a V-shaped wake with bow waves; tankers, cargo and passenger ships puff funnel smoke that drifts with the real wind; tapping a ship sends out a ripple (and an optional horn); new ships ping onto the map; a radar sweep circles the port after dark and ships blink as it passes; a glitter path of sparkles lies on the water under the moon or low sun; gulls circle busy ports in daylight; soft cloud shadows drift over the sea; and rain, snow, fog or lightning appear when the port really has that weather. The light also sweeps across the map when day turns to dusk or night. Turn effects, radar and the horn on or off under *Tools*.
- Test the weather looks with `?wx=rain`, `?wx=storm`, `?wx=fog`, `?wx=snow` or `?wx=clear` (and `?cloud=0-100`).
- **Clean header** – a slim bar with the port picker plus two buttons: *Conditions* (live status, local time, weather, sun) and *Tools* (watch an area, demo). They open as small dropdowns in the same corner and close on outside tap or `Esc`.
- **Port picker** – searchable list with the local time and a day or night icon for each port.
- **Share links** – the URL remembers the port, selected ship, theme, flat/3D and type filters. Use the *Share* button to copy it.
- **Filters and saved ships** – filter by type or *Moving*, and star ships to keep them at the top of the list.
- **Ship card** – heading compass, speed bar, an arrival estimate, a proximity alert (*Alert within 5 to 50 km*), save and link buttons.
- **Port traffic** – inbound, outbound, passing and idle counts, plus a small chart of ships in range over time.
- **Replay** – scrub back through the last few hours of what this page has seen (the page has to stay open to record).
- **Tour** – an auto-camera that glides from ship to ship.
- **Mobile** – a bottom sheet you drag between small, half and full, and floating map buttons.
- **Install as an app** – manifest, icons and an offline shell (works from https hosting such as GitHub Pages).
- **Keyboard** – `P` ports, `/` search, `3` 3D, `T` theme, `F` follow, `R` replay, `G` tour, `S` share, `?` help.

## New in this version

- **Day / night by port** – the map theme follows the real sun at the selected harbour (Los Angeles at noon is day, Mangaluru at 1 AM is night). Dusk and dawn get a warm look. The header shows local time; the *Theme* button cycles Auto, Day, Night.
- **3D ships** – low-poly tankers, container ships, ferries, tugs, fishing boats and yachts with lighting, shadows and wakes, drawn with three.js over the map. The *3D* button switches back to flat icons. Browsers without WebGL fall back automatically; add `?2d` to the URL to force flat icons.
- **Live weather** – temperature, wind and wave height at the port from Open-Meteo. The animated waves drift with the real wind and grow with wave height.
- **Follow ship** – select a ship and press *Follow this ship* to keep it centred. Dragging the map stops following.
- **Time travel** – add `?time=2026-12-16T20:00:00Z` to preview any moment, handy for checking day vs night.

## Data
- Ships: [Open Waters AIS](https://openwaters.io/ais/), `wss://ais.openwaters.io/v1/stream` (anonymous: 100 sq. degrees, 2 streams, 20 messages a second per address)
- Map: OpenStreetMap (darkened in the page) and OpenSeaMap tiles. OpenStreetMap's free tile server is meant for light use; for heavy traffic use a tile provider with a key or host your own

AIS reaches roughly 40 nautical miles from a receiver. A port with no receiver nearby shows no ships, so coverage varies. Add a receiver with [AIS-catcher](https://www.aiscatcher.org/) to cover your own harbour. Not for navigation.

## Run it
    npm run dev        # then open http://localhost:8000

## Put it online
**GitHub Pages:** push to `main`. In the repository go to Settings, Pages, and set Source to "GitHub Actions". The workflow in `.github/workflows/pages.yml` publishes the site.

**Cloudflare Workers:** `npx wrangler deploy`

## Add a harbour
Add `["id","Name",lat,lon]` to the `HARBOURS` list at the top of `public/app.js`.

## Licence
MIT
