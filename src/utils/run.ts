import { spawn } from "node:child_process";
export function run(
  command: string,
  args: string[],
  cwd = process.cwd(),
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    child.on("error", reject);
    child.on("close", (code) => {
      code === 0
        ? resolve()
        : reject(new Error(`${command} exited with code ${code}`));
    });
  });
}
