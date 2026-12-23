// Sons ambientes gerados no navegador, sem arquivos de áudio.
export const sounds = {
  chuva: "Chuva",
  cafeteria: "Cafeteria",
  biblioteca: "Biblioteca",
  musica: "Música calma",
  silencio: "Silêncio",
};
export function play(kind: string) {
  if (kind === "silencio" || !window.AudioContext) return () => {};
  const context = new AudioContext();
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, rate * 16, rate);
  const out = buffer.getChannelData(0);
  const noise = () => Math.random() * 2 - 1;
  let brown = 0,
    burst = 0;
  const chords = [
    [220, 261.6, 329.6],
    [174.6, 220, 261.6],
    [196, 246.9, 293.7],
    [164.8, 196, 246.9],
  ];
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    brown = 0.96 * brown + 0.04 * noise();
    if (kind === "chuva") {
      if (Math.random() < 25 / rate) burst = 0.35;
      out[i] = noise() * 0.06 + noise() * burst + brown * 0.2;
      burst *= 0.99;
    } else if (kind === "cafeteria") {
      if (Math.random() < 1.5 / rate) burst = 0.12;
      out[i] =
        brown * (0.55 + 0.25 * Math.sin(t * 2.1) * Math.sin(t * 5.3)) +
        Math.sin(t * 2 * Math.PI * 2200) * burst;
      burst *= 0.9994;
    } else if (kind === "biblioteca") {
      if (Math.random() < 0.15 / rate) burst = 0.14;
      out[i] = brown * 0.1 + noise() * burst;
      burst *= 0.9998;
    } else {
      const beat = t % 4;
      const volume = Math.min(1, beat * 2, (4 - beat) * 2) * 0.06;
      out[i] = chords[Math.floor(t / 4) % 4].reduce(
        (sum, f) => sum + Math.sin(2 * Math.PI * f * t) * volume,
        0,
      );
    }
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(context.destination);
  source.start();
  return () => void context.close();
}
