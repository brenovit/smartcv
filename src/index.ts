import { runCLI } from "./cli.js";

const args = process.argv.slice(2);

if (args.includes("--cli")) {
  runCLI();
} else {
  // Dynamically start Express web server
  import("./server/index.js");
}
