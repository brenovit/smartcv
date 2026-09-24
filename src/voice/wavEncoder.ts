/**
 * Encodes Float32Array PCM audio samples to a 16-bit 16kHz mono WAV Blob
 * Standard format required by Whisper and speech recognition servers.
 */
export function encodeWav(samples: Float32Array, sampleRate: number = 16000): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  // RIFF identifier 'RIFF'
  writeString(view, 0, 'RIFF');
  // file length minus RIFF header size
  view.setUint32(4, 36 + samples.length * 2, true);
  // RIFF type 'WAVE'
  writeString(view, 8, 'WAVE');
  // format chunk identifier 'fmt '
  writeString(view, 12, 'fmt ');
  // format chunk length 16 bytes
  view.setUint32(16, 16, true);
  // sample format: 1 (PCM)
  view.setUint16(20, 1, true);
  // channel count: 1 (mono)
  view.setUint16(22, 1, true);
  // sample rate
  view.setUint32(24, sampleRate, true);
  // byte rate (sample rate * block align)
  view.setUint32(28, sampleRate * 2, true);
  // block align (channel count * bytes per sample)
  view.setUint16(32, 2, true);
  // bits per sample: 16
  view.setUint16(34, 16, true);
  // data chunk identifier 'data'
  writeString(view, 36, 'data');
  // data chunk length
  view.setUint32(40, samples.length * 2, true);

  // Write 16-bit PCM samples with clipping protection
  floatTo16BitPCM(view, 44, samples);

  return new Blob([buffer], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

function floatTo16BitPCM(view: DataView, offset: number, input: Float32Array) {
  for (let i = 0; i < input.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
}

/**
 * Resamples an AudioBuffer to 16kHz mono Float32Array
 */
export function resampleAudioBuffer(audioBuffer: AudioBuffer, targetSampleRate: number = 16000): Float32Array {
  const originalSampleRate = audioBuffer.sampleRate;
  const numChannels = audioBuffer.numberOfChannels;
  
  // Downmix to mono
  const length = audioBuffer.length;
  const monoSamples = new Float32Array(length);
  for (let c = 0; c < numChannels; c++) {
    const channelData = audioBuffer.getChannelData(c);
    for (let i = 0; i < length; i++) {
      monoSamples[i] += channelData[i] / numChannels;
    }
  }

  if (originalSampleRate === targetSampleRate) {
    return monoSamples;
  }

  // Linear interpolation resampling
  const ratio = originalSampleRate / targetSampleRate;
  const newLength = Math.round(length / ratio);
  const result = new Float32Array(newLength);

  for (let i = 0; i < newLength; i++) {
    const origIndex = i * ratio;
    const indexFloor = Math.floor(origIndex);
    const indexCeil = Math.min(length - 1, Math.ceil(origIndex));
    const fraction = origIndex - indexFloor;
    result[i] = monoSamples[indexFloor] * (1 - fraction) + monoSamples[indexCeil] * fraction;
  }

  return result;
}
