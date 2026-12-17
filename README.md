# UnlimitedVolume

**English** · [Polski](README.pl.md)

A [BetterDiscord](https://betterdiscord.app) plugin that turns people, streams and soundboard sounds up
past Discord's limits, and lets you place each person more to the left or right.

## Features

- **Users and streams above 200%.** The volume slider in the user and stream menu goes up to 400% (or up to
  1000%, see settings), and a field under it takes an exact value with a reset button.
- **Stays put.** Discord keeps 200% (also synced to your other devices); the plugin adds the rest on this
  computer, so Discord's settings sync can't knock the volume back down, and turning the plugin off
  simply returns to 200%.
- **Soundboard boost.** Makes soundboard sounds louder than Discord's “Soundboard volume” allows (100%).
- **Output boost** (experimental). Extra volume for everything you hear in calls.
- **Balance** *(currently not working)*. A left/right slider per person or stream. Discord's voice engine
  accepts the setting but ignores it, so it has no effect; it will be removed in the next version.
- **List of boosted people** in the plugin settings, with editing and reset.
- English and Polish (follows Discord's language), updates from GitHub Releases (only after you click
  “Update”).

How loud is it? Discord's scale is logarithmic above 100%: every +100% doubles the volume (+6 dB).
200% = ×2, 300% = ×4, 400% = ×8. Very high values mostly add distortion.

## Installation

1. Download `UnlimitedVolume.plugin.js` from the [latest release](https://github.com/michalekjarmark/UnlimitedVolume/releases/latest).
2. Put it in BetterDiscord's plugin folder (*Settings → BetterDiscord → Plugins → Open Plugins Folder*)
   and enable the plugin.
3. Right-click someone in a voice channel (or a stream) and drag the volume past 200%.

## How it works

- Discord's own volume action stores the value, syncs it to your account and calls
  `setLocalVolume(user, volume)` on every voice connection. Values above 200% used to get reset by that sync.
- The plugin sets Discord to 200% and remembers the real value itself. It patches the voice connection's
  `setLocalVolume`, so the native voice engine gets the boosted value no matter who calls it (a new call,
  settings sync, reconnect).
- Soundboard sounds from others are played by the voice engine with a volume capped at 1, so the plugin
  boosts the samples themselves (with clipping at full scale).
- If you change someone's volume somewhere else in Discord, the plugin's boost for that person is removed.

Discord's modules are found with `BdApi.Webpack` (by store names and code fragments), never by module IDs,
which change with every client update.

## Status

| Part | State |
| --- | --- |
| Logic (volume scale, overrides, connection patch, soundboard, output, balance) | tested without Discord (`npm test`) |
| In the Discord client | new, to be tested |

## Building

Requires [Node.js](https://nodejs.org) 18+.

```sh
npm install
npm run build           # -> dist/UnlimitedVolume.plugin.js
npm run install-plugin  # build + copy to %APPDATA%\BetterDiscord\plugins
npm run dev             # the same on every change in src/
npm test                # logic tests (no Discord needed)
```

BetterDiscord reloads the plugin by itself when the file changes. Use the `BD_PLUGINS_DIR` environment
variable for a different plugin folder.

## Releasing a new version

1. Bump the version: `npm version 0.2.0 --no-git-tag-version`.
2. Commit and push.
3. `git tag v0.2.0 && git push origin v0.2.0` – GitHub Actions (`.github/workflows/release.yml`) checks that
   the tag matches `package.json`, runs the tests, builds the plugin and publishes a release with
   `UnlimitedVolume.plugin.js`, which the plugin's updater downloads.

## Structure

```
scripts/build.mjs        esbuild: src/ -> a single .plugin.js file with BD's metadata header
src/index.jsx            plugin class: start / stop / getSettingsPanel
src/discord.js           the ONLY place that knows Discord's modules
src/volume.js            Discord's volume scale, balance, sample boost (pure functions)
src/overrides.js         volumes above 200% saved by the plugin
src/controller.js        voice connection patch, soundboard and output boost, balance
src/ui/menu.jsx          the user/stream menu: longer slider, exact value, balance
src/ui/SettingsPanel.jsx settings and the list of boosted people
src/updater.js           updates from GitHub Releases
src/i18n.js, locales/    translations (en – default, pl)
test/                    tests without Discord (stubs in test/stubs/)
```

Code comments are in Polish.

## Credits

Inspired by [BetterVolume](https://github.com/Zerthox/BetterDiscord-Plugins) by Zerthox (MIT). This plugin
is written from scratch and takes a different approach to keeping volumes above 200%.

## License

[MIT](LICENSE)
