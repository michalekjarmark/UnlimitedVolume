// Buduje src/ do jednego pliku dist/<Nazwa>.plugin.js.
//   node scripts/build.mjs            – jednorazowy build
//   node scripts/build.mjs --install  – build + kopia do folderu pluginów BD
//   node scripts/build.mjs --watch    – przebudowuje przy każdej zmianie
// Folder pluginów: %APPDATA%\BetterDiscord\plugins albo zmienna BD_PLUGINS_DIR.
// BD obserwuje ten folder (fs.watch) i sam przeładowuje plugin po skopiowaniu.
// Symlink by tego nie wyzwolił, dlatego kopiujemy plik.
import * as esbuild from "esbuild";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const args = new Set(process.argv.slice(2));
const watch = args.has("--watch");
const install = args.has("--install");

const meta = {
    name: pkg.plugin.name,
    author: pkg.plugin.author,
    description: pkg.plugin.description,
    version: pkg.version,
    source: pkg.plugin.source
};
// BD czyta metadane z pierwszego komentarza JSDoc w pliku, więc banner musi być na samej górze.
const banner = "/**\n" + Object.entries(meta).map(([k, v]) => ` * @${k} ${v}`).join("\n") + "\n */";
const outfile = path.join(root, "dist", `${meta.name}.plugin.js`);

function pluginsDir() {
    if (process.env.BD_PLUGINS_DIR) return process.env.BD_PLUGINS_DIR;
    const base = process.env.APPDATA
        ?? (process.platform === "darwin"
            ? path.join(os.homedir(), "Library", "Application Support")
            : path.join(os.homedir(), ".config"));
    return path.join(base, "BetterDiscord", "plugins");
}

const afterBuild = {
    name: "after-build",
    setup(build) {
        build.onEnd(result => {
            if (result.errors.length) return;
            const time = new Date().toLocaleTimeString();
            if (!install) return console.log(`[${time}] zbudowano ${path.relative(root, outfile)}`);
            const dir = pluginsDir();
            if (!fs.existsSync(dir)) {
                console.error(`[${time}] brak folderu pluginów: ${dir} (ustaw BD_PLUGINS_DIR)`);
                return;
            }
            const target = path.join(dir, path.basename(outfile));
            fs.copyFileSync(outfile, target);
            console.log(`[${time}] zainstalowano -> ${target}`);
        });
    }
};

const options = {
    entryPoints: [path.join(root, "src", "index.jsx")],
    outfile,
    bundle: true,
    format: "cjs",
    platform: "browser",
    target: "es2022",
    charset: "utf8",
    legalComments: "none",
    banner: {js: banner},
    jsx: "transform",
    jsxFactory: "BdApi.React.createElement",
    jsxFragment: "BdApi.React.Fragment",
    loader: {".css": "text"},
    // BD daje pluginom własny require (fs, path, …) – nie dołączamy tych modułów do paczki.
    external: ["fs", "path"],
    logLevel: "warning",
    plugins: [afterBuild]
};

if (watch) {
    const ctx = await esbuild.context(options);
    await ctx.watch();
    console.log("Obserwuję src/ … (Ctrl+C kończy)");
}
else {
    await esbuild.build(options);
}
