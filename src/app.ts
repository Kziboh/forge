#!/usr/bin/env node
import { Command } from "commander";
import path from "node:path";
import { mkdir } from "node:fs/promises";
import { pathExists, cloneRepo, logError, generateFileFromScript } from "./utils/index.js";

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
        const templateRepoUrl = "https://github.com/Kziboh/cchub-frontend-template.git";
        const generatorScriptsDir = path.join(projectPath, "templates");
        const filesToGenerate = [
            {
                generatorScriptPath: path.join(generatorScriptsDir, "deploy_scripts", "stage_deploy.js"),
                outputPath: path.join(projectPath, "deploy", "stage_deploy.sh"),
            },
            {
                generatorScriptPath: path.join(generatorScriptsDir, "deploy_scripts", "stage_deploy.js"),
                outputPath: path.join(projectPath, "deploy", "prod_deploy.sh"),
            },
            {
                generatorScriptPath: path.join(generatorScriptsDir, "docker.js"),
                outputPath: path.join(projectPath, "Dockerfile"),
            },
            {
                generatorScriptPath: path.join(generatorScriptsDir, "gitlab.js"),
                outputPath: path.join(projectPath, ".gitlab-ci.yml"),
            },
        ];

        if (await pathExists(projectPath)) {
            logError(`Directory "${projectName}" already exists. Choose a different name.`);
            process.exit(1);
        }

        const cloneSucceeded = await cloneRepo(templateRepoUrl, projectPath);
        if (!cloneSucceeded) {
            logError(`Failed to clone the template repository from ${templateRepoUrl}.`);
            process.exit(1);
        }

        await mkdir(path.join(projectPath, "deploy"));

        for (const { generatorScriptPath, outputPath } of filesToGenerate) {
            await generateFileFromScript(generatorScriptPath, outputPath);
        }
    });

await program.parseAsync();
