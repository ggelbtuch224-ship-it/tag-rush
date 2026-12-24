# Tag Rush

## ▶ [PLAY TAG RUSH NOW](https://ggelbtuch224-ship-it.github.io/tag-rush/)

**Game link:** https://ggelbtuch224-ship-it.github.io/tag-rush/

**Also on Netlify:** https://tag-rush1.netlify.app/

**Racing game:** https://superlative-manatee-2b9cc4.netlify.app/

**Detective game (Who's Lying?):** https://inquisitive-tartufo-018fca.netlify.app/


A fast 2D tag game for the browser. Run, jump and tag. Don't be IT when the clock hits zero.

## What's in it

- **4 small maps for 1v1 and 2v2:** Snow Fort, Rooftop Duel, Bouncy Garden and Duel Docks. They fit on about 1½ screens, so you're never far from the chase. Pick **Random** with 4 players or fewer and you get a small map.
- **7 big maps:** Sunny Meadows, Frost Peak (no sliding), Neon City, Pirate Cove, Jungle Temple, Desert Ruins and Sky Station. Each has jump pads, one-way platforms and random teleporters. On **Pirate Cove**, stand on the brass pressure plate on the ship's deck for 1 second: the trapdoors open for 10 seconds and there's a treasure box in the secret cargo hold. You can always jump back out. Going through a teleporter plays a short animation: you get sucked into the portal, fly as a glowing comet, and pop out the other side.
- **3 modes:**
  - **Classic Tag:** whoever is IT when time runs out loses.
  - **Tag-backs:** after you get tagged you have to wait 1 second before you can tag back the person who tagged you.
  - **Knockout:** whoever is IT at the end of each round is out; last one standing wins. Pick how long each round is: 15, 20, 30, 45 or 60 seconds.
  - **Freeze Tag:** two teams with a timer. Red is IT: tag a Blue player and they freeze in place until a Blue teammate touches them. Red wins as soon as every Blue player is frozen; Blue wins if the time runs out first. At least 3 Red vs 4 Blue, and bots fill the empty spots.
- **Powers you choose before the match:** each player picks one of 10 powers and uses it with their POWER key. After each use it recharges.
- **Choose before the game:** on the setup screen (or in the party lobby) pick **⭐ Powers on / 🚫 No powers** and, separately, **🎁 Boxes on / 🚫 No boxes**. Turn both off for a pure tag match.

  | Power | What it does | Recharge |
  |---|---|---|
  | 🪽 Double Jump | Jump again in mid-air: just press JUMP a second time (or the POWER key) | 8s |
  | 🚀 Rocket Leap | Blast straight up | 14s |
  | 💨 Turbo Dash | Huge burst forward | 10s |
  | ⚡ Speed Rush | Super speed for 4s | 16s |
  | 👻 Ghost | Faded for 5s: walk through walls, nobody can tag you (and you can't tag) | Once per game |
  | 🛡️ Shield | Blocks one tag for 5s | 20s |
  | ❄️ Freeze Blast | Freezes nearby rivals | 20s |
  | 🟢 Slime Trap | Sticky trap behind you | 12s |
  | 🐜 Shrink | Tiny for 5s | 16s |
  | ✨ Blink | Teleport | 22s |

  Bots pick powers too and use them at the right moment.
- **12 power-up pickups:** speed, super jump, double jump, feather, shield, ice blast, lightning, tiny, giant, rocket, slime trap and blink. Every player also has a **dash**.
- **Bots** at Easy, Medium, Hard, Extreme and 💀 **Impossible**, with 0–11 bots per match. Bots find their way around every map and don't get stuck going back and forth. Impossible bots are faster than you, team up against the real players and dodge tags with a lightning reflex (it recharges in 4 seconds, so that's your chance). A good player wins about 1 game in 100.
- **Same-device play** for up to 4 players on **one shared screen**. The camera zooms out as players spread apart and zooms back in when they come together.
  - P1: W A D (S = dash, E = power)
  - P2: I J L (K = dash, O = power)
  - P3: arrow keys (Right-Shift = power)
  - P4: T F H (G = dash, Y = power)
  - Every key can be changed under Controls, or in the middle of a game: **pause → ⚙️ Settings** and pick a key set (W A D, I J L, Arrows, T F H) or press any keys you like.

**Secret combo:** hold LEFT + RIGHT + DASH together (A + D + S for player 1), then press JUMP: you get **6 jumps in a row** straight up. Tap JUMP for each one, or just hold it.
- **Online parties** for different devices: one player creates a party, and the others type its 5-letter code. Your own player always moves on your own screen, so a slow or patchy connection can't pull you back or teleport you. If the connection stalls, the other players pause for a moment and then catch up smoothly.
- **Naming guests:** players who are not logged in show a GUEST tag in the party lobby. Only the party host sees a **✏️ Name** button on them and can give them a name, which they keep for the whole party.
- **Accounts with username + password** (no email). They save coins, level, wins and skins.
- **Shop** with 40 skins, 20 hats and 15 trails, from Common to ✨ Legendary and 🌟 Mythic (animated skins like Inferno, Aurora, Holo, Black Hole and Phoenix), plus a **profile** and a **leaderboard**.
- **Admin account:** the admin can't play; logging in opens an admin panel to give or take coins and XP, unlock everything, reset or delete a player, give coins to everyone, and post an announcement on the home screen.
- **Touch controls** on phones and tablets.

## Put it on Netlify

### Option A — drag and drop (fastest)

1. Unzip this folder.
2. Go to https://app.netlify.com/drop and drag the **unzipped `tag-rush` folder** onto the page.
3. Done. The whole game works, including online parties.

One limit: drag-and-drop does not install Netlify Functions. Without them, accounts and the leaderboard are saved **on each device** (in the browser), not in the cloud.

### Option B — full version with cloud accounts and a global leaderboard

Use either way below. The server code in `netlify/functions/api.mjs` turns on automatically. Accounts are stored in Netlify Blobs, which needs no setup and no database.

**With GitHub:**
1. Put this folder in a GitHub repository.
2. In Netlify, choose **Add new site → Import an existing project** and pick the repository.
3. Keep the default settings (they come from `netlify.toml`) and deploy.

**With the Netlify CLI** (needs Node.js installed):

```
cd tag-rush
npm install
npx netlify-cli login
npx netlify-cli deploy --prod
```

When it is live, the home screen no longer says "Accounts are saved on this device". Accounts and the leaderboard are then shared by everyone.

## How coins work

| Action | Coins |
|---|---|
| Staying free (not IT) | +1 every 2 seconds |
| Tagging someone | +5 |
| Freezing someone (Freeze Tag) | +4 |
| Rescuing a teammate (Freeze Tag) | +8 |
| Surviving a Knockout round | +5 |
| Winning | +25 to +45 |
| Daily visit | +100 |
| Every level-up | +50 |

You also earn XP every match. Levels go up as XP grows.

## Playing locally

Open `index.html` in a browser. It works straight from the file.

For online parties, serve the folder instead, for example:

```
python -m http.server
```

Online parties connect the players' browsers directly (WebRTC) through the free public PeerJS service. They don't need any server of your own.
