# PolyBuzz reference chat workspace

Reference: https://polybuzz-simulator-zyy.eykil.chatgpt.site/ (public browser build identified as V0.4.62 on 2026-12-09). This experiment starts from Frame GitHub main `f73c49d25e6b94e2d4b234ec202b4aea515d7476`. It uses the reference's published browser assets in a separate editor document, not a link to the remote app. Original `#chat` remains intact. Only the chat module is exposed in the port; remaining public JS initializers are retained as internal dependencies.

Integration adaptations: isolated project/media keys; local preset store in place of the original shared service; reference AI writer in example/manual mode, no remote generation or translation; only explicitly permitted public static dependencies may be loaded by the browser. No credentials or original storage records are present. Keep all reference provenance and dependency notices. Do not publish the evaluation copy of third-party assets to the public GitHub repository without confirming redistribution rights.

Browser smoke tests: selected an original dialogue clip at 1.95 s, added timeline interaction and text, created and opened a local preset, generated 1080p still PNG, short 720p MP4, and 720p ProRes Alpha MOV. Normal and Sites builds serve the same snapshot. Live status: not deployed.
