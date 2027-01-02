# Realms of Wickmere

A 3D fantasy adventure game that you play online with your friends. Explore twenty towns and eight islands, train 28 skills, fight bosses, and bring the light back to a village whose lamp went dark.

## Play

The game is online only. To make an account you need a join code from whoever runs the server.

1. Download **[Realms-of-Wickmere.html](https://raw.githubusercontent.com/Pacogod123/The-Lamp-Of-Wikmere/main/Realms-of-Wickmere.html)**. Right-click the link and choose "Save link as".
2. Double-click the file. It opens in your browser. Chrome or Edge on a computer works best.

You only need to download it once. The game fetches new versions by itself, and your character is kept on the game server.

## What's in here

- `Realms-of-Wickmere.html`: the game
- `update/`: the newest version, which every copy of the game checks for
- `source/`: the game's code. `build.py` turns it into the files above
- `source/site/js/art*.js`, `animdata.js`, `propdata.js`: the 3D art, by [Quaternius](https://quaternius.com). Two files, `mobdata.js` and `litedata.js`, are left out here because that art may only be shared inside the finished game. `build.py` needs them
- `source/lib/`: three.js (MIT licence) and the Almendra and Alegreya Sans fonts (Open Font Licence)
- New creature models: see `CREATURES.md` (CC0 and MIT, notices in `licenses/`)
