# SimTAK for CloudTAK

Training scenarios on the CloudTAK map. Pick one of 36 ready-made scenarios, put it anywhere in the world, turn it to fit the ground, and play it.

**This version is a dry run.** Only the person who starts an exercise sees it, and nothing is sent to a TAK Server: the plugin has no code that can.

## Use

1. Main menu → **SimTAK**.
2. Follow the three steps: pick a scenario, click a place on the map, and turn it with the slider. The map shows where everything starts.
3. **Play**. Pause, resume and stop from the panel or from the bar at the bottom of the map. The timeline shows when each unit appears, gets an order or circles, and which messages are still to come, as lanes or as a list.

The exercise runs on the server, so closing the panel or reloading the page does not end it. It stops when you press Stop, when nobody has CloudTAK open on it for 10 minutes, or after 4 hours. It does not come back by itself after a CloudTAK restart.

## Install

Works with CloudTAK 14.17.0 to the newest version in `package.json` (`maxTested`). The installer refuses any other version and changes nothing.

```
./install.sh ~/CloudTAK
cd ~/CloudTAK && docker compose build api && docker compose up -d api
```

Remove it with `./install.sh ~/CloudTAK --remove` and build again.

## What keeps CloudTAK safe

- The installer only adds SimTAK's own files: `app/plugins/simtak.ts`, `app/simtak/`, `api/stateless/routes/plugin-simtak.ts` and `api/stateless/lib/simtak/`. It changes none of CloudTAK's, so CloudTAK updates are not blocked.
- The plugin uses CloudTAK's plugin interface and none of its internal components. A daily check builds it with the latest CloudTAK release.
- Each exercise runs in its own small process with 96 MB of memory for its data. If it crashes, hangs or runs out of memory, that exercise stops with a message and CloudTAK carries on. The tests do all of these on purpose.
- One exercise per person, five per server.
- No database tables, and the exercise's process gets none of CloudTAK's passwords or keys.

Exercises are kept in memory by one API process. A CloudTAK set up with several API processes is not supported.

Units that drive on roads ask a public OpenStreetMap routing service for the way, so it sees the start and end of each drive. Set `SIM_ROUTE_DRIVING_URL` and `SIM_ROUTE_WALKING_URL` on the `api` service to use your own.

## Develop

`engine/` is copied from [SimTAK](https://github.com/dfndr13/simtak) (`engine/SOURCE` is the commit). After changing it, or `VERSION`, run `npm run build` to write `server/bundle.ts`, then `npm test`. Needs Node 24 or later and nothing to install.

## License

AGPL-3.0, like CloudTAK. The files in `engine/` except `worker.js` are SimTAK's, under the MIT License (`engine/LICENSE`). The look of the panel and timeline is adapted from [TAK Training](https://github.com/jdlee77/taktraining) (MIT). See also `THIRD-PARTY-NOTICES.md`.
