import { expect, type Locator, type Page, test } from "@playwright/test";
import { entries } from "@repo/knowledge-base";
import { mechanisms } from "@repo/knowledge-base/mechanisms";
import { edges } from "@repo/knowledge-base/network";
import { sites } from "@repo/knowledge-base/sites";

test("the T-cell receptor faces MHC on the presenting or target cell", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [topic, mhc, tCellOnLeft] of [
    ["priming", "II", false],
    ["cdc2", "II", false],
    ["cd8", "I", true],
    ["cell-mediated", "I", true],
  ] as const) {
    await page.goto("/?view=mechanism&map=focus&topic=" + topic);
    const actor = page.locator(`.mech [data-focus="${topic}"]`);
    const anchors = actor.locator(`[data-mhc="${mhc}"]`);
    await expect(anchors.locator("path")).toHaveCount(mhc === "I" ? 1 : 2);
    const receptor = await actor.locator('[data-receptor="tcr"]').boundingBox();
    const presenter = await anchors.boundingBox();
    expect(
      receptor!.x + receptor!.width / 2 < presenter!.x + presenter!.width / 2,
      topic,
    ).toBe(tCellOnLeft);
  }
});

test("intestinal vesicles travel through a cell in opposite directions", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const topic of ["microfold", "malt", "pigr"]) {
    await page.goto("/?view=mechanism&map=focus&topic=" + topic);
    const actor = page.locator(`.mech [data-focus="${topic}"]`);
    const vesicle = actor.locator(".mech-vesicle");
    await expect(vesicle).toHaveCSS("animation-name", "mech-cross");
    const frames = await actor.evaluate((node) => {
      const cell = node
        .querySelector("[data-transport-cell]")!
        .getBoundingClientRect();
      const cargo = node.querySelector(".mech-vesicle")!;
      const animation = cargo.getAnimations()[0]!;
      animation.pause();
      const duration = Number(animation.effect!.getComputedTiming().duration);
      return [0, 0.25, 0.5, 0.75, 0.99].map((fraction) => {
        animation.currentTime = fraction * duration;
        const box = cargo.getBoundingClientRect();
        return {
          inside: box.left > cell.left && box.right < cell.right,
          opacity: Number(getComputedStyle(cargo).opacity),
          y: (box.y + box.height / 2 - cell.y) / cell.height,
        };
      });
    });
    // Measure the rendered movement. The lumen is above the epithelium.
    for (const [i, frame] of frames.entries()) {
      expect(frame.inside, topic).toBe(true);
      expect(frame.opacity, topic).toBeGreaterThan(0);
      const previous = frames[i - 1];
      if (previous) {
        if (topic === "pigr") expect(frame.y).toBeLessThan(previous.y);
        else expect(frame.y).toBeGreaterThan(previous.y);
      }
    }
  }
});

test("the follicular dendritic cell marker lands on a branching support cell", async ({
  page,
}) => {
  await page.goto("/?view=anatomy&topic=fdc&site=follicle");
  const drawing = page.locator(".ir-sites");
  const dot = await drawing
    .locator('[data-inspect="fdc"] circle[r="6"]')
    .boundingBox();
  const centres = await drawing
    .locator('[data-cell-shape="branch"]')
    .evaluateAll((cells) =>
      cells.map((cell) => {
        const { x, y, width, height } = cell
          .querySelector(".site-breathe circle")!
          .getBoundingClientRect();
        return { x: x + width / 2, y: y + height / 2 };
      }),
    );
  expect(
    centres.some(
      ({ x, y }) =>
        Math.hypot(x - dot!.x - dot!.width / 2, y - dot!.y - dot!.height / 2) <
        1,
    ),
  ).toBe(true);
});

async function freezePair(page: Page, id: string) {
  // Freeze the first frame at commit, even if the CI runner is slow.
  await page.locator(".canvas").evaluate((root, id) => {
    const observer = new MutationObserver(() => {
      const next = root.querySelector(`.wn [data-focus="${id}"]`);
      if (!next) return;
      observer.disconnect();
      for (const animation of root
        .querySelector(".wn")!
        .getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = 0;
      }
    });
    observer.observe(root, { childList: true, subtree: true });
  }, id);
}

function samplePair(network: Locator) {
  return network.evaluate((root) => {
    const incoming = root.querySelector(".wn-stage [aria-current]")!;
    const leaving = root.querySelector('.wn-stage [data-emphasis="Previous"]')!;
    const frame = (node: Element, t: number) => {
      const move = node.getAnimations()[0]!;
      move.currentTime = Number(move.effect!.getComputedTiming().duration) * t;
      const r = node.querySelector(".wn-halo")!.getBoundingClientRect();
      return {
        x: r.x + r.width / 2,
        y: r.y + r.height / 2,
        radius: r.width / 2,
      };
    };
    return Array.from({ length: 51 }, (_, i) => {
      const a = frame(incoming, i / 50),
        b = frame(leaving, i / 50);
      return {
        x: b.x,
        radius: b.radius,
        gap: Math.hypot(a.x - b.x, a.y - b.y) - a.radius - b.radius,
      };
    });
  });
}

test("Back, Forward and the lesson's Back button move the same live pair as a click", async ({
  page,
}) => {
  const original = "/?journey=complement&step=4";
  const detour = original + "&topic=phagocytosis";
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(original);
  const network = page.locator(".wn");
  const vertex = (id: string) =>
    network.locator(`.wn-stage [data-inspect="${id}"]`);
  async function hop(from: string, to: string, action: () => Promise<unknown>) {
    await freezePair(page, to);
    await action();
    await expect(vertex(to)).toHaveAttribute("aria-current", "true");
    await expect(vertex(from)).toHaveAttribute("data-emphasis", "Previous");
    const samples = await samplePair(network);
    expect(samples[0]!.radius).toBeGreaterThan(samples[50]!.radius);
    expect(Math.min(...samples.map((frame) => frame.gap))).toBeGreaterThan(0);
    // Finish the finite animations before taking the next measurement.
    await network.evaluate((svg) => {
      for (const animation of svg.getAnimations({ subtree: true }))
        if (animation.effect?.getComputedTiming().endTime !== Infinity)
          animation.finish();
    });
  }
  await hop("c3b", "phagocytosis", () => vertex("phagocytosis").press("Enter"));
  await hop("phagocytosis", "macrophage", () =>
    vertex("macrophage").press("Enter"),
  );
  await hop("macrophage", "phagocytosis", () => page.goBack());
  await expect(page).toHaveURL(detour);
  await expect(
    page.getByRole("button", { name: /^Back to C3b/ }),
  ).toBeVisible();
  await hop("phagocytosis", "c3b", () => page.goBack());
  await expect(page).toHaveURL(original);
  await hop("c3b", "phagocytosis", () => page.goForward());
  await expect(page).toHaveURL(detour);
  await hop("phagocytosis", "c3b", () =>
    page.getByRole("button", { name: /^Back to C3b/ }).click(),
  );
  await expect(page).toHaveURL(original);
});

test("topics pass each other without touching at maximum zoom", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?topic=inflammation");
  await page.getByTitle("Expand canvas").click();
  const zoom = page.getByTitle("Zoom in");
  for (let i = 0; i < 8; i++) await zoom.click();
  await expect(page.getByTitle("Reset zoom")).toHaveText("300%");
  const network = page.locator(".wn");
  await freezePair(page, "c5a");
  await network
    .getByRole("button", { name: "C5a", exact: true })
    .press("Enter");
  await expect(network.locator('[data-focus="c5a"]')).toBeVisible();
  const samples = await samplePair(network);
  expect(Math.min(...samples.map((frame) => frame.gap))).toBeGreaterThan(0);
});

test("both network topics move from their zoomed positions without fading", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?topic=inflammation");
  await page.getByTitle("Expand canvas").click();
  // At 200% the selected topic starts outside the reset SVG's bounds.
  const zoom = page.getByTitle("Zoom in");
  for (let i = 0; i < 4; i++) await zoom.click();
  await expect(page.getByTitle("Reset zoom")).toHaveText("200%");
  const network = page.locator(".wn");
  const source = network
    .getByRole("button", { name: "Acute-phase response", exact: true })
    .locator(".wn-halo");
  await source.hover();
  // Compare SVG geometry throughout. Browser automation bounding boxes
  // include the stroke, whose width also changes when the node shrinks.
  const circle = (locator: Locator) =>
    locator.evaluate((halo) => {
      const { x, y, width, height } = halo.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2, width };
    });
  const before = await circle(source);
  const oldCentre = await circle(network.locator("[aria-current] .wn-halo"));
  await freezePair(page, "acute-phase");
  await source.click();
  const focus = network.locator('[data-focus="acute-phase"]');
  await expect(focus).toBeVisible();
  await expect(page.getByTitle("Show journey")).toBeVisible();
  expect(
    await focus.evaluate((node) => {
      const rect = node.querySelector(".wn-halo")!.getBoundingClientRect();
      return node.contains(
        document.elementFromPoint(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
        ),
      );
    }),
  ).toBe(true);
  const exit = network.locator(".wn-exit");
  await expect(exit.locator("[tabindex], [role=button]")).toHaveCount(0);
  await expect(exit).toHaveCSS("opacity", "1");
  await expect(network.locator(".wn-stage .wn-connections")).toHaveCSS(
    "opacity",
    "0",
  );
  const previous = network.locator('.wn-stage [data-emphasis="Previous"]');
  await expect(previous).toHaveAttribute("data-inspect", "inflammation");
  await expect(previous).toHaveCSS("opacity", "1");
  await expect(exit.locator(".wn-node[aria-current]")).toHaveCount(0);
  const oldStart = await circle(previous.locator(".wn-halo"));
  expect(oldStart.x).toBeCloseTo(oldCentre.x, 0);
  expect(oldStart.y).toBeCloseTo(oldCentre.y, 0);
  expect(oldStart.width).toBeCloseTo(oldCentre.width, 0);
  const [start, middle, end] = await focus.evaluate((node) => {
    const move = node.getAnimations()[0]!;
    const duration = Number(move.effect!.getComputedTiming().duration);
    const frames = [0, 0.3, 1].map((fraction) => {
      move.currentTime = duration * fraction;
      const box = node.querySelector(".wn-halo")!.getBoundingClientRect();
      return {
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
        width: box.width,
      };
    });
    move.currentTime = duration / 4;
    return frames;
  });
  expect(start!.x).toBeCloseTo(before.x, 0);
  expect(start!.y).toBeCloseTo(before.y, 0);
  expect(start!.width).toBeCloseTo(before.width, 0);
  expect(middle!.x).toBeLessThan(start!.x);
  expect(middle!.x).toBeGreaterThan(end!.x);
  const box = (await network.boundingBox())!;
  expect(end!.x).toBeCloseTo(box.x + box.width / 2, 0);
  const samples = await samplePair(network);
  expect(samples[0]!.radius).toBeGreaterThan(samples[25]!.radius);
  expect(samples[25]!.radius).toBeGreaterThan(samples[50]!.radius);
  expect(samples[50]!.x).toBeLessThan(samples[0]!.x);
  expect(samples.every(({ gap }) => gap > 0)).toBe(true);
  await page.getByTitle("Pause diagram").click();
  expect(await previous.evaluate((node) => node.getAnimations().length)).toBe(
    0,
  );
  expect(await focus.evaluate((node) => node.getAnimations().length)).toBe(0);
  await expect(exit).toHaveCount(0);
  await expect(network.locator(".wn-connections")).toHaveCSS("opacity", "1");
  await focus.click();
  await expect(page.getByTitle("Expand canvas")).toBeVisible();
});

test("paused and reduced-motion network selections centre immediately with keyboard focus", async ({
  page,
}) => {
  for (const reducedMotion of ["reduce", "no-preference"] as const) {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/?topic=inflammation");
    if (reducedMotion === "no-preference")
      await page.getByTitle("Pause diagram").click();
    await page
      .locator(".wn")
      .getByRole("button", { name: "C5a", exact: true })
      .press("Enter");
    const focus = page.locator('.wn [data-focus="c5a"]');
    await expect(focus).toBeFocused();
    expect(await focus.evaluate((node) => node.getAnimations().length)).toBe(0);
    const previous = page.locator('.wn-stage [data-emphasis="Previous"]');
    await expect(previous).toHaveAttribute("data-inspect", "inflammation");
    expect(await previous.evaluate((node) => node.getAnimations().length)).toBe(
      0,
    );
    await expect(page.locator(".wn-exit")).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL("/?topic=inflammation");
    await expect(previous).toHaveAttribute("data-inspect", "c5a");
    for (const node of [previous, page.locator(".wn-stage [aria-current]")]) {
      expect(await node.evaluate((el) => el.getAnimations().length)).toBe(0);
    }
    await expect(page.locator(".wn-exit")).toHaveCount(0);
  }
});

test("the full map and searchable directory lead to individual sources", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".atlas-preview").click();
  const directory = page.getByRole("complementary", {
    name: "Network directory",
  });
  const rows = directory.locator(".index-items button");
  await expect(page.locator(".map-node")).toHaveCount(
    Object.keys(entries).length,
  );
  await expect(rows).toHaveCount(
    Object.values(entries).filter((entry) => entry.kind === "Cell").length,
  );
  await directory.getByRole("button", { name: /^Topics/ }).click();
  await expect(rows).toHaveCount(Object.keys(entries).length);
  await directory.getByRole("button", { name: /^Links/ }).click();
  await expect(rows).toHaveCount(edges.length);
  await directory.getByRole("searchbox").fill("c3b");
  await rows.filter({ hasText: "Phagocytosis" }).click();
  const evidence = page.getByRole("dialog", { name: "Connection evidence" });
  await expect(evidence.getByRole("link").first()).toHaveAttribute(
    "href",
    /^https:\/\//,
  );
  await evidence.getByRole("button", { name: /^C3b/ }).click();
  await expect(page.locator('[data-focus="c3b"]')).toBeVisible();
  await page.locator("[data-edge]").first().press("Enter");
  await expect(evidence).toBeVisible();
});

test("pickers focus the searched topic and restore the location on reload", async ({
  page,
}) => {
  await page.goto("/?map=all");
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Anatomy", exact: true }).click();
  await expect(dialog.locator(".scene-choice")).toHaveCount(sites.length);
  await dialog.getByRole("searchbox").fill("c3b");
  await dialog.getByRole("button", { name: /Show C3b/ }).click();
  await expect(page).toHaveURL(/site=/);
  await page.reload();
  const mark = page.locator('[data-focus="c3b"]');
  await expect(mark).toBeVisible();
  await page.getByRole("button", { name: "Diagram sources" }).click();
  await expect(dialog.getByRole("link").first()).toHaveAttribute(
    "href",
    /^https:\/\//,
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Mechanism", exact: true }).click();
  await expect(page.locator('.mech [data-focus="c3b"]')).toBeVisible();
  await page.locator(".place").click();
  await expect(dialog.locator(".scene-choice")).toHaveCount(mechanisms.length);
  await dialog.getByRole("searchbox").fill("neutrophil");
  await dialog
    .getByRole("button", { name: /Show Neutrophil$/ })
    .first()
    .click();
  await expect(page.locator('.mech [data-focus="neutrophil"]')).toBeVisible();
});

test("journey focus follows the view and playback controls", async ({
  page,
}) => {
  await page.goto("/?journey=complement&step=4");
  const canvas = page.locator(".canvas");
  const example = page.locator("aside .ir-playback");
  await expect(example).toHaveAttribute("data-playing", "true");
  await canvas.getByRole("button", { name: "Pause diagram" }).click();
  await expect(example).toHaveAttribute("data-playing", "true");
  for (const name of ["Network", "Anatomy", "Mechanism"]) {
    await canvas.getByRole("button", { name, exact: true }).click();
    await expect(
      canvas.locator('.diagram[data-closeup=true] [data-focus="c3b"]'),
    ).toBeVisible();
    await expect(canvas).toHaveAttribute("data-paused", "true");
  }
  await canvas.getByRole("button", { name: "Replay diagram" }).click();
  await expect(canvas).toHaveAttribute("data-paused", "false");
});

test("switching away from linked recognition keeps a visible antigen", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator("aside")
    .getByRole("button", { name: /Protein antigen/ })
    .click();
  await page.getByRole("button", { name: "Mechanism", exact: true }).click();
  await expect(page.locator('[data-focus="antigen"]')).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-focus="antigen"]')).toBeVisible();
});

test("a study quiz opens without a highlighted answer", async ({ page }) => {
  await page.goto("/?journey=memory&step=5&view=mechanism");
  await expect(page.getByRole("radio")).toHaveCount(3);
  await expect(page.locator(".atlas-map")).toBeVisible();
  await expect(page.locator("[data-focus]")).toHaveCount(0);
  await page.locator('.map-node[data-inspect="macrophage"]').click();
  await expect(page.locator('.wn [data-focus="macrophage"]')).toBeVisible();
});

test("keyboard focus follows a newly selected actor", async ({ page }) => {
  await page.goto("/?journey=memory&view=mechanism");
  await page
    .locator(".mech")
    .getByRole("button", { name: /Memory CD8/ })
    .press("Enter");
  await expect(
    page.locator('[data-focus="memory-t"] [role=button]'),
  ).toBeFocused();
});

test("topic tour and sources stay reachable on small screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/?journey=barriers&step=2");
  await expect(page.getByRole("button", { name: "Topic tour" })).toBeInViewport(
    { ratio: 1 },
  );
  await page.setViewportSize({ width: 960, height: 720 });
  await page.goto("/");
  const sources = page.getByRole("button", { name: "Diagram sources" });
  await expect(sources).toBeVisible();
  await sources.click();
  await expect(
    page.getByRole("dialog", { name: "Diagram sources" }),
  ).toBeVisible();
});

test("playback follows the selected speed across Explore diagrams", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?journey=complement&step=4");
  const canvas = page.locator(".canvas");
  const speed = canvas.getByRole("button", { name: /^Diagram speed/ });
  await speed.click();
  await expect(speed).toHaveText("1.5×");
  await canvas.getByRole("button", { name: "Mechanism", exact: true }).click();
  const dial = canvas.locator(".mech-target[data-focus] .mech-dial");
  await expect
    .poll(() => dial.evaluate((el) => el.getAnimations()[0]?.playbackRate))
    .toBe(1.5);
  await canvas.getByRole("button", { name: "Diagram sources" }).click();
  await expect(dial).toHaveCSS("animation-play-state", "paused");
  await page.keyboard.press("Escape");
  await expect(dial).toHaveCSS("animation-play-state", "running");
  await page.setViewportSize({ width: 320, height: 680 });
  await speed.click();
  await expect(speed).toHaveText("2×");
  await canvas.getByRole("button", { name: "Pause diagram" }).click();
  await expect(dial).toHaveCSS("animation-play-state", "paused");
});

test("the complete neighbourhood is searchable on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?topic=bcell&map=focus");
  const direct = edges.filter(
    (edge) => edge.from === "bcell" || edge.to === "bcell",
  );
  await expect(page.locator(".wn-link")).toHaveCount(6);
  const list = page.getByRole("button", {
    name: "6 of " + direct.length + " · See all connections",
  });
  await expect(list).toBeInViewport({ ratio: 1 });
  await list.press("Enter");
  const dialog = page.getByRole("dialog", { name: "B cell connections" });
  const rows = dialog.locator(".index-items button");
  await expect(rows).toHaveCount(direct.length);
  const input = dialog.getByRole("searchbox");
  await input.fill("not-a-topic");
  await expect(dialog.getByText("No matching connections.")).toBeVisible();
  await input.fill("SCID");
  await expect(rows).toHaveCount(1);
  await rows.first().press("Enter");
  await expect(page.locator('.wn [data-focus="scid"]')).toBeVisible();
  await expect(dialog).toHaveCount(0);
});
