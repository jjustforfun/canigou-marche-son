import * as THREE from "three";

export interface SignStyle {
  bg?: string;
  fg?: string;
  subBg?: string;
  subFg?: string;
  border?: string;
}

const redraws: (() => void)[] = [];

/** Redessine les enseignes une fois la police chargée. */
export async function refreshSignsWhenFontReady() {
  try {
    await document.fonts.load('900 80px "Montserrat"');
  } catch {
    return;
  }
  redraws.forEach((r) => r());
}

export function clearSigns() {
  redraws.length = 0;
}

/** Enseigne texte : plan texturé par un canvas 2D. */
export function makeSign(width: number, height: number, title: string, sub = "", style: SignStyle = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = Math.round((1024 * height) / width);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // Anisotropie maximale : les enseignes restent nettes en vue rasante, sans crénelage.
  texture.anisotropy = 16;

  const draw = () => {
    const ctx = canvas.getContext("2d")!;
    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = style.bg ?? "#14466b";
    ctx.fillRect(0, 0, W, H);
    if (style.border) {
      ctx.strokeStyle = style.border;
      ctx.lineWidth = H * 0.05;
      ctx.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const fit = (text: string, size: number, maxW: number) => {
      let s = size;
      do {
        ctx.font = `900 ${s}px "Montserrat", "Arial Black", sans-serif`;
        s -= 3;
      } while (ctx.measureText(text).width > maxW && s > 10);
    };
    ctx.fillStyle = style.fg ?? "#ffffff";
    fit(title, H * (sub ? 0.45 : 0.6), W * 0.9);
    ctx.fillText(title, W / 2, H * (sub ? 0.37 : 0.53));
    if (sub) {
      ctx.fillStyle = style.subBg ?? "#1fa6ab";
      ctx.fillRect(W * 0.1, H * 0.65, W * 0.8, H * 0.25);
      ctx.fillStyle = style.subFg ?? "#ffffff";
      fit(sub, H * 0.18, W * 0.75);
      ctx.fillText(sub, W / 2, H * 0.782);
    }
    texture.needsUpdate = true;
  };
  draw();
  redraws.push(draw);

  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, color: 0xdddddd }),
  );
}
