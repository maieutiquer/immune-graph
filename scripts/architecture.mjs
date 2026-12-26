import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { steps } from "../apps/web/app/journey.ts";
import routes from "../apps/web/app/routes.ts";
import {
  claims,
  entries,
  studies,
} from "../packages/knowledge-base/src/content.ts";
import {
  mechanismClaims,
  mechanisms,
} from "../packages/knowledge-base/src/mechanisms.ts";
import {
  edges,
  networkClaims,
} from "../packages/knowledge-base/src/network.ts";
import { siteClaims, sites } from "../packages/knowledge-base/src/sites.ts";
import { object, objects, text } from "./json.mjs";

const { values } = parseArgs({ options: { check: { type: "boolean" } } });
const root = join(import.meta.dirname, "..");
/** @param {string} file */
const read = (file) => readFileSync(join(root, file), "utf8");
const listing = JSON.parse(
  execFileSync("turbo", ["ls", "--output=json"], {
    cwd: root,
    encoding: "utf8",
  }),
);
const workspaces = objects(object(listing.packages).items)
  .map(({ path }) => text(path))
  .sort()
  .map((path) => {
    const manifest = object(JSON.parse(read(join(path, "package.json"))));
    return {
      name: text(manifest.name),
      dependencies: object(manifest.dependencies ?? {}),
      devDependencies: object(manifest.devDependencies ?? {}),
    };
  });
const ids = new Map(workspaces.map(({ name }, i) => [name, `w${i}`]));
const graph = [
  "flowchart LR",
  "    accTitle: Immune Routes workspace dependencies",
];
for (const [name, id] of ids) graph.push(`    ${id}["${name}"]`);
for (const { name, dependencies, devDependencies } of workspaces) {
  for (const { deps, arrow } of [
    { deps: dependencies, arrow: "-->" },
    { deps: devDependencies, arrow: "-.->" },
  ]) {
    for (const target of Object.keys(deps).sort()) {
      if (ids.has(target)) {
        graph.push(`    ${ids.get(name)} ${arrow} ${ids.get(target)}`);
      }
    }
  }
}

/**
 * @param {typeof routes} config
 * @returns {string[]}
 */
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
  `- [Journeys](./apps/web/app/journey.ts) · ${studies.length + 1} journeys, ${steps.length + studies.reduce((total, study) => total + study.topics.length + 1, 0)} steps including quizzes`,
  `- [Catalog](./packages/knowledge-base/src/content.ts) · ${Object.keys(entries).length} concepts, ${Object.keys(claims).length} topic claims`,
  `- [Explore](./apps/web/app/explore.ts) · ${Object.values(entries).filter((entry) => entry.kind === "Cell").length} cells, ${edges.length} connections, ${sites.length} locations, ${mechanisms.length} mechanism scenes, ${Object.keys({ ...networkClaims, ...siteClaims, ...mechanismClaims }).length} additional claims`,
  "",
];
lines.splice(first + 1, last - first - 1, ...section);
const updated = lines.join(newline);
if (updated !== readme) {
  if (values.check) {
    console.error(
      "README.md architecture is out of date. Run pnpm run docs and commit the updated README.",
    );
    process.exitCode = 1;
  } else {
    writeFileSync(join(root, "README.md"), updated);
  }
}
