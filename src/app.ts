#!/usr/bin/env node
import { Command } from "commander";
import path from "node:path";
import { mkdir, rm } from "node:fs/promises";
import utils from "./utils/index.js";
import { simpleGit } from "simple-git";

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
                generatorScriptPath: path.join(generatorScriptsDir, "deploy_scripts", "prod_deploy.js"),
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

        if (await utils.fileExists(projectPath)) {
            utils.logError(`Directory "${projectName}" already exists. Choose a different name.`);
            process.exit(1);
        }

        const cloneSucceeded = await utils.cloneRepo(templateRepoUrl, projectPath);
        if (!cloneSucceeded) {
            utils.logError(`Failed to clone the template repository from ${templateRepoUrl}.`);
            process.exit(1);
        }

        await mkdir(path.join(projectPath, "deploy"));

        for (const { generatorScriptPath, outputPath } of filesToGenerate) {
            const succeeded = await utils.generateFileFromScript(generatorScriptPath, outputPath, projectPath);
            if (!succeeded) {
                utils.logError(`Failed to generate file from ${generatorScriptPath} to ${outputPath}`);
                process.exit(1);
            }
        }
        await Promise.all([
            utils.updatePackageJson(path.join(projectPath, "package.json"), projectName),
            rm(generatorScriptsDir, { recursive: true }),
            rm(path.join(projectPath, '.git'), { recursive: true, force: true }),
        ])
        await simpleGit(projectPath).init(["--initial-branch=main"]);
        utils.logSuccess(`Project ${projectName} created successfully`);

    });

await program.parseAsync();
