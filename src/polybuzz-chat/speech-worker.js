import { pipeline, env } from './asr/runtime/transformers.min.js';

const assetBase = new URL('./asr/', import.meta.url);
const decoder = new URL('models/Xenova/whisper-tiny/onnx/decoder_model_merged_quantized.onnx', assetBase);
const nativeFetch = globalThis.fetch.bind(globalThis);

// Static hosting limits files to 25 MiB. Serve the exact upstream decoder
// bytes as one stream inside the worker without broadening the page CSP.
globalThis.fetch = async (input, options) => {
  const url = new URL(input instanceof Request ? input.url : String(input), assetBase);
  if (url.href !== decoder.href) return nativeFetch(input, options);
  const parts = await Promise.all([0, 1].map(async part => {
    const response = await nativeFetch(decoder.href + '.part' + part, options);
    if (!response.ok || !response.body) throw Error('未能下载完整的离线识别模型，请重试');
    return response.body.getReader();
  }));
  let current = 0;
  return new Response(new ReadableStream({
    async pull(controller) {
      while (current < parts.length) {
        const { value, done } = await parts[current].read();
        if (!done) { controller.enqueue(value); return; }
        current++;
      }
      controller.close();
    },
    cancel(reason) { return Promise.allSettled(parts.map(reader => reader.cancel(reason))); },
  }), { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': '30727765' } });
};

env.allowLocalModels = false;
env.remoteHost = assetBase.href;
env.remotePathTemplate = 'models/{model}/';
env.backends.onnx.wasm.wasmPaths = new URL('runtime/', assetBase).href;
env.backends.onnx.wasm.numThreads = 1;

let transcriber;
self.onmessage = async ({ data }) => {
  try {
    postMessage({ type: 'progress', text: '正在准备离线识别模型…' });
    transcriber ??= await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
      device: 'wasm', dtype: 'q8',
      progress_callback: p => {
        if (p.status === 'progress')
          postMessage({ type: 'progress', text: `下载识别模型 · ${Math.round(p.progress || 0)}%` });
      },
    });
    postMessage({ type: 'progress', text: '正在本机识别台词与时间；长片段需要稍等…' });
    const result = await transcriber(data.samples, {
      language: data.language, task: 'transcribe', return_timestamps: 'word',
      chunk_length_s: 30, stride_length_s: 5,
    });
    postMessage({ type: 'result', chunks: result.chunks || [] });
  } catch (error) {
    postMessage({ type: 'error', message: error.message });
  }
};
