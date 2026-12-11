#!/usr/bin/env node
import { Command } from "commander";
import nextjsCommand from "./commands/nextjs.js";




const program = new Command();

program
    .name("forge")
    .description("Project setup toolkit.")
    .version("0.1.0")


program.addCommand(nextjsCommand)
await program.parseAsync();
