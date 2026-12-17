import {getMediaEngineStore} from "../discord.js";

const {useEffect, useReducer, useState} = BdApi.React;

/** Wartość jednego ustawienia, odświeżana przy zmianie. */
export function useSetting(settings, key) {
    const [value, setValue] = useState(() => settings.get(key));
    useEffect(() => settings.subscribe(values => setValue(values[key])), [settings, key]);
    return value;
}

/** Przerysowanie przy zmianie naszych wpisów albo store'a Discorda. */
function useVolumeChanges(controller) {
    const [, rerender] = useReducer(n => n + 1, 0);
    useEffect(() => controller.overrides.subscribe(rerender), [controller]);
    useEffect(() => {
        const store = getMediaEngineStore();
        store?.addChangeListener?.(rerender);
        return () => store?.removeChangeListener?.(rerender);
    }, []);
}

/** Słyszalna głośność (%) osoby albo streamu. */
export function useUserVolume(controller, userId, context) {
    useVolumeChanges(controller);
    return controller.getUserVolume(userId, context);
}

/** Wszystkie wpisy >200% (lista w ustawieniach). */
export function useOverrides(controller) {
    useVolumeChanges(controller);
    return controller.overrides.entries();
}

/** Licznik zmian spoza suwaka – suwak Discorda jest niekontrolowany, więc zmieniamy mu key. */
export function useRevision(controller) {
    const [revision, setRevision] = useState(controller.revision);
    useEffect(() => controller.subscribeRevision(setRevision), [controller]);
    return revision;
}
