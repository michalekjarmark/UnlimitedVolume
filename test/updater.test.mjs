// Tests for src/updater.js (version comparison, reading the plugin header). Run: npm test
import * as esbuild from "esbuild";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const outfile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "uv-test-")), "bundle.mjs");
await esbuild.build({
    stdin: {contents: `export {compareVersions, parseMeta} from "./src/updater.js";`, resolveDir: root},
    bundle: true, format: "esm", outfile, logLevel: "error",
    plugins: [{
        name: "stubs",
        setup(build) {
            build.onResolve({filter: /\/discord\.js$/}, () => ({path: path.join(here, "stubs", "discord.js")}));
            build.onResolve({filter: /\/api\.js$/}, () => ({path: path.join(here, "stubs", "api.js")}));
        }
    }]
});
const {compareVersions, parseMeta} = await import(pathToFileURL(outfile).href);
const assert = (cond, msg) => { if (!cond) { console.error("FAIL:", msg); process.exitCode = 1; } else console.log("ok:", msg); };

assert(compareVersions("0.10.0", "0.9.9") === 1, "0.10.0 > 0.9.9 (numbers, not text)");
assert(compareVersions("0.2.0", "0.2.0") === 0, "same version");
assert(compareVersions("0.2.0", "0.2.1") === -1, "older version");
assert(compareVersions("1.0", "0.9.9") === 1, "missing parts count as 0");
assert(compareVersions("0.3.0-beta", "0.3.0") === 0, "suffix after '-' is ignored");

const header = "/**\n * @name UnlimitedVolume\n * @author someone\n * @version 1.2.3\n */\nvar x;";
const meta = parseMeta(header);
assert(meta?.name === "UnlimitedVolume" && meta?.version === "1.2.3", "reads @name and @version");
assert(parseMeta("<!DOCTYPE html><html>Not Found</html>") === null, "an HTML error page is not a plugin");
assert(parseMeta("var x; /**\n * @version 9.9.9\n */") === null, "header must be at the top of the file");
console.log(process.exitCode ? "\nFAILED" : "\nall ok");
