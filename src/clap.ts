// 옛 객장에서 값을 정할 때 치던 딱딱이 소리. 음원 파일 없이 만든다.
let ctx: AudioContext | null = null;

export function clap() {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    for (const at of [0, 0.16]) {
      const t = ctx.currentTime + at;
      const len = Math.floor(ctx.sampleRate * 0.05);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 6;
      const noise = new AudioBufferSourceNode(ctx, { buffer });
      const wood = new BiquadFilterNode(ctx, { type: "bandpass", frequency: at ? 1500 : 1150, Q: 5 });
      const gain = new GainNode(ctx, { gain: 2.4 });
      noise.connect(wood).connect(gain).connect(ctx.destination);
      noise.start(t);
    }
  } catch {
    // 소리를 못 내는 기기에서도 게임은 그대로 된다.
  }
}
