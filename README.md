# SimTAK for CloudTAK

Training scenarios on the CloudTAK map. Pick one of 37 ready-made scenarios or make your own, put it anywhere in the world, turn it to fit the ground, and play it.

**A dry run unless you say otherwise.** Only the person who starts an exercise sees it, and nothing is sent to TAK. To show it to trainees, [send it to a training channel](#send-it-to-a-training-channel).

**Minimum CloudTAK: v14.17.0**. Built and verified against v14.17.0 and v14.17.4. No upper limit: newer versions are expected to work, and a daily check builds SimTAK with the latest one.

![An exercise playing: units on the map, messages in the panel, and the timeline along the bottom](docs/playing.png)

## Credits

The look of SimTAK (the panel, the step-by-step setup and the timeline) is adapted from **[TAK Training](https://github.com/jdlee77/taktraining)** by Jon Lee, and so is part of the code that routes units along roads. Thank you. TAK Training is under the MIT License; its full text is in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Features

- **For trainees**: send an exercise to one training channel, and everyone in it sees the units, fires and floods in their TAK app.
- **37 ready-made scenarios**: flood rescue, coastal storm, windstorm and the Christmas story, with radio messages. They work anywhere in the world.
- **Your own scenarios**: make one from nothing, or change a ready-made one as much as you like.
- **911 alerts**: any unit can press its emergency button, when you say so or at a planned time.
- **Scenes**: the parts of the story, with what to watch for. The map goes to each one.
- **Jump to a moment**: go straight to any time, ahead or back, from the timeline.
- **Lost link**: a drone flies home, holds and then flies home, or goes silent; other units lose contact. Live or planned.
- **Typed orders** while it plays: headings, turns, heights and speeds, like "turn left 270, climb 1500".
- **Speed**: play at 1×, 2×, 5× or 10×.
- **Place and turn**: click the map where it should happen and turn it to fit the ground.
- **Move anything**: drag a flood to the river, or press **Just go with it** and play.
- **Staging spots**: finds airports, helipads, parking lots and stations for units to start from, and real water for floods.
- **Icons**: sheep, camels, fire trucks, police badges and more, each in the color of its unit. Choose another one for anything on the map.
- **Edit**: rename anything on the map, and change the type and heights of any aircraft. Messages use the new names of units.
- **Heights**: in the unit list, on the map and as a chart of what is flown and planned.
- **Too-close warnings**: two aircraft near each other turn red. You set the limits.
- **Timeline**: what happens when, per unit, as a chart or a list.
- **Works on a phone**, with everything in one panel.
- **Safe to run**: a dry run unless you choose a training channel, in its own process, so it cannot stop CloudTAK.

## Use

1. Main menu → **SimTAK**.
2. **Scenario**: pick one of the cards. They come in four groups: flood rescue, coastal storm, windstorm and Christmas. **Custom** has the ones you made.
3. **Place**: click the map where the middle of the exercise should be. The map shows where everything starts.
4. **Turn**: use the slider to fit it to the ground. If it looks right, press **Just go with it** and it plays.
5. **Adjust** (if you want): move anything that landed in an odd place, like rising water in the middle of a field. Drag it on the map, or click it, or its name in the list, and then click where it should be. **Put all back** undoes it. Then press **Play**.

**Find staging spots** in the same step puts units that start on the ground at likely places, and rising water on a river or stream:

| Unit | Starts from |
|---|---|
| Planes | an airport |
| Helicopters | a helipad or airport, or else a hospital |
| Drones | a parking lot, fire station or police station near where they work |
| Fire trucks and ambulances | a fire station |
| Police cars | a police station |
| Search teams and other vehicles | a parking lot, fire station or police station |

The list says what was found and how far away it is; **Other** tries the next place. Places inside a flood or fire are skipped. Units already flying, storm surge and whatever you moved yourself are left alone, and so is anything with no suitable place nearby. These are only likely places: the map does not know about wires, traffic, or whether you may use them. Finding a river for a flood also takes along the incidents in the water. Units stay on their spots when you move or turn the scenario.

![Staging spots found, with how far away they are](docs/staging.png)

Everything moves by itself. When something else is in the same spot, like smoke on a fire, the list says so. To move it all at once, drag the white **Whole scenario** marker: the fires, floods and incidents go along, but the units stay where they are. Put those where you want them, or press **Find staging spots**. Units keep their orders, so a helicopter sent to a fire still finds it after you move the fire. They fly or drive at their normal speed, so if you move something far away they may not get there before the scenario ends. Things cannot be moved while it plays: press **Stop**, and you are back at this step with everything where you put it. If the page was reloaded while it played, you start again from the first step instead.

While it plays:

- The panel has tabs for the messages so far and for the units with their speed. **Zoom** shows the whole exercise.
- The newest message pops up at the bottom of the map for ten seconds.
- The timeline has a lane for each unit: the bar starts when the unit appears, stripes mean it is circling or flying a pattern, and a white line is a new order. Yellow flags are events on the map, and dots are messages, grey until they are sent. **List** shows the same as text. The arrow hides it.
- Pause, resume and stop from the panel or from the bar at the bottom of the map.

On a phone or in a window under 1360 pixels wide, the timeline is a tab in the panel.

**Speed** plays it at 1×, 2×, 5× or 10×. Units fly the same paths, only sooner. To go straight to a time, see [Jump to a moment](#jump-to-a-moment).

![Picking a scenario](docs/pick.png)

The exercise runs on the server, so closing the panel or reloading the page does not end it. It stops when you press Stop, when nobody has CloudTAK open on it for 10 minutes, or after 4 hours. It does not come back by itself after a CloudTAK restart.

### Send it to a training channel

1. Make a channel (group) for training on your TAK Server and put the people who train in it, yourself too. Its name has to contain Simulation, SimTAK, Training or Exercise, so an exercise cannot go to a working channel by mistake.
2. Switch the channel on in CloudTAK.
3. In the last step, under **Who sees it**, press **A training channel**, pick it, type its name to confirm, and press **Play**.

Everyone in the channel sees the units, fires, floods, restricted areas and incidents. Units and markers go out with their icon and color; an app that does not have that icon set shows its own symbol for the type. Names start with **EX** and the remarks say **EXERCISE, not real**. The panel and the bar show a red **LIVE** badge.

> **New in 0.11.0, please test with care.** Sending has been tested against a stand-in TAK Server, not a real one yet. For your first live run:
>
> - Pick a TAK Server, or a time, where a stray marker would not matter.
> - Have someone who is **not** in the training channel watch the map, and make sure they see nothing.
> - Press **Stop** and check that everything is gone for everyone.
>
> Please [open an issue](https://github.com/dfndr13/cloudtak-plugin-simtak/issues) with what you saw and your TAK Server version. **Only me** sends nothing to TAK.

- It is sent as you, over your own TAK connection, and addressed to that channel only. If you leave the channel or switch it off, sending stops and the panel says so.
- Messages, lines and 911 alerts are not sent: they stay on your screen.
- A unit that loses contact stops sending, so it goes stale on trainees' maps after two minutes.
- **Stop** deletes everything that was sent, and so does the end of an exercise nobody is watching. If CloudTAK itself stops, everything goes stale within two minutes.
- Trainees can have other channels on as well. What they send themselves goes to all the channels they have on, as always.
- TAK Server keeps what was sent in its history, like any other track.

### 911 alerts

In the **Units** list, press **911** on a unit and choose: 911 alert, Ring the bell or In contact. The unit turns red on the map and in the list, the message pops up, and the timeline marks it. **Cancel** ends it.

To plan one, press **Edit** on a unit in the Adjust step, then **Add a 911 alert**, and say when it starts and ends. Without an end it stays on until the scenario is over.

Only you see alerts. They are not sent to TAK, also not to a training channel.

![A 911 alert while it plays](docs/alert.png)

### Scenes

Some scenarios are split into scenes. The cards say how many: Flood rescue 8, Coastal storm 10, Windstorm 3 and The night in Bethlehem have them, and your own can too.

- While it plays, a card shows the scene you are in and what to watch for. The arrows go to the scene before or after, like [a jump](#jump-to-a-moment).
- The map goes to what the scene is about, and again when that leaves the picture. Move the map yourself and it stops; **Follow** starts it again.
- In the timeline, **Lanes** has a row of scenes and **List** shows their notes. Click one to jump there.

Scenes are only for you. They change nothing in the exercise, and are never sent to a training channel.

### The night in Bethlehem

The Christmas story from Luke 2 and Matthew 2, in 14 scenes and 24 minutes. In the **Place** step, **Put it in Bethlehem** sets it in the real town. It is told faster than life, so people walk at the speed of a car, and Jerusalem is drawn closer than it is.

### Trainer sheet

Pick a scenario and press **Trainer sheet**, or the clipboard at the top of the panel, also while it plays. It lists every scene, message, alert and new marker with its time, all units, and room for notes. Names, types and alerts you changed in the Adjust step are on it. **Print** also saves it as a PDF. It works for ready-made and custom scenarios, and nothing is sent anywhere.

### Loop, or start at a time

In the **Adjust** step, or under **Just go with it**:

- **Start again each time it ends** plays it over and over, for a display screen or a training table. The end stays on the map for 10 seconds. **Loop** switches it on and off while it plays. It goes on as long as CloudTAK is open on it.
- **At a time** starts it by itself, up to a day ahead. You can close CloudTAK, but open it within 10 minutes after the start, or the exercise stops. Until then you can start it now or cancel it. A restart of CloudTAK clears it.

Both are for **Only me**: an exercise in a training channel is always started by a person.

### Jump to a moment

While it plays, open the timeline (**Timeline** tab on a phone, the bar at the bottom on a computer).

- In **List**, press the time of anything (a message, a unit, an alert) to jump there.
- In **Lanes**, click the time ruler at the top to jump to that time.

Going ahead plays the part in between at once: units, fires and messages end up where they would have been. Vehicles that set off by road in between wait for their route, so a jump past many of them can take a few seconds. Going back starts the exercise over and jumps from the start, so orders you gave by hand are gone. Paused stays paused.

### Lost link and typed orders

While it plays, press **Order** on a unit in the **Units** list.

- **Lost link** (drones): **flies home**, **holds 1 min, then home**, or **goes silent**. A drone with lost link cannot be steered until you press **Restore link**; then it goes back to what it was doing. **Goes silent** means it keeps going but sends nothing, so it fades from trainees' maps. Other units can only lose contact, which works the same way.
- **Type an order** for an aircraft and press **Send**. It understands:

| Typed | Does |
|---|---|
| `heading 270` or `270` | flies heading 270, turning the shortest way |
| `turn left 270`, `turn right to 090` | turns that way onto the heading |
| `turn left 30 degrees`, `right by 45` | turns by that much |
| `climb 1500`, `descend to 400` | changes height, in feet |
| `speed 120 mph`, `90 knots` | changes speed while it flies a heading |
| `lost link`, `lost link, hold`, `go silent`, `restore` | the same as the buttons |

Put several in one line: `turn left 270, climb 1500, speed 120 mph` or `heading 360 at 90 knots`. It flies the heading until it gets another order.

To plan a lost link, press **Edit** on a unit in the Adjust step (or open it in a custom scenario), then **Add an alert or lost link**, and pick when it starts and ends.

### Make your own scenario

**Custom** → **New scenario**. Give it a name and say how long it lasts.

- **Add** a unit, fire, flood, restricted area or incident, then click the map where it goes. Drag it to move it.
- The list shows each unit's height, with every climb and descent, its speed and its planned alerts, highest aircraft first.
- Press something in the list, or on the map, to change it: its name, its icon, when it appears, and for fires and floods how big they get and how fast.
- **Orders** tell a unit what to do and when. Aircraft can fly to a place, circle, search an area, go back and forth, fly a heading, and climb or descend. Vehicles, people and animals go by road, or straight there, and can go back and forth like a guard on a round. Any unit can stop, change side or leave the map. For a flight the panel says about when it gets there.
- **Messages** have a time, who says it, and what is said.
- **Save and play** takes you to the Adjust step with everything where you put it. **Save** only keeps it.

Times are minutes:seconds from the start, so `2:30` is two and a half minutes in.

To change a ready-made scenario beyond names and places, put it on the map and press **Make it my own** in the Adjust step. You get a copy with everything you moved and renamed, and the ready-made one stays as it was.

Your scenarios are kept in this browser, on this computer. Clearing the browser's data removes them, so **Download** the ones you want to keep. **Open a file** brings one back, also on another computer. Something you were still making comes back after reloading the page.

Under **Scenes**, press **Add a scene** to split it into parts: when it starts, a title, what to watch for, and what the map should show. With nothing ticked the map shows everything.

A scenario can have 60 units, 60 other things on the map, 200 messages and 40 scenes, and last up to 4 hours.

![Making a scenario](docs/build.png)

### Change names, types, icons and heights

![Giving a marker another name](docs/rename.png)

![Changing a unit's name, type and height](docs/edit.png)

**Edit** next to anything in the Adjust step changes its name. Floods, fires and incidents get the new name on the map and in the timeline; messages keep the words they were written with, so one may still say "the flooded substation". For a unit, Edit changes:

- **Name**: also in the messages and labels on the map. Every unit needs its own name.
- **Type**: an aircraft can become any other aircraft, a vehicle any other vehicle. It then moves at the normal speed of that type, so it may arrive earlier or later than the messages say.
- **Icon**: press **Change** and pick one of 57. **The usual one** goes back to the icon of its type. Fires, floods, areas and incidents have an icon to choose too.
- **Heights** of an aircraft: where it starts, and where each order to climb or descend takes it. Give aircraft that stay on the ground a height to have them in the air from the start.

Messages that say a height or a kind of aircraft ("at two-five-zero", "the helicopter") are not rewritten. The changes are for this exercise only: they stay after Stop, and go when you pick another scenario or reload the page.

### Heights and spacing

The **Units** list shows how high each aircraft is above the ground, highest first, and where it is climbing or descending to. The map shows the height behind the name. **Heights** in the timeline is a chart of the whole exercise: solid is flown, dotted is planned.

When two aircraft are within 500 ft of each other sideways and within 100 ft in height, both turn red on the map and in the list, and the time is marked in the timeline. Change the two numbers at the bottom of the Units list. Aircraft at ground level are not checked. This is for training, not for separating real aircraft.

## Install

You need shell access to the CloudTAK server. Replace `/path/to/CloudTAK` with your CloudTAK folder.

```bash
git clone https://github.com/dfndr13/cloudtak-plugin-simtak.git
bash cloudtak-plugin-simtak/install.sh /path/to/CloudTAK
cd /path/to/CloudTAK && docker compose up -d --build api
```

The last step rebuilds CloudTAK. Then use **Settings → Refresh App** in CloudTAK, and **SimTAK** is in the menu. On a CloudTAK older than the minimum the installer stops and changes nothing.

- **Update SimTAK:** run `git pull` in the plugin folder, then the last two commands again.
- **Update CloudTAK:** nothing special, SimTAK stays in place.
- **Uninstall:** run `bash install.sh --remove /path/to/CloudTAK` from the plugin folder, then rebuild.

## TAK Portal Marketplace

### Configuration required

No additional configuration required. To show exercises to trainees, make a training channel on your TAK Server (see [Send it to a training channel](#send-it-to-a-training-channel)). The browser only talks to CloudTAK, so there is nothing to add to the Content-Security-Policy or the Plugin Proxy. The CloudTAK server needs outbound HTTPS for road routes, staging spots and ground heights (see below).

### Catalog entry

```json
{
  "id": "simtak",
  "name": "SimTAK",
  "description": "Training scenarios on the CloudTAK map: 37 ready-made exercises or your own, placed anywhere in the world. Only you see them, or everyone in a training channel.",
  "repo": "https://github.com/dfndr13/cloudtak-plugin-simtak.git",
  "ref": "main",
  "added": "2026-12-18",
  "maintainer": "dfndr13",
  "web": { "source": "plugin", "dest": "simtak" },
  "routes": { "source": "server" },
  "exclude": ["**/*.md"],
  "detectAliases": ["cloudtak-plugin-simtak", "simtak.ts"],
  "detect": ["app/plugins/simtak.ts"]
}
```

TAK Portal reads the version and the minimum CloudTAK version from `package.json`, and installs with `install.sh`.

## What it asks from outside

**Find staging spots** reads map tiles around the scenario from OpenFreeMap (OpenStreetMap data), so that service sees roughly where the exercise is. Nothing is asked until you press it. Set `SIMTAK_TILES_URL` on the `api` service to use your own vector tiles in the OpenMapTiles layout. Airports and helipads come from a list in the plugin, so those work without internet.

Units that drive on roads ask a public OpenStreetMap routing service for the way, so it sees the start and end of each drive. Set `SIM_ROUTE_DRIVING_URL` and `SIM_ROUTE_WALKING_URL` on the `api` service to use your own.

An exercise sent to a training channel needs the height of the ground under it. Those heights come from Open-Meteo, for cells of about 1 km, so it sees roughly where the exercise is. Set `SIM_ELEVATION_URL` on the `api` service to use your own service with the same answers. Without an answer, heights are sent as unknown. A dry run asks nothing.

## What keeps CloudTAK safe

- The installer only adds SimTAK's own files: `app/plugins/simtak.ts`, `app/plugins/simtak/`, `app/simtak/`, `api/stateless/routes/plugin-simtak.ts` and `api/stateless/lib/simtak/`. It changes none of CloudTAK's, so CloudTAK updates are not blocked.
- The plugin uses CloudTAK's plugin interface and none of its internal components. A daily check builds it with the latest CloudTAK release.
- Each exercise runs in its own small process with 96 MB of memory for its data. If it crashes, hangs or runs out of memory, that exercise stops with a message and CloudTAK carries on. The tests do all of these on purpose.
- One exercise per person, five per server. One that waits for its start time runs no process; at most 20 wait.
- An exercise nobody looks at stops after 10 minutes, also a loop.
- Own scenarios are checked by the server each time and never kept there.
- Nothing is sent to TAK unless the person chose a training channel and typed its name. The server checks both again.
- No database tables, and the exercise's process gets none of CloudTAK's passwords or keys.

Exercises are kept in memory by one API process. A CloudTAK set up with several API processes is not supported.

## Develop

`engine/` is copied from [SimTAK](https://github.com/dfndr13/simtak) (`engine/SOURCE` is the commit). After changing it, `VERSION` or `scripts/build.mjs`, run `npm run build` to write `server/bundle.ts` (the engine, the scenarios and their timelines), then `npm test`. Needs Node 24 or later and nothing to install.

## License

AGPL-3.0, like CloudTAK. The files in `engine/` except `worker.js`, `clock.js`, `adjust.js` and `spacing.js` are SimTAK's, under the MIT License (`engine/LICENSE`). What is adapted from TAK Training is listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
