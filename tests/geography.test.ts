import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";

const filePath = fileURLToPath(new URL("../public/data/benin-departments.geojson", import.meta.url));

test("le fichier géographique correspond à la version upstream épinglée", async () => {
  const file = await readFile(filePath);
  const checksum = createHash("sha256").update(file).digest("hex");
  assert.equal(checksum, "455c45033f206f9afdd0f051b1e71f2554738931d8e387a7ced574b239ec2da2");
});

test("le fond de carte comprend les douze limites ADM1", async () => {
  const geography = JSON.parse(await readFile(filePath, "utf8")) as {
    type: string;
    features: Array<{ properties?: { shapeType?: string }; geometry?: { coordinates?: unknown } }>;
  };

  assert.equal(geography.type, "FeatureCollection");
  assert.equal(geography.features.length, 12);
  assert.ok(geography.features.every((feature) => feature.properties?.shapeType === "ADM1"));
  assert.ok(geography.features.every((feature) => feature.geometry?.coordinates));
});
