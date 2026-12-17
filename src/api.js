// Jedna instancja BdApi powiązana z nazwą pluginu: Data/DOM/Patcher/Logger
// automatycznie dostają prefiks, a Patcher.unpatchAll() sprząta tylko nasze patche.
export const PLUGIN_NAME = "UnlimitedVolume";
export const api = new BdApi(PLUGIN_NAME);
