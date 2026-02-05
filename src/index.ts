import "dotenv/config";
import * as readline from "node:readline/promises";
import { Stagehand } from "@browserbasehq/stagehand";
import { z } from "zod";

const HELP = `
Commands:
  go <url>           Navigate to a URL
  do <instruction>   Perform an action (e.g. "click the login button")
  extract <prompt>   Extract text data from the page
  observe <prompt>   Discover available actions on the page
  screenshot         Take a screenshot (saved to ./screenshot.png)
  help               Show this help message
  quit               Close the browser and exit
`;

async function main() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log("Launching browser...\n");

  const stagehand = new Stagehand({
    env: "LOCAL",
    verbose: 1,
  });

  await stagehand.init();
  const page = stagehand.context.pages()[0];

  console.log("Browser is ready! Type a command or just tell me what to do.");
  console.log('Type "help" for available commands.\n');

  const prompt = () => rl.question("🌐 > ");

  while (true) {
    let input: string;
    try {
      input = (await prompt()).trim();
    } catch {
      break; // EOF / ctrl-D
    }

    if (!input) continue;

    const lower = input.toLowerCase();

    try {
      // --- quit ---
      if (lower === "quit" || lower === "exit") {
        console.log("Closing browser...");
        await stagehand.close();
        rl.close();
        break;
      }

      // --- help ---
      if (lower === "help") {
        console.log(HELP);
        continue;
      }

      // --- go <url> ---
      if (lower.startsWith("go ")) {
        let url = input.slice(3).trim();
        if (!/^https?:\/\//i.test(url)) url = "https://" + url;
        console.log(`Navigating to ${url}...`);
        await page.goto(url, { waitUntil: "domcontentloaded" });
        console.log(`Page loaded: ${page.url()}\n`);
        continue;
      }

      // --- screenshot ---
      if (lower === "screenshot") {
        await page.screenshot({ path: "screenshot.png" });
        console.log("Screenshot saved to screenshot.png\n");
        continue;
      }

      // --- extract <prompt> ---
      if (lower.startsWith("extract ")) {
        const query = input.slice(8).trim();
        console.log("Extracting...");
        const data = await stagehand.extract(query, z.object({
          result: z.array(z.object({
            label: z.string().describe("Short label for the data point"),
            value: z.string().describe("The extracted value"),
          })),
        }));
        console.log();
        for (const item of data.result) {
          console.log(`  ${item.label}: ${item.value}`);
        }
        console.log();
        continue;
      }

      // --- observe <prompt> ---
      if (lower.startsWith("observe ")) {
        const query = input.slice(8).trim();
        console.log("Observing...");
        const actions = await stagehand.observe(query);
        console.log();
        for (const a of actions) {
          console.log(`  - ${a.description}`);
        }
        console.log();
        continue;
      }

      // --- do <instruction> ---
      if (lower.startsWith("do ")) {
        const instruction = input.slice(3).trim();
        console.log(`Performing: "${instruction}"...`);
        await stagehand.act(instruction);
        console.log("Done.\n");
        continue;
      }

      // --- default: treat the whole input as an action ---
      console.log(`Performing: "${input}"...`);
      await stagehand.act(input);
      console.log("Done.\n");

    } catch (err: any) {
      console.error(`Error: ${err.message}\n`);
    }
  }
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
