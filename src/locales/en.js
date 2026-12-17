// English (default). Every key must also exist in pl.js.
export default {
    // context menu (user / stream)
    "menu.exact": "Exact volume",
    "menu.exactHint": "Type a value up to {max}% and press Enter",
    "menu.reset": "Back to {value}%",
    "menu.balance": "Balance",
    "menu.center": "Center",
    "menu.left": "Left {value}%",
    "menu.right": "Right {value}%",

    // list in settings
    "list.title": "Boosted above 200%",
    "list.note": "Discord keeps these people at 200% (also on your other devices); the plugin adds the rest "
        + "on this computer. Changing the volume somewhere else in Discord removes the boost.",
    "list.empty": "Nobody yet. Right-click a user or a stream and drag the volume past 200%.",
    "list.voice": "Voice",
    "list.stream": "Stream",
    "list.reset": "Reset",
    "list.resetAll": "Reset all",
    "list.volumeOf": "Volume of {name}",

    // settings
    "settings.users": "Users and streams",
    "settings.sliderMax": "Volume slider goes up to",
    "settings.sliderMaxNote": "In the user and stream menus. Every 100% above 100% doubles the volume (+6 dB), "
        + "so 400% is 8× louder. In the “Exact volume” field you can type up to {max}%.",
    "settings.showBalance": "Balance slider",
    "settings.showBalanceNote": "Places a person (or a stream) more to the left or right, so in a busy call "
        + "voices are easier to tell apart. Currently has no effect: Discord's voice engine ignores it (to be removed).",
    "settings.soundboard": "Soundboard",
    "settings.soundboardBoost": "Soundboard boost",
    "settings.soundboardBoostNote": "Makes soundboard sounds played by others (and by you) louder on top of "
        + "Discord's “Soundboard volume”, which stops at 100%. Very loud sounds may distort.",
    "settings.output": "Overall volume",
    "settings.outputBoost": "Output boost (experimental)",
    "settings.outputBoostNote": "Extra volume for everything you hear in calls, on top of Discord's output "
        + "volume. Discord's voice engine may cap it – if you hear no difference, leave it at 100%.",
    "settings.general": "General",
    "settings.language": "Language",
    "settings.languageNote": "“Automatic” follows Discord's language (Polish for Polish, English otherwise).",
    "settings.languageAuto": "Automatic (like Discord)",
    "settings.updates": "Updates",
    "settings.checkUpdates": "Check for updates",
    "settings.checkUpdatesNote": "At startup and every few hours the plugin checks GitHub for a new version and "
        + "offers it in a bar at the top of Discord. Nothing is installed until you click “Update”.",
    "settings.checkNow": "Version {version}",
    "settings.checkNowNote": "Check for a new version right now.",
    "settings.checkNowButton": "Check now",

    // updates
    "update.available": "UnlimitedVolume {version} is available.",
    "update.install": "Update",
    "update.installed": "UnlimitedVolume updated to {version}.",
    "update.upToDate": "You have the latest version ({version}).",
    "update.failed": "Couldn't check for updates: {message}",
    "update.installFailed": "Couldn't install the update: {message}",
    "update.invalid": "The downloaded file isn't this plugin.",
    "update.notPublished": "No published version found (HTTP {status}).",

    // console
    "log.startFailed": "Couldn't start",
    "log.noEngine": "Discord's voice engine not found – volumes above 200% won't work.",
    "log.noConnect": "Couldn't watch for new voice connections; boosts apply to calls that were open at startup.",
    "log.noDispatcher": "Discord's dispatcher not found – changing the volume elsewhere won't remove a boost.",
    "log.connectionPatched": "Voice connection patched – boosts are active.",
    "log.reapplyFailed": "Couldn't apply a volume to the voice connection",
    "log.outputFailed": "Couldn't apply the output volume",
    "log.staleOverride": "Boost for {user} ({context}) removed: the volume was changed in Discord while the plugin was off.",
    "log.menuPatched": "Volume menu extended.",
    "log.menuNotFound": "Discord's volume menu item not found – the context menu stays unchanged.",
    "log.menuFailed": "Couldn't extend the volume menu"
};
