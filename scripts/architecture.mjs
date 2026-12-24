import { globSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { steps } from "../apps/web/app/journey.ts";
import routes from "../apps/web/app/routes.ts";
import { claims, entries } from "../packages/knowledge-base/src/content.ts";

const { values } = parseArgs({ options: { check: { type: "boolean" } } });
const root = join(import.meta.dirname, "..");
const read = (file) => readFileSync(join(root, file), "utf8");
const manifest = (file) => JSON.parse(read(file));
const patterns = manifest("package.json").workspaces.map(
  (pattern) => `${pattern}/package.json`,
);
const workspaces = globSync(patterns, { cwd: root }).sort().map(manifest);
const ids = new Map(workspaces.map(({ name }, i) => [name, `w${i}`]));
const graph = [
  "flowchart LR",
  "    accTitle: Immune Graph workspace dependencies",
];
for (const [name, id] of ids) graph.push(`    ${id}["${name}"]`);
for (const { name, dependencies, devDependencies } of workspaces) {
  for (const [deps, arrow] of [
    [dependencies, "-->"],
    [devDependencies, "-.->"],
  ]) {
    for (const target of Object.keys(deps ?? {}).sort()) {
      if (ids.has(target)) {
        graph.push(`    ${ids.get(name)} ${arrow} ${ids.get(target)}`);
      }
    }
  }
}

function routeLinks(config, parent = "") {
  return config.flatMap(({ path = "", file, children }) => {
    const url = path.startsWith("/")
      ? path
      : [parent, path].filter(Boolean).join("/");
    if (children) return routeLinks(children, url);
    return [
      `[\`${url.startsWith("/") ? url : "/" + url}\`](./apps/web/app/${file})`,
    ];
  });
}

const start = "<!-- architecture:start -->";
const end = "<!-- architecture:end -->";
const readme = read("README.md");
const newline = readme.includes("\r\n") ? "\r\n" : "\n";
const lines = readme.split(newline);
const first = lines.indexOf(start);
const last = lines.indexOf(end);
if (
  first < 0 ||
  last <= first ||
  first !== lines.lastIndexOf(start) ||
  last !== lines.lastIndexOf(end)
) {
  console.error(
    `README.md needs exactly one ${start} and ${end}, in order on separate lines.`,
  );
  process.exit(1);
}

const section = [
  "",
  "Arrows point to workspace dependencies. Dashed arrows show development dependencies.",
  "",
  "```mermaid",
  ...graph,
  "```",
  "",
  `- Routes · ${routeLinks(routes).join(", ")}`,
  `- [Journey](./apps/web/app/journey.ts) · ${steps.length} steps`,
  `- [Catalog](./packages/knowledge-base/src/content.ts) · ${Object.keys(entries).length} concepts, ${Object.keys(claims).length} claims`,
  "",
];
lines.splice(first + 1, last - first - 1, ...section);
const updated = lines.join(newline);
if (updated !== readme) {
  if (values.check) {
    console.error(
      "README.md architecture is out of date. Run npm run docs and commit the updated README.",
    );
    process.exitCode = 1;
  } else {
    writeFileSync(join(root, "README.md"), updated);
  }
}
