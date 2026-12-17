// Shared test setup: bundles src/ with esbuild, swapping api.js and discord.js for the stubs.
import * as esbuild from "esbuild";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

/** @param {string} contents ES module source, paths relative to the repository root */
export async function load(contents) {
    globalThis.BdApi ??= {React: {}, Webpack: {}};
    const outfile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "uv-test-")), "bundle.mjs");
    await esbuild.build({
        stdin: {contents, resolveDir: root},
        bundle: true, format: "esm", outfile, logLevel: "error",
        plugins: [{
            name: "stubs",
            setup(build) {
                build.onResolve({filter: /(^|\/)discord\.js$/}, () => ({path: path.join(here, "stubs", "discord.js")}));
                build.onResolve({filter: /(^|\/)api\.js$/}, () => ({path: path.join(here, "stubs", "api.js")}));
            }
        }]
    });
    return import(pathToFileURL(outfile).href);
}

export function check(condition, message) {
    if (condition) console.log("ok:", message);
    else {
        console.error("FAIL:", message);
        process.exitCode = 1;
    }
}

export const close = (a, b, epsilon = 1e-6) => Math.abs(a - b) <= epsilon;

export function done() {
    console.log(process.exitCode ? "\nFAILED" : "\nall ok");
}
