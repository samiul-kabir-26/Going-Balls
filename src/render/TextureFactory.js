import * as THREE from 'three';

export const SKINS = [
  {
    id: 'classic',
    name: 'Classic Striker',
    price: 0,
    swatch: 'linear-gradient(135deg, #ff7b1c 50%, #ffffff 50%)',
    roughness: 0.22,
    metalness: 0.1,
  },
  {
    id: 'basketball',
    name: 'Basketball',
    price: 40,
    swatch: 'radial-gradient(circle at 35% 35%, #fb923c, #c2410c)',
    roughness: 0.65,
    metalness: 0.05,
  },
  {
    id: 'soccer',
    name: 'Soccer Star',
    price: 75,
    swatch: 'radial-gradient(circle at 35% 35%, #ffffff, #334155)',
    roughness: 0.35,
    metalness: 0.08,
  },
  {
    id: 'eightball',
    name: '8-Ball',
    price: 110,
    swatch: 'radial-gradient(circle at 35% 35%, #475569, #020617)',
    roughness: 0.1,
    metalness: 0.2,
  },
  {
    id: 'watermelon',
    name: 'Watermelon',
    price: 150,
    swatch: 'linear-gradient(90deg, #16a34a 45%, #14532d 55%)',
    roughness: 0.3,
    metalness: 0.05,
  },
  {
    id: 'beach',
    name: 'Beach Ball',
    price: 200,
    swatch: 'conic-gradient(#ef4444, #facc15, #3b82f6, #ffffff, #ef4444)',
    roughness: 0.15,
    metalness: 0.05,
  },
  {
    id: 'cyber',
    name: 'Cyber Neon',
    price: 280,
    swatch: 'radial-gradient(circle, #06b6d4, #0f172a 75%)',
    roughness: 0.2,
    metalness: 0.6,
    emissive: 0x083344,
  },
  {
    id: 'gold',
    name: 'Golden Orb',
    price: 400,
    swatch: 'radial-gradient(circle at 30% 30%, #fef08a, #eab308 60%, #854d0e)',
    roughness: 0.16,
    metalness: 0.88,
  },
  {
    id: 'earth',
    name: 'Planet Earth',
    price: 550,
    swatch: 'radial-gradient(circle at 40% 40%, #4ade80 28%, #0284c7 65%)',
    roughness: 0.4,
    metalness: 0.1,
  },
];

const textureCache = new Map();

function makeCanvas(w, h, drawFn) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function getTrackWoodTexture() {
  if (textureCache.has('trackWood')) return textureCache.get('trackWood');
  const tex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d9a066';
    ctx.fillRect(0, 0, w, h);
    const planks = 4;
    const pw = w / planks;
    for (let i = 0; i < planks; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#dfb07c' : '#cf9458';
      ctx.fillRect(i * pw + 2, 0, pw - 4, h);
      ctx.fillStyle = 'rgba(110, 62, 22, 0.28)';
      ctx.fillRect(i * pw, 0, 2, h);
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, 0, 10, h);
    ctx.fillRect(w - 10, 0, 10, h);
  });
  if (tex) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  textureCache.set('trackWood', tex);
  return tex;
}

export function getBoostPadTexture() {
  if (textureCache.has('boostPad')) return textureCache.get('boostPad');
  const tex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let y = 55; y <= 230; y += 85) {
      ctx.beginPath();
      ctx.moveTo(40, y + 36);
      ctx.lineTo(w / 2, y - 28);
      ctx.lineTo(w - 40, y + 36);
      ctx.stroke();
    }
  });
  if (tex) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  textureCache.set('boostPad', tex);
  return tex;
}

export function getCheckerTexture() {
  if (textureCache.has('checker')) return textureCache.get('checker');
  const tex = makeCanvas(256, 256, (ctx, w, h) => {
    const cells = 8;
    const cw = w / cells;
    for (let r = 0; r < cells; r += 1) {
      for (let c = 0; c < cells; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#0f172a';
        ctx.fillRect(c * cw, r * cw, cw, cw);
      }
    }
  });
  if (tex) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  textureCache.set('checker', tex);
  return tex;
}

export function getHazardTexture() {
  if (textureCache.has('hazard')) return textureCache.get('hazard');
  const tex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#18181b';
    for (let i = -h; i < w + h; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 32, 0);
      ctx.lineTo(i - h + 32, h);
      ctx.lineTo(i - h, h);
      ctx.closePath();
      ctx.fill();
    }
  });
  if (tex) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  textureCache.set('hazard', tex);
  return tex;
}

/**
 * Generates a procedural equirectangular ball skin texture.
 * @param {string} skinId
 * @returns {THREE.CanvasTexture|null}
 */
export function getBallSkinTexture(skinId) {
  const key = `skin:${skinId}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const tex = makeCanvas(512, 256, (ctx, w, h) => {
    switch (skinId) {
      case 'basketball': {
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.moveTo(w / 2, 0);
        ctx.lineTo(w / 2, h);
        ctx.moveTo(w / 4, 0);
        ctx.bezierCurveTo(w * 0.35, h * 0.35, w * 0.35, h * 0.65, w / 4, h);
        ctx.moveTo(w * 0.75, 0);
        ctx.bezierCurveTo(w * 0.65, h * 0.35, w * 0.65, h * 0.65, w * 0.75, h);
        ctx.stroke();
        break;
      }
      case 'soccer': {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#0f172a';
        for (let x = 32; x < w; x += 96) {
          for (let y = 32; y < h; y += 84) {
            ctx.beginPath();
            ctx.arc(x + ((y / 84) % 2) * 48, y, 22, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        break;
      }
      case 'eightball': {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 52, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#09090b';
        ctx.font = 'bold 64px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('8', w / 2, h / 2 + 2);
        break;
      }
      case 'watermelon': {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#14532d';
        for (let x = 0; x < w; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + 28, 0);
          ctx.lineTo(x + 20, h);
          ctx.lineTo(x - 8, h);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'beach': {
        const colors = ['#ef4444', '#facc15', '#3b82f6', '#ffffff', '#22c55e', '#f97316'];
        const sw = w / colors.length;
        colors.forEach((c, i) => {
          ctx.fillStyle = c;
          ctx.fillRect(i * sw, 0, sw + 1, h);
        });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, 26);
        ctx.fillRect(0, h - 26, w, 26);
        break;
      }
      case 'cyber': {
        ctx.fillStyle = '#090d16';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 4;
        for (let x = 0; x <= w; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = 0; y <= h; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        break;
      }
      case 'gold': {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.5, '#eab308');
        grad.addColorStop(1, '#ca8a04');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 10;
        ctx.strokeRect(0, h * 0.35, w, h * 0.3);
        break;
      }
      case 'earth': {
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#22c55e';
        const blobs = [
          [100, 90, 52],
          [165, 130, 38],
          [320, 85, 65],
          [390, 145, 42],
          [240, 185, 34],
        ];
        blobs.forEach(([bx, by, br]) => {
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, w, 22);
        ctx.fillRect(0, h - 22, w, 22);
        break;
      }
      case 'classic':
      default: {
        ctx.fillStyle = '#ff6d1a';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, h * 0.37, w, h * 0.26);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, h * 0.35, w, 6);
        ctx.fillRect(0, h * 0.63, w, 6);
        break;
      }
    }
  });

  textureCache.set(key, tex);
  return tex;
}

/**
 * Builds a configured MeshStandardMaterial for a ball skin.
 * @param {string} skinId
 * @returns {THREE.MeshStandardMaterial}
 */
export function createBallMaterial(skinId) {
  const skin = SKINS.find((s) => s.id === skinId) || SKINS[0];
  const map = getBallSkinTexture(skin.id);
  return new THREE.MeshStandardMaterial({
    map,
    roughness: skin.roughness,
    metalness: skin.metalness,
    emissive: new THREE.Color(skin.emissive ?? 0x000000),
  });
}
