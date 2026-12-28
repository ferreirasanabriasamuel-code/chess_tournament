// ---------------------------------------------------------------------------
// Motor de sonidos del tablero — síntesis original con Web Audio, afinada
// sobre mediciones reales de Chesserly (chesserly.blitzo.workers.dev).
//
// El sitio de referencia reproduce MP3; aquí NO se copian esos archivos:
// se sintetizan sonidos ORIGINALES con osciladores y ruido filtrado,
// calibrados con los valores medidos del original (frecuencias
// fundamentales, parciales, duraciones audibles y envolventes):
//
//   Movimiento  — golpe seco ~170 Hz (parcial 255 Hz), ~100 ms.
//   Captura     — golpe más grave y brillante (~141 Hz + parcial 193 Hz
//                 + ráfaga de ruido filtrado), ~140 ms.
//   Enroque     — dos golpes: ~151 Hz y ~194 Hz separados 108 ms.
//   Promoción   — golpe + arpegio ascendente Do5–Mi5–Sol5 (120/180/300 ms).
//   Jaque       — golpe + campana en La5 (880 Hz + octava), ~300 ms.
//   Jaque mate  — arpegio descendente Sol5–Mi5–Do5, lento y suave.
//
// Lógica de selección (igual que Chesserly):
//   sonido primario = captura > enroque > promoción > movimiento;
//   jaque (no mate) → campana superpuesta 120 ms después;
//   mate → arpegio de mate 250 ms después.
//
// Ganancia maestra 0.6 (como el original). Todos los nodos se auto-liberan:
// la navegación rápida nunca acumula osciladores (cada uno se detiene solo).
// ---------------------------------------------------------------------------

export type ChessSoundKind = "move" | "capture" | "castle" | "promote" | "check" | "mate";

/** Datos de una jugada suficientes para elegir su sonido. */
export interface SoundMoveInfo {
  san: string;
  isCheck: boolean;
  isMate: boolean;
}

// Frecuencias exactas de las notas usadas (temperamento igual, La4 = 440).
const F = {
  C5: 523.25,
  E5: 659.25,
  G5: 783.99,
  A5: 880,
  A6: 1760,
};

// Ganancia maestra del motor (medida en Chesserly: 0.6).
const MASTER_GAIN = 0.6;

export class ChessSoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  /** Contexto perezoso; se reanuda si el navegador lo suspendió. */
  private ensure(): AudioContext | null {
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      if (!this.ctx) {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = MASTER_GAIN;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  /** Ruido blanco corto (se reutiliza entre capturas). */
  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noise) return this.noise;
    const len = Math.floor(ctx.sampleRate * 0.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buf;
    return buf;
  }

  /**
   * Golpe grave tipo "madera": seno con caída de tono y decaimiento
   * exponencial. Es la base de movimiento, captura, enroque y promoción.
   */
  private thump(
    ctx: AudioContext,
    t0: number,
    f0: number,
    f1: number,
    dur: number,
    peak: number,
    attack = 0.006
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f0, t0);
    osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master!);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** Tono melódico (campanas y arpegios): seno puro con ataque suave. */
  private tone(
    ctx: AudioContext,
    t0: number,
    freq: number,
    dur: number,
    peak: number,
    attack = 0.008
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master!);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** Parcial armónico corto que acompaña al golpe (brillo). */
  private partial(ctx: AudioContext, t0: number, freq: number, dur: number, peak: number): void {
    this.tone(ctx, t0, freq, dur, peak, 0.004);
  }

  /** Ráfaga de ruido filtrada (el "crujido" de la captura). */
  private noiseBurst(ctx: AudioContext, t0: number, center: number, dur: number, peak: number): void {
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = center;
    filter.Q.value = 1.1;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master!);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  /** Reproduce un sonido suelto por su tipo. */
  playKind(kind: ChessSoundKind): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + 0.001;

    switch (kind) {
      case "move":
        // Golpe seco ~170 Hz con caída de tono + parcial 255 Hz.
        this.thump(ctx, t, 170, 145, 0.26, 0.5);
        this.partial(ctx, t, 255, 0.14, 0.12);
        break;
      case "capture":
        // Más grave, más largo y con ráfaga de ruido: el "golpe" seco.
        this.thump(ctx, t, 141, 116, 0.33, 0.55);
        this.partial(ctx, t, 193, 0.22, 0.3);
        this.noiseBurst(ctx, t, 1250, 0.038, 0.2);
        break;
      case "castle":
        // Dos golpes: el rey y la torre (separados ~108 ms, como el original).
        this.thump(ctx, t, 151, 128, 0.26, 0.5);
        this.thump(ctx, t + 0.108, 194, 160, 0.28, 0.5);
        break;
      case "promote":
        // Golpe + arpegio ascendente Do5–Mi5–Sol5.
        this.thump(ctx, t, 170, 150, 0.24, 0.45);
        this.tone(ctx, t + 0.12, F.C5, 0.55, 0.22);
        this.tone(ctx, t + 0.18, F.E5, 0.55, 0.22);
        this.tone(ctx, t + 0.3, F.G5, 0.7, 0.24);
        break;
      case "check":
        // Golpe + campana en La5 con su octava, decaimiento largo.
        this.thump(ctx, t, 170, 150, 0.24, 0.45);
        this.tone(ctx, t + 0.06, F.A5, 0.75, 0.3, 0.006);
        this.partial(ctx, t + 0.06, F.A6, 0.45, 0.09);
        break;
      case "mate":
        // Arpegio descendente Sol5–Mi5–Do5, lento y envolvente.
        this.tone(ctx, t, F.G5, 0.9, 0.26, 0.025);
        this.tone(ctx, t + 0.24, F.E5, 0.9, 0.26, 0.025);
        this.tone(ctx, t + 0.48, F.C5, 1.5, 0.28, 0.03);
        break;
    }
  }

  /**
   * Sonido completo de una jugada, con la lógica de prioridad de Chesserly:
   * captura > enroque > promoción > movimiento; el jaque (no mate) superpone
   * su campana 120 ms después; el mate superpone su arpegio 250 ms después.
   */
  playForMove(move: SoundMoveInfo): void {
    const san = move.san ?? "";
    const isCastle = /^O-O(-O)?$/.test(san) || /^0-0(-0)?$/.test(san);
    const isPromotion = /=/.test(san);
    const isCapture = san.includes("x");

    const primary: ChessSoundKind = isCapture
      ? "capture"
      : isCastle
        ? "castle"
        : isPromotion
          ? "promote"
          : "move";
    this.playKind(primary);

    if (move.isMate) {
      // El arpegio de mate llega 250 ms después del golpe primario.
      window.setTimeout(() => this.playKind("mate"), 250);
    } else if (move.isCheck) {
      // La campana de jaque se superpone 120 ms después (como el original).
      window.setTimeout(() => this.playKind("check"), 120);
    }
  }
}
