import chalk from "chalk";
import fs from "node:fs/promises";
import { simpleGit } from "simple-git";
import { pathToFileURL } from "node:url";

const pathExists = async (target: string): Promise<boolean> => {
    try {
        await fs.access(target);
        return true;
    } catch {
        return false;
    }
};
const cloneRepo = async (repoUrl: string, destination: string = process.cwd()): Promise<boolean> => {
    const git = simpleGit();
    try {
        await git.clone(repoUrl, destination);
        return true
    } catch {
        return false
    }
}

const logError = (message: string) => {
    return console.error(chalk.red(message))
}

// Imports a JS script and returns the string it exports (or the string returned by its exported function)
const getScriptOutput = async (scriptPath: string): Promise<string> => {
    const scriptModule = await import(pathToFileURL(scriptPath).href);
    const exported = scriptModule.default ?? scriptModule;
    const output = typeof exported === "function" ? await exported() : exported;
    if (typeof output !== "string") {
        throw new Error(`Expected a string from ${scriptPath}, got ${typeof output}`);
    }
    return output;
};

const generateFileFromScript = async (scriptPath: string, outputPath: string): Promise<void> => {
    const content = await getScriptOutput(scriptPath);
    await fs.writeFile(outputPath, content);
};

export {
    pathExists,
    cloneRepo,
    logError,
    generateFileFromScript,
};
