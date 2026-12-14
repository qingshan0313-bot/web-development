import test from "node:test";
import assert from "node:assert/strict";
import { buildScene, sceneLabels } from "../src/playable-scene.js";
import { Script } from "node:vm";

for (const mode of ["branch", "rin"]) {
  test("Standalone Japanese playable: " + mode, () => {
    const config = {
      mode,
      voices: [],
      brand: "Test</script><script>alert(1)</script>",
      art: "data:image/jpeg;base64,AA==",
    };
    const html = buildScene(config);
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 1);
    assert.doesNotThrow(() => new Script(scripts[0][1]));
    assert.ok(!html.includes("Test</script>"));
    assert.ok(!html.includes("local-media/"));
    assert.equal(html.includes("あいうえお"), mode === "rin");
    assert.ok(sceneLabels[mode].cta);
    assert.ok(
      !buildScene({ ...config, preview: true }).includes('src="mraid.js"'),
    );
  });
}
