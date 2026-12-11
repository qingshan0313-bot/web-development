import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
env.allowLocalModels=false;env.backends.onnx.wasm.numThreads=1;
let transcriber;
self.onmessage=async({data})=>{try{
 transcriber??=await pipeline('automatic-speech-recognition','Xenova/whisper-tiny',{device:'wasm',dtype:'q8',progress_callback:p=>{if(p.status==='progress')postMessage({type:'progress',text:`下载识别模型 ${p.file} · ${Math.round(p.progress||0)}%`})}});
 postMessage({type:'progress',text:'正在本机识别台词与时间；长片段需要稍等…'});
 const result=await transcriber(data.samples,{language:data.language,task:'transcribe',return_timestamps:'word',chunk_length_s:30,stride_length_s:5});
 postMessage({type:'result',chunks:result.chunks||[]});
 }catch(e){postMessage({type:'error',message:e.message})}};
