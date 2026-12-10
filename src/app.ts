#!/usr/bin/env node
import { Command } from "commander";
import path from "node:path";
import { mkdir, rm } from "node:fs/promises";
import utils from "./utils/index.js";
import { simpleGit } from "simple-git";
import inquirer from "inquirer";

interface ForgeOptions {
    new?: string;
    add?: string;
    roleArn?: string;
}

const isRoleArn = (value: string): boolean => /^arn:aws:iam::\d{12}:role\/[\w+=,.@\/-]+$/.test(value);


const program = new Command();

program
    .name("forge")
    .description("CcHUB project setup toolkit.")
    .version("0.1.0")
    .option("-n, --new <project-name>", "Name of the new project")
    .option("-a, --add <template>", "Include a template in the project")
    .option("--role-arn <arn>", "AWS role the GitLab pipeline assumes")
    .action(async ({ new: projectName, roleArn }: ForgeOptions) => {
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

        if (roleArn !== undefined && !isRoleArn(roleArn)) {
            utils.logError(`Invalid role ARN "${roleArn}".`);
            process.exit(1);
        }

        if (await utils.fileExists(projectPath)) {
            utils.logError(`Directory "${projectName}" already exists. Choose a different name.`);
            process.exit(1);
        }

        utils.logInfo("Cloning the template...");
        const cloneSucceeded = await utils.cloneRepo(templateRepoUrl, projectPath);
        if (!cloneSucceeded) {
            utils.logError(`Failed to clone the template repository from ${templateRepoUrl}.`);
            process.exit(1);
        }

        if (roleArn === undefined) {
            try {
                const answers = await inquirer.prompt([
                    {
                        type: "input",
                        name: "roleArn",
                        message: "AWS role ARN for deployments (press Enter to skip):",
                        validate: (value: string) => !value.trim() || isRoleArn(value.trim()) || "Enter a full role ARN, or leave it empty",
                    },
                ]);
                roleArn = String(answers.roleArn).trim() || undefined;
            } catch {
                // Ctrl+C at the prompt: remove the half-made project
                await rm(projectPath, { recursive: true, force: true });
                utils.logError("Cancelled. No project was created.");
                process.exit(1);
            }
        }

        utils.logInfo("Generating project files...");
        await mkdir(path.join(projectPath, "deploy"));

        for (const { generatorScriptPath, outputPath } of filesToGenerate) {
            utils.logInfo(`  ${path.relative(projectPath, outputPath)}`);
            const succeeded = await utils.generateFileFromScript(generatorScriptPath, outputPath, projectPath, roleArn);
            if (!succeeded) {
                utils.logError(`Failed to generate file from ${generatorScriptPath} to ${outputPath}`);
                process.exit(1);
            }
        }
        utils.logInfo("Setting up the project...");
        await Promise.all([
            utils.updatePackageJson(path.join(projectPath, "package.json"), projectName),
            rm(generatorScriptsDir, { recursive: true }),
            rm(path.join(projectPath, '.git'), { recursive: true, force: true }),
        ])
        await simpleGit(projectPath).init(["--initial-branch=main"]);
        utils.logSuccess(`Project ${projectName} created successfully`);

    });

await program.parseAsync();
