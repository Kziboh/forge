import chalk from "chalk";
import fs from "node:fs/promises";
import { simpleGit } from "simple-git";
import { pathToFileURL } from "node:url";
import { rm, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const fileExists = async (target: string): Promise<boolean> => {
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

const logInfo = (message: string) => {
    return console.log(chalk.cyan(message))
}

const logSuccess = (message: string) => {
    return console.log(chalk.green(message))
}

// Imports a JS script and returns the string it exports (or the string returned by its exported function)
const getScriptOutput = async (scriptPath: string, roleArn?: string): Promise<string> => {
    const scriptModule = await import(pathToFileURL(scriptPath).href);
    const exported = scriptModule.default ?? scriptModule;
    const args = scriptPath.endsWith("gitlab.js") ? [roleArn] : [];
    const output = typeof exported === "function" ? await exported(...args) : exported;
    if (typeof output !== "string") {
        throw new Error(`Expected a string from ${scriptPath}, got ${typeof output}`);
    }
    return output;
};

const updatePackageJson = async (filePath: string, projectName: string): Promise<void> => {
    try {
        const content = await readFile(filePath, "utf8");
        const packageJson = JSON.parse(content);
        packageJson.name = projectName.toLowerCase().replace(/ /g, "-");
        await writeFile(filePath, JSON.stringify(packageJson, null, 2) + "\n");

        // npm also records the name in the lockfile, in two places
        const lockPath = path.join(path.dirname(filePath), "package-lock.json");
        if (await fileExists(lockPath)) {
            const lock = JSON.parse(await readFile(lockPath, "utf8"));
            lock.name = packageJson.name;
            if (lock.packages?.[""]) lock.packages[""].name = packageJson.name;
            await writeFile(lockPath, JSON.stringify(lock, null, 2) + "\n");
        }
    } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        logError(`Couldn't set the project name (${reason}). Update "name" in ${filePath} yourself.`);
    }
}

const generateFileFromScript = async (scriptPath: string, outputPath: string, projectPath: string, roleArn?: string): Promise<boolean> => {
    if (await fileExists(scriptPath)) {
        const content = await getScriptOutput(scriptPath, roleArn);
        try {
            await fs.writeFile(outputPath, content);
            return true;
        } catch {
            logError(`Failed to write to ${outputPath}`);
            return false;
        }
    } else {
        logError(`The script ${scriptPath} does not exist`);
        await rm(projectPath, { recursive: true });
        logError(`The project ${projectPath} has been deleted, please try again`);
        process.exit(1);
    }


};

const utils = {
    fileExists,
    cloneRepo,
    logError,
    logInfo,
    logSuccess,
    generateFileFromScript,
    updatePackageJson,
}
export default utils;
