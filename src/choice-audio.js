export function createChoiceAudio(project, schedule, duration) {
  const enabled = schedule.sounds.filter(({ type }) =>
    project.audio && project[type] && project[`${type}Volume`] > 0,
  );
  if (!enabled.length) return undefined;
  const sampleRate = 48000;
  const buffer = new AudioBuffer({ numberOfChannels: 1, sampleRate, length: Math.round(duration * sampleRate) });
  const samples = buffer.getChannelData(0);
  for (const { at, type } of enabled) {
    const click = type === "click";
    const length = click ? 0.14 : 0.055;
    const volume = project[`${type}Volume`] / 100 * (click ? 0.43 : 0.29);
    const offset = Math.round(at * sampleRate);
    const count = Math.min(samples.length - offset, Math.floor(length * sampleRate));
    for (let index = 0; index < count; index++) {
      const time = index / sampleRate;
      const envelope = Math.min(1, time / 0.003) * (1 - time / length) ** 2;
      const tone = Math.sin(2 * Math.PI * (click ? 620 : 880) * time)
        + (click ? 0.34 * Math.sin(2 * Math.PI * 1046 * time) : 0);
      samples[offset + index] += tone * envelope * volume;
    }
  }
  return buffer;
}

export function choiceAudioWav(buffer) {
  if (!buffer) return undefined;
  const bytes = new ArrayBuffer(44 + buffer.length * 2);
  const data = new DataView(bytes);
  for (const [offset, name] of [[0, "RIFF"], [8, "WAVE"], [12, "fmt "], [36, "data"]]) {
    [...name].forEach((character, index) => data.setUint8(offset + index, character.charCodeAt(0)));
  }
  data.setUint32(4, bytes.byteLength - 8, true);
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, buffer.sampleRate, true);
  data.setUint32(28, buffer.sampleRate * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  data.setUint32(40, buffer.length * 2, true);
  buffer.getChannelData(0).forEach((sample, index) =>
    data.setInt16(44 + index * 2, Math.round(Math.max(-1, Math.min(1, sample)) * 32767), true),
  );
  return new Blob([bytes], { type: "audio/wav" });
}
