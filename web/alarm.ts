const key = "ritmo-aviso";
let context: AudioContext | undefined;
export const alarmOn = () => localStorage.getItem(key) === "1";

/** O navegador só libera som e permissão a partir de um clique. */
export function unlock() {
  if (!alarmOn() || !window.AudioContext) return;
  context ??= new AudioContext();
  void context.resume();
}
export function setAlarm(on: boolean) {
  localStorage.setItem(key, on ? "1" : "0");
  if (!on) return;
  unlock();
  if (window.Notification?.permission === "default")
    void Notification.requestPermission();
}
export function ring(message: string) {
  if (!alarmOn()) return;
  unlock();
  if (context)
    [880, 660, 880].forEach((frequency, i) => {
      const start = context!.currentTime + i * 0.28;
      const tone = context!.createOscillator();
      const volume = context!.createGain();
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0.18, start);
      volume.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      tone.connect(volume).connect(context!.destination);
      tone.start(start);
      tone.stop(start + 0.25);
    });
  try {
    if (window.Notification?.permission === "granted")
      new Notification("Ritmo", { body: message, tag: "ritmo" });
  } catch {
    // Alguns celulares só notificam por service worker. O som já tocou.
  }
}
