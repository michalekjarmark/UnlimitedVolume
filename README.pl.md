# UnlimitedVolume

[English](README.md) · **Polski**

Plugin do [BetterDiscord](https://betterdiscord.app), który podgłaśnia osoby, streamy i dźwięki z soundboardu
ponad limity Discorda i pozwala ustawić każdą osobę bardziej w lewo albo w prawo.

## Funkcje

- **Osoby i streamy ponad 200%.** Suwak głośności w menu osoby i streamu sięga do 400% (albo do 1000%,
  patrz ustawienia), a pole pod nim przyjmuje dokładną wartość i ma przycisk resetu.
- **Nie spada samo.** Discord trzyma 200% (synchronizowane też na inne Twoje urządzenia), a resztę dokłada
  plugin na tym komputerze. Synchronizacja ustawień Discorda nie zbija więc głośności, a wyłączenie
  pluginu po prostu wraca do 200%.
- **Wzmocnienie soundboardu.** Dźwięki z soundboardu głośniej, niż pozwala „Głośność soundboardu”
  Discorda (100%).
- **Wzmocnienie wyjścia** (eksperymentalne). Dodatkowa głośność wszystkiego, co słyszysz w rozmowach.
- **Balans** *(obecnie nie działa)*. Suwak lewo/prawo dla każdej osoby i streamu. Silnik głosu Discorda
  przyjmuje to ustawienie, ale je ignoruje, więc nic nie zmienia; zostanie usunięty w następnej wersji.
- **Lista podgłośnionych osób** w ustawieniach pluginu, z edycją i resetem.
- Angielski i polski (domyślnie jak język Discorda), aktualizacje z GitHub Releases (dopiero po kliknięciu
  „Aktualizuj”).

Jak głośno? Powyżej 100% skala Discorda jest logarytmiczna: każde kolejne +100% podwaja głośność (+6 dB).
200% = ×2, 300% = ×4, 400% = ×8. Bardzo wysokie wartości dokładają głównie przester.

## Instalacja

1. Pobierz `UnlimitedVolume.plugin.js` z [najnowszego wydania](https://github.com/michalekjarmark/UnlimitedVolume/releases/latest).
2. Wrzuć go do folderu pluginów BetterDiscorda (*Ustawienia → BetterDiscord → Wtyczki → Otwórz folder wtyczek*)
   i włącz plugin.
3. Kliknij prawym przyciskiem osobę na kanale głosowym (albo stream) i przesuń głośność ponad 200%.

## Jak to działa

- Akcja głośności Discorda zapisuje wartość, synchronizuje ją z kontem i woła
  `setLocalVolume(osoba, głośność)` na każdym połączeniu głosowym. Wartości ponad 200% ta synchronizacja
  potrafiła resetować.
- Plugin ustawia w Discordzie 200%, a prawdziwą wartość pamięta sam. Patchuje `setLocalVolume` połączenia
  głosowego, więc natywny silnik głosu dostaje podgłośnioną wartość niezależnie od tego, kto ją ustawia
  (nowa rozmowa, synchronizacja ustawień, ponowne połączenie).
- Dźwięki z soundboardu innych osób gra silnik głosu z głośnością ograniczoną do 1, więc plugin wzmacnia
  same próbki (z obcięciem na pełnej skali).
- Jeśli zmienisz komuś głośność w innym miejscu Discorda, podgłośnienie tej osoby w pluginie znika.

Moduły Discorda szukamy przez `BdApi.Webpack` (po nazwach store'ów i fragmentach kodu), nigdy po ID modułów,
bo te zmieniają się z każdą aktualizacją klienta.

## Status

| Element | Stan |
| --- | --- |
| Logika (skala głośności, wpisy, patch połączenia, soundboard, wyjście, balans) | przetestowana bez Discorda (`npm test`) |
| W kliencie Discorda | nowe, do testów |

## Budowanie

Wymaga [Node.js](https://nodejs.org) 18+.

```sh
npm install
npm run build           # -> dist/UnlimitedVolume.plugin.js
npm run install-plugin  # build + kopia do %APPDATA%\BetterDiscord\plugins
npm run dev             # to samo, przy każdej zmianie w src/
npm test                # testy logiki (bez Discorda)
```

BetterDiscord sam przeładowuje plugin po podmianie pliku. Inny folder pluginów podasz zmienną `BD_PLUGINS_DIR`.

## Wydanie nowej wersji

1. Zmień wersję: `npm version 0.2.0 --no-git-tag-version`.
2. Commit i push.
3. `git tag v0.2.0 && git push origin v0.2.0` – GitHub Actions (`.github/workflows/release.yml`) sprawdza
   zgodność tagu z `package.json`, uruchamia testy, buduje plugin i publikuje wydanie z plikiem
   `UnlimitedVolume.plugin.js`, z którego korzystają aktualizacje w pluginie.

## Struktura

```
scripts/build.mjs        esbuild: src/ -> jeden plik .plugin.js z nagłówkiem metadanych BD
src/index.jsx            klasa pluginu: start / stop / getSettingsPanel
src/discord.js           JEDYNE miejsce z modułami Discorda
src/volume.js            skala głośności Discorda, balans, wzmacnianie próbek (czyste funkcje)
src/overrides.js         głośności ponad 200% zapisane przez plugin
src/controller.js        patch połączenia głosowego, wzmocnienie soundboardu i wyjścia, balans
src/ui/menu.jsx          menu osoby/streamu: dłuższy suwak, dokładna wartość, balans
src/ui/SettingsPanel.jsx ustawienia i lista podgłośnionych osób
src/updater.js           aktualizacje z GitHub Releases
src/i18n.js, locales/    tłumaczenia (en – domyślny, pl)
test/                    testy bez Discorda (atrapy w test/stubs/)
```

Komentarze w kodzie są po polsku.

## Podziękowania

Inspiracja: [BetterVolume](https://github.com/Zerthox/BetterDiscord-Plugins) autorstwa Zerthoxa (MIT). Ten
plugin jest napisany od zera i inaczej podchodzi do utrzymania głośności ponad 200%.

## Licencja

[MIT](LICENSE)
