import { describe, expect, it } from "vitest";
import { encodeWav } from "./whisper";

describe("dictée : fichier WAV pour Whisper", () => {
  it("écrit un WAV PCM 16 bits mono, à la bonne fréquence", () => {
    const wav = encodeWav(new Float32Array([0, 1, -1, 0.5, 2]), 16000);
    const v = new DataView(wav.buffer);
    const ascii = (o: number, n: number) => String.fromCharCode(...wav.slice(o, o + n));
    expect(ascii(0, 4)).toBe("RIFF");
    expect(ascii(8, 4)).toBe("WAVE");
    expect(v.getUint16(22, true)).toBe(1);        // mono
    expect(v.getUint32(24, true)).toBe(16000);    // 16 kHz
    expect(v.getUint16(34, true)).toBe(16);       // 16 bits
    expect(v.getUint32(40, true)).toBe(10);       // 5 échantillons
    expect(wav.length).toBe(54);
    expect([1, 2, 3, 4, 5].map((i) => v.getInt16(42 + i * 2, true))).toEqual([0, 32767, -32768, 16383, 32767]);
  });
});
