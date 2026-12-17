// Polski. Każdy klucz musi być też w en.js.
export default {
    // menu kontekstowe (użytkownik / stream)
    "menu.exact": "Dokładna głośność",
    "menu.exactHint": "Wpisz wartość do {max}% i naciśnij Enter",
    "menu.reset": "Wróć do {value}%",
    "menu.balance": "Balans",
    "menu.center": "Środek",
    "menu.left": "Lewo {value}%",
    "menu.right": "Prawo {value}%",

    // lista w ustawieniach
    "list.title": "Podgłośnione ponad 200%",
    "list.note": "Discord trzyma te osoby na 200% (także na innych Twoich urządzeniach), a resztę dokłada "
        + "plugin na tym komputerze. Zmiana głośności w innym miejscu Discorda usuwa podgłośnienie.",
    "list.empty": "Na razie nikt. Kliknij prawym przyciskiem osobę albo stream i przesuń głośność ponad 200%.",
    "list.voice": "Głos",
    "list.stream": "Stream",
    "list.reset": "Resetuj",
    "list.resetAll": "Resetuj wszystkie",
    "list.volumeOf": "Głośność: {name}",

    // ustawienia
    "settings.users": "Osoby i streamy",
    "settings.sliderMax": "Suwak głośności sięga do",
    "settings.sliderMaxNote": "W menu osoby i streamu. Każde 100% powyżej 100% podwaja głośność (+6 dB), "
        + "więc 400% to 8× głośniej. W polu „Dokładna głośność” można wpisać do {max}%.",
    "settings.showBalance": "Suwak balansu",
    "settings.showBalanceNote": "Przesuwa osobę (albo stream) bardziej w lewo lub w prawo, żeby w tłocznej "
        + "rozmowie łatwiej było rozróżnić głosy. Obecnie nie działa: silnik głosu Discorda to ignoruje (do usunięcia).",
    "settings.soundboard": "Soundboard",
    "settings.soundboardBoost": "Wzmocnienie soundboardu",
    "settings.soundboardBoostNote": "Podgłaśnia dźwięki z soundboardu puszczane przez innych (i przez Ciebie) "
        + "ponad „Głośność soundboardu” Discorda, która kończy się na 100%. Bardzo głośne dźwięki mogą się przesterować.",
    "settings.output": "Głośność ogólna",
    "settings.outputBoost": "Wzmocnienie wyjścia (eksperymentalne)",
    "settings.outputBoostNote": "Dodatkowa głośność wszystkiego, co słyszysz w rozmowach, ponad głośność wyjścia "
        + "Discorda. Silnik głosu Discorda może to ograniczać – jeśli nie słychać różnicy, zostaw 100%.",
    "settings.general": "Ogólne",
    "settings.language": "Język",
    "settings.languageNote": "„Automatycznie” = jak język Discorda (polski dla polskiego, w innych przypadkach angielski).",
    "settings.languageAuto": "Automatycznie (jak Discord)",
    "settings.updates": "Aktualizacje",
    "settings.checkUpdates": "Sprawdzaj aktualizacje",
    "settings.checkUpdatesNote": "Przy starcie i co kilka godzin plugin sprawdza na GitHubie, czy jest nowa wersja, "
        + "i proponuje ją paskiem u góry Discorda. Nic się nie instaluje bez kliknięcia „Aktualizuj”.",
    "settings.checkNow": "Wersja {version}",
    "settings.checkNowNote": "Sprawdź od razu, czy jest nowa wersja.",
    "settings.checkNowButton": "Sprawdź teraz",

    // aktualizacje
    "update.available": "Dostępna jest nowa wersja UnlimitedVolume: {version}.",
    "update.install": "Aktualizuj",
    "update.installed": "Zaktualizowano UnlimitedVolume do wersji {version}.",
    "update.upToDate": "Masz najnowszą wersję ({version}).",
    "update.failed": "Nie udało się sprawdzić aktualizacji: {message}",
    "update.installFailed": "Nie udało się zainstalować aktualizacji: {message}",
    "update.invalid": "Pobrany plik to nie ten plugin.",
    "update.notPublished": "Nie znaleziono opublikowanej wersji (HTTP {status}).",

    // konsola
    "log.startFailed": "Nie udało się uruchomić",
    "log.noEngine": "Nie znaleziono silnika głosu Discorda – głośność ponad 200% nie zadziała.",
    "log.noConnect": "Nie da się śledzić nowych połączeń głosowych; podgłośnienia działają w rozmowach otwartych przy starcie.",
    "log.noDispatcher": "Nie znaleziono dyspozytora Discorda – zmiana głośności gdzie indziej nie usunie podgłośnienia.",
    "log.connectionPatched": "Połączenie głosowe załatane – podgłośnienia działają.",
    "log.reapplyFailed": "Nie udało się ustawić głośności w połączeniu głosowym",
    "log.outputFailed": "Nie udało się ustawić głośności wyjścia",
    "log.staleOverride": "Usunięto podgłośnienie {user} ({context}): głośność zmieniono w Discordzie, gdy plugin był wyłączony.",
    "log.menuPatched": "Menu głośności rozszerzone.",
    "log.menuNotFound": "Nie znaleziono pozycji głośności w menu Discorda – menu zostaje bez zmian.",
    "log.menuFailed": "Nie udało się rozszerzyć menu głośności"
};
