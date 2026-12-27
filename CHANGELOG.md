# Changelog

## 0.13.0

- **Icons instead of dots.** People, animals, riders and emergency vehicles are shown with a picture: a sheep, a camel, a fire truck, a police badge. Fires, incidents and other markers have one too. You see them while you put a scenario on the map, while it plays and in the lists.
- **Choose an icon** for any unit or marker, in the **Adjust** step and in **Custom** scenarios. There are 57 to choose from. Something that becomes another type gets the icon of that type.
- Every ready-made scenario uses them: The night in Bethlehem has its flocks, donkey, camels, stable and star.
- In a training channel the icon and its color go along, so TAK apps with the same icon sets show it. Others show their own symbol for that type.
- The pictures come from icon sets CloudTAK comes with. If your CloudTAK does not have them, units are badges with letters as before.
- Aircraft and military units keep their military symbols, unless you choose an icon.

## 0.12.0

- **Scenes.** A scenario can be split into parts of the story, each with a title and a short note on what to watch for or ask. While it plays, a card shows the scene you are in, and the arrows go to the one before or after.
- **The map follows the story.** It goes to the units and places each scene is about, wherever the scenario was put. Moving the map yourself stops it; **Follow** starts it again.
- Scenes are in the timeline too: a row in **Lanes** and entries in **List**. Click one to jump there.
- **New scenario: The night in Bethlehem.** The Christmas story in 14 scenes, from the full town to the road to Egypt. **Put it in Bethlehem** in the Place step sets it in the real town, or put it anywhere else.
- **Trainer sheet**: the whole plan of any scenario to read or print, made by itself. Scene by scene: when, who says what, what appears and what to watch for, with room for notes.
- **Start again each time it ends**: a loop for a display screen or a training table. Switch it on before or while it plays; the end stays on the map for 10 seconds.
- **Start at a time**: set a time up to a day ahead and it starts by itself, also with CloudTAK closed.
- A loop and a start time are for a dry run only: nothing goes to a channel by itself.
- Fixed: on screens under about 1500 pixels wide, buttons in the bar at the bottom were squashed, and under 1360 it ran over the panel.
- **Go back and forth**: a new order for custom scenarios. A unit goes to a place and back again and again, like a guard on a round.
- New unit types: Person or group, Animals and Rider.
- Three other ready-made scenarios have scenes: Flood rescue 8, Coastal storm 10 and Windstorm 3.
- **Custom** scenarios can have up to 40 scenes, and a copy of a ready-made one keeps its scenes. Scenarios saved or downloaded before this version still open.
- Scenes are for the person running the exercise. They change nothing in it and are never sent to a channel.

## 0.11.1

- Fixed: CloudTAK v14.21.1 and newer did not start with SimTAK installed. CloudTAK now needs every route to say who may use it, and stops if one does not. Every SimTAK route now says so. Install this version before you rebuild on CloudTAK v14.21.1 or newer.
- The daily build check also loads the routes the way newer CloudTAK does and calls each one without a login (`scripts/routes.mjs`).

## 0.11.0

- **Send an exercise to a training channel.** Before you press Play, choose **Only me** (as before, and still the default) or **A training channel**. Everyone in that channel then sees the units, fires, floods and incidents, in CloudTAK, ATAK and other TAK apps.
- It goes to that one channel only, sent as you, over your own TAK connection. No extra user or certificate is needed.
- Only channels you are in, have switched on, and whose name contains Simulation, SimTAK, Training or Exercise can be chosen, and you type the name to confirm.
- Every name starts with EX and every item says EXERCISE, not real. **Stop** deletes everything that was sent.
- Messages, lines and 911 alerts still stay on your own screen.
- New route `GET /simtak/channels`; `POST /simtak/exercise` takes an optional `live`.

## 0.10.1

- The installer works with CloudTAK v14.17.0 and any newer version. Before, it refused versions newer than the last one listed. A daily check still builds SimTAK with the latest CloudTAK.
- Uninstalling from TAK Portal works: the installer takes `--remove` before or after the folder.
- TAK Portal shows which version is installed.
- README: full install, update and uninstall steps, and a TAK Portal section.

## 0.10.0

- **Jump to a moment** while it plays: press a time in the timeline's **List**, or click the time ruler above the lanes. Ahead, the part in between plays at once, so everything is where it would be. Back, it starts over and jumps from the start; orders given by hand are gone.
- Paused stays paused after a jump, and the speed stays the same.
- New route `POST /simtak/jump`.
- Fixed: a unit flying heading 000 (north) showed no heading, and a height target of 0 ft (landing) was not shown.

## 0.9.0

- **Lost link** while it plays: press **Order** on a drone and choose whether it flies home, holds a minute and then flies home, or goes silent. Other units can lose contact. **Restore link** brings it back to work. The map, the Units list and the timeline show it.
- **Orders by typing**, for aircraft while it plays: "heading 270", "turn left 30 degrees", "turn right 090", "climb 1500", "speed 120 mph", or several at once like "turn left 270, climb 1500".
- Plan a lost link ahead, with a start and an end, next to the 911 alerts. Works for ready-made and custom scenarios.
- New order in custom scenarios: **Fly a heading**, until the next order.

## 0.8.2

- The Custom list shows each unit's height (with every climb and descent), speed and planned alerts, highest aircraft first, like the Units list while it plays.

## 0.8.1

- The tab with your own scenarios is now called **Custom** (was Mine).

## 0.8.0

- **Make your own scenario**: add aircraft, vehicles, fires, floods, restricted areas and incidents on the map, give units orders, and write the messages. Start from nothing, or make any ready-made scenario your own.
- Your scenarios are kept in your browser. Download one as a file to keep it safe or to give it to someone.
- **911 alerts**: press 911 on any unit while it plays, or plan when it goes off. Also Ring the bell and In contact.
- **Speed**: play at 1×, 2×, 5× or 10×. Units fly the same paths at any speed.
- Staging spots for ambulances, brush trucks, police cars and search teams.
- Fixed: an Engineer and a Fire Engine in the same scenario took each other's place.

## 0.7.0

- Everything on the map moves by itself. A flood or fire no longer takes along what is in it.
- Drag **Whole scenario**, the white marker in the middle, to move it all at once except the units. Aircraft and vehicles stay where they are until you move them or find staging spots.
- Units you placed also stay where they are when you turn the scenario.
- The list says when things are in the same spot, like smoke on a fire.
- Installs on CloudTAK 14.17.4.

## 0.6.0

- **Edit** also changes the name of everything else on the map, like "Residents stranded (rooftop)".
- The list says when moving a flood or fire takes other things along.

## 0.5.0

- **Edit** a unit before you play: its name, its type and its heights. Messages and map labels use the new name, and another type flies at its own speed.
- Aircraft that flew at 0 ft in seven scenarios now have a height.
- New menu icon: a drone.
- The map is cleared when you close the panel during setup, or stop an exercise while the panel is closed. Before, the scenario stayed on the map.

## 0.4.0

- Heights: in the Units list (highest first), on the map and as a chart in the timeline, with what is planned ahead.
- A warning when two aircraft come too close: within 500 ft sideways and 100 ft in height, or whatever you set.
- Fixed: a helicopter that had arrived stopped climbing after the first 33 ft.
- Fixed: the clock went back to the start when a scenario was done.

## 0.3.0

- **Find staging spots**: planes start from airports, helicopters from helipads, drones from parking lots or stations, and rising water goes to a river. **Other** tries the next place.

## 0.2.0

- Move anything before you play: drag it, or click it and then click where it should be. What is in a flood or fire moves along, and units go to the new place.
- **Just go with it** plays the scenario as it landed.
- After Stop you are back where you can move things and play again.

## 0.1.0

First version. Dry run only: nothing is sent to a TAK Server.

- 36 ready-made scenarios, set up in three steps: scenario, place, turn.
- Play, pause, resume and stop, from the panel or the bar at the bottom of the map.
- Timeline with a lane per unit or as a list, message pop-ups, and tabs for messages and units.
- Works on a phone.
- Each exercise runs in its own small process, so a problem in one cannot stop CloudTAK.
- The look is adapted from TAK Training.
