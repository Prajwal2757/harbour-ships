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
