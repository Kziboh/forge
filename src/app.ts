#!/usr/bin/env node
import { Command } from "commander";
import path from "node:path";
import {exec} from 'child_process'
import { mkdir, writeFile} from "node:fs/promises";
import { pathExists, cloneRepo, logError } from "./utils/index.js";
import { pathToFileURL } from "node:url";
import { write } from "node:fs";
interface ForgeOptions {
    new?: string;
    add?: string;
}


const program = new Command();

program
    .name("forge")
    .description("CcHUB project setup toolkit.")
    .version("0.1.0")
    .option("-n, --new <project-name>", "Name of the new project")
    .option("-a, --add <template>", "Include a template in the project")
    .action(async ({ new: projectName }: ForgeOptions) => {
        if (!projectName) return;

        const projectPath = path.resolve(process.cwd(), projectName);
        const templateURL = "https://github.com/Kziboh/cchub-frontend-template.git";
        const templatesPath = `${projectPath}/templates`
        const deployScripts = `${templatesPath}/deploy_scripts`

        if (await pathExists(projectPath)) {
            logError(`Directory "${projectName}" already exists. Choose a different name.`);
            process.exit();
        } 
        const cloningSucced = await cloneRepo(templateURL, projectPath)
        if(!cloningSucced)  {
            logError(`Directory "${projectName}" already exists. Choose a different name.`);
            process.exit();
        }
        // create deploy folder
        await mkdir(`${projectPath}/deploy`);

        const stage_deploy_script = path.resolve(`${deployScripts}/stage_deploy.js`)
    
        const mod = await import(pathToFileURL(stage_deploy_script).href);
        const exported = mod.default?? mod
        const result = typeof exported === "function" ? await exported() : exported;
        console.log(typeof exported, result)
        if (typeof result !== "string") {
            throw new Error(`Expected a string from ${stage_deploy_script}, got ${typeof result}`);
          }
        await writeFile(`${projectPath}/deploy/deploy_to_stage.sh`,result)
        exec(`node "${stage_deploy_script}"`,(err,stdout)=>{
            if(err){
                logError(err.message);
            }
            console.log(`Output: ${stdout}`);
        })

    });

await program.parseAsync();
