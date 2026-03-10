import React, { useEffect, useMemo, useRef, useState } from 'react';

type CharacterKey = 'johnny' | 'nelsoniq' | 'emit' | 'ari';
type PlayerAnimState = 'idle' | 'walk';
type SpriteSource = { kind: 'image'; image: HTMLImageElement } | { kind: 'fallback'; canvas: HTMLCanvasElement };

type CharacterAnim = { row: number; frames: number[]; speed: number };

type CharacterDef = {
  name: string;
  label: string;
  accent: string;
  spriteCandidates: string[];
};

const LPC_FRAME = 64;
const PLAYER_SIZE = 52;

const CHARACTERS: Record<CharacterKey, CharacterDef> = {
  johnny: {
    name: 'Johnny',
    label: 'Precision weapon profile',
    accent: '#00e6b8',
    spriteCandidates: ['/sprites/johnny.png', '/sprites/Johnny.png', '/sprites/lpc/johnny.png'],
  },
  nelsoniq: {
    name: 'Nelsoniq',
    label: 'Spread fire profile',
    accent: '#0ec26d',
    spriteCandidates: ['/sprites/nelsoniq.png', '/sprites/Nelsoniq.png', '/sprites/lpc/nelsoniq.png'],
  },
  emit: {
    name: 'Emit',
    label: 'Twin burst profile',
    accent: '#26d7ff',
    spriteCandidates: ['/sprites/emit.png', '/sprites/Emit.png', '/sprites/lpc/emit.png'],
  },
  ari: {
    name: 'Ari',
    label: 'Wide pulse profile',
    accent: '#1db954',
    spriteCandidates: ['/sprites/ari.png', '/sprites/Ari.png', '/sprites/lpc/ari.png'],
  },
};

const PLAYER_ANIMS: Record<PlayerAnimState, CharacterAnim> = {
  idle: { row: 8, frames: [0, 1, 2, 1], speed: 0.1 },
  walk: { row: 1, frames: [0, 1, 2, 3, 4, 5, 6, 7], speed: 0.22 },
};

function makeFallbackSheet(accent: string): HTMLCanvasElement {
  const atlas = document.createElement('canvas');
  atlas.width = LPC_FRAME * 8;
  atlas.height = LPC_FRAME * 24;
  const ctx = atlas.getContext('2d');
  if (!ctx) return atlas;

  const drawCell = (row: number, col: number, walkOffset: number) => {
    const x = col * LPC_FRAME;
    const y = row * LPC_FRAME;
    ctx.fillStyle = '#0f1720';
    ctx.fillRect(x + 22, y + 20 + walkOffset, 20, 26);
    ctx.fillStyle = '#d7dce2';
    ctx.fillRect(x + 24, y + 8, 16, 14);
    ctx.fillStyle = accent;
    ctx.fillRect(x + 23, y + 28, 18, 4);
  };

  for (let i = 0; i < 4; i += 1) drawCell(8, i, 0);
  for (let i = 0; i < 8; i += 1) drawCell(1, i, i % 2 === 0 ? 2 : -2);
  return atlas;
}

function canDraw(source?: SpriteSource): boolean {
  if (!source) return false;
  return source.kind === 'image'
    ? source.image.complete && source.image.naturalWidth > 0 && source.image.naturalHeight > 0
    : source.canvas.width > 0 && source.canvas.height > 0;
}

async function loadFirstSprite(paths: string[]): Promise<HTMLImageElement | null> {
  for (const path of paths) {
    // eslint-disable-next-line no-await-in-loop
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const i = new Image();
      i.decoding = 'async';
      i.onload = () => resolve(i.naturalWidth > 0 && i.naturalHeight > 0 ? i : null);
      i.onerror = () => resolve(null);
      i.src = path;
    });
    if (img) return img;
  }
  return null;
}

export default function BetweenTonesMobileGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef(0);
  const keysRef = useRef<Record<string, boolean>>({});
  const clockRef = useRef(0);

  const [selected, setSelected] = useState<CharacterKey>('johnny');
  const [sources, setSources] = useState<Record<CharacterKey, SpriteSource>>({
    johnny: { kind: 'fallback', canvas: makeFallbackSheet(CHARACTERS.johnny.accent) },
    nelsoniq: { kind: 'fallback', canvas: makeFallbackSheet(CHARACTERS.nelsoniq.accent) },
    emit: { kind: 'fallback', canvas: makeFallbackSheet(CHARACTERS.emit.accent) },
    ari: { kind: 'fallback', canvas: makeFallbackSheet(CHARACTERS.ari.accent) },
  });

  const selectedDef = useMemo(() => CHARACTERS[selected], [selected]);

  useEffect(() => {
    (Object.entries(CHARACTERS) as Array<[CharacterKey, CharacterDef]>).forEach(async ([key, def]) => {
      const img = await loadFirstSprite(def.spriteCandidates);
      if (!img) return;
      setSources((prev) => ({ ...prev, [key]: { kind: 'image', image: img } }));
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const player = { x: 280, y: 240, facingLeft: false };

    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const drawPlayer = (animState: PlayerAnimState) => {
      const anim = PLAYER_ANIMS[animState];
      const frame = anim.frames[Math.floor(clockRef.current * anim.speed) % anim.frames.length];
      const source = sources[selected];

      ctx.save();
      ctx.translate(player.x, player.y);
      if (player.facingLeft) ctx.scale(-1, 1);
      ctx.imageSmoothingEnabled = false;

      if (canDraw(source)) {
        const drawable = source.kind === 'image' ? source.image : source.canvas;
        ctx.drawImage(
          drawable,
          frame * LPC_FRAME,
          anim.row * LPC_FRAME,
          LPC_FRAME,
          LPC_FRAME,
          -PLAYER_SIZE / 2,
          -PLAYER_SIZE / 2,
          PLAYER_SIZE,
          PLAYER_SIZE,
        );
      }

      ctx.restore();
    };

    const loop = () => {
      clockRef.current += 1;
      let moving = false;
      if (keysRef.current.a || keysRef.current.arrowleft) {
        player.x -= 2.6;
        player.facingLeft = true;
        moving = true;
      }
      if (keysRef.current.d || keysRef.current.arrowright) {
        player.x += 2.6;
        player.facingLeft = false;
        moving = true;
      }
      if (keysRef.current.w || keysRef.current.arrowup) {
        player.y -= 2.6;
        moving = true;
      }
      if (keysRef.current.s || keysRef.current.arrowdown) {
        player.y += 2.6;
        moving = true;
      }

      player.x = Math.max(24, Math.min(canvas.width - 24, player.x));
      player.y = Math.max(24, Math.min(canvas.height - 24, player.y));

      ctx.fillStyle = '#05070d';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      drawPlayer(moving ? 'walk' : 'idle');
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [selected, sources]);

  return (
    <div className="w-full h-screen bg-[#05070d] text-white flex flex-col">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between text-sm">
        <div>
          <div className="font-semibold tracking-wide">Between Tones — LPC Sprite Loader</div>
          <div className="text-white/60">Loads your submitted LPC sprites first, fallback sheets second.</div>
        </div>
        <div className="text-xs text-white/70">Use WASD/Arrows to move.</div>
      </div>

      <div className="p-4 flex gap-2 flex-wrap">
        {(Object.entries(CHARACTERS) as Array<[CharacterKey, CharacterDef]>).map(([key, value]) => (
          <button
            key={key}
            onClick={() => setSelected(key)}
            className={`px-3 py-2 rounded-xl border ${selected === key ? 'border-cyan-400 bg-cyan-400/10' : 'border-white/20 bg-white/5'}`}
          >
            {value.name}
          </button>
        ))}
      </div>

      <div className="px-4 text-sm text-white/60">Selected: {selectedDef.name} — {selectedDef.label}</div>
      <div className="flex-1 p-4">
        <canvas ref={canvasRef} width={640} height={420} className="w-full h-full border border-white/10 rounded-2xl" />
      </div>
    </div>
  );
}
