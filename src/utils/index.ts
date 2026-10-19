import chalk from "chalk";
import fs from "node:fs/promises";
import { simpleGit } from 'simple-git'

const pathExists = async (target: string): Promise<boolean> => {
     try {
         await fs.access(target);
         return true;
     } catch {
         return false;
     }
 };
 const cloneRepo = async (repoURL: string, path:string = process.cwd()): Promise<boolean> => {
     const git = simpleGit();
     try {
         await git.clone(repoURL, path);
         return true
     } catch (err) {
         return false
     }
 }
 
 const logError = (errMessage:string)=>{
    return console.error(chalk.red(errMessage))
 }
 export {
    pathExists,
    cloneRepo,
    logError
 }