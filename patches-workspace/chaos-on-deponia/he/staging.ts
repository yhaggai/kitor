import { mkdirSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const configured = process.env.KITOR_CHAOS_WORK;
const dir = configured ?? fileURLToPath(new URL("./work/", import.meta.url));
mkdirSync(dir, { recursive: true });
export const out = realpathSync(dir);
