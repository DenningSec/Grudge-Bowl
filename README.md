# Grudge Bowl

An over-the-top arcade football game and mascot fight simulator that runs in your web browser. Pick two of 32 teams, play them against each other with turbo, late hits and team specials, then send the same matchup to the lab and simulate it 1,000 times.

![Arcade football: the Broncos hand off against the Raiders](docs/images/football.jpg)

> **Pre-release.** The game is playable, but still changing. See the [known limits](CHANGELOG.md).

## Play

1. Download **Grudge-Bowl.html** from the newest entry on the [Releases](https://github.com/DenningSec/Grudge-Bowl/releases) page. You can also open [Grudge-Bowl.html](Grudge-Bowl.html) here and click the download button.
2. Double-click the file. It opens in your web browser.

The whole game is in that one file (about 28 MB). `src/index.html` is the source page and does not work on its own.

There is nothing to install, and it works offline. Use a current version of Chrome or Edge on a computer with a graphics card if you can. If it runs slowly, open **Settings** and lower the graphics quality.

## What's in it

- **Arcade football.** 11 on 11, with passes, runs, a playbook, weather, several cameras and instant replay.
- **Weapons lab.** Simulates 1,000 battles between two teams and charts every one of them.
- **Mascot showdown.** Plays those 1,000 battles as a 3D fighting match.
- **Database.** Team history and statistics.

![Mascot showdown: the Broncos and Raiders mascots fighting](docs/images/showdown.jpg)

## Controls

| Key | Action |
|---|---|
| Arrows or WASD | Move |
| Space or J | Snap, pass, spin, dive, swat, or late hit after the whistle |
| Shift or K (hold) | Turbo |
| E | Team special, once per drive |
| C or Tab | Switch defender |
| V | Change camera |
| T (hold, before the snap) | See every route from above |
| R | Replay the last play |
| P or Esc | Pause |

On a phone, drag on the left side to move and use the on-screen buttons.

## Work on the code

The game is plain JavaScript and [three.js](https://threejs.org), with no packages to install. Download the whole repository, then open `src/index.html` in a browser to run it from source.

To build the single-file version, install [Node.js](https://nodejs.org) 18 or later and run:

```sh
node tools/build.js
```

This updates `Grudge-Bowl.html`. Commit it together with your source changes.

| Path | What it holds |
|---|---|
| `Grudge-Bowl.html` | The complete game in one file, built from `src/` |
| `src/game.js`, `src/line.js` | Football rules, plays and blocking |
| `src/sim.js`, `src/show*.js`, `src/cine-*.js` | The battle simulation and the mascot showdown |
| `src/r3d.js`, `src/stadium.js`, `src/players.js`, `src/anim.js` | 3D football: rendering, stadium, players and animation |
| `src/teams.js`, `src/data.js`, `src/db.js` | Teams, statistics and the database page |
| `src/mascots/`, `src/assets-*.js` | Generated model and image data. Do not edit these by hand. |
| `tools/` | Build and release scripts |

## Versioning

Versions look like `MAJOR.MINOR.PATCH`, following [Semantic Versioning](https://semver.org):

- **Major** (4.0.0): a rebuild, or a change that makes it a different game.
- **Minor** (3.2.0): new features or a visible upgrade.
- **Patch** (3.1.1): fixes only.
- **Pre-release** (3.1.0-beta.1): a test version of the number before the dash.

The number lives in one place, the [`VERSION`](VERSION) file. To release:

1. In a pull request, change `VERSION`, add a section with the same number to [`CHANGELOG.md`](CHANGELOG.md), and run `node tools/build.js`.
2. Merge it into `main`. GitHub then builds the game, tags the commit and publishes the release. A number with a dash is marked as a pre-release.

Merging without changing `VERSION` publishes nothing.

## License

Grudge Bowl is released under the [MIT License](LICENSE). The three.js library, the fonts and the base body mesh keep their own licenses, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

This is a parody class project. It is not affiliated with the NFL or any team, and the simulations are fiction, not predictions.
