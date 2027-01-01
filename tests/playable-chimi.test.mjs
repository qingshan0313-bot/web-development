import test from "node:test";
import assert from "node:assert/strict";
import { Script } from "node:vm";
import { buildChimi, chimiAssets, chimiTemplates } from "../src/playable-chimi.js";
import { playableTemplateMatches } from "../src/playable-editor.js";

for(const [mode,preset] of Object.entries(chimiTemplates)) {
  test(mode+" is searchable and exports one standalone script",()=>{
    assert(playableTemplateMatches("chimi",preset.label,"",mode));
    const fields=Object.values(preset.groups).flat();
    const values=Object.fromEntries(fields.map(([k,,v])=>[k,v]));
    assert.equal(Object.keys(values).length,fields.length);
    const html=buildChimi({...values,mode,brand:"</script><script>bad()",android:"https://example.org"});
    assert.equal(html.match(/<script>/g).length,1);
    assert(!html.includes('src="http'));
    assert(!html.includes("data:audio/"));
    assert(!html.includes("Replay"));
    new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
  });
}

test("Import only media from matching Chimi files, never execute their scripts",async()=>{
  const media=["image/jpeg","audio/mpeg","image/png","image/png","video/mp4"]
    .map(t=>"data:"+t+";base64,YQ==").join(" ");
  const file=new File(['Chimi World <div id="art"></div><div id="feed"></div><script>throw Error()</script>'+media],"original.html");
  await assert.rejects(chimiAssets(file,1),/Chimi 01/);
  const assets=await chimiAssets(file,2);
  assert.equal(assets.art.type,"video/mp4");
  assert.equal(assets.poster.type,"image/jpeg");
  assert.equal(assets.logo.type,"image/png");
  assert.equal(assets.music.type,"audio/mpeg");
});
