import * as THREE from "three";

export interface VorakMaterials {
  obsidian: THREE.MeshStandardMaterial;
  charcoal: THREE.MeshStandardMaterial;
  gunmetal: THREE.MeshStandardMaterial;
  metallicGrey: THREE.MeshStandardMaterial;
  mutedIron: THREE.MeshStandardMaterial;
  agedSilver: THREE.MeshStandardMaterial;
  faceplate: THREE.MeshStandardMaterial;
  crimsonCore: THREE.MeshStandardMaterial;
  crimsonEyes: THREE.MeshStandardMaterial;
  crimsonVein: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function createForgedTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const n = hash - Math.floor(hash);
        const shade = Math.floor(110 + n * 38);
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.fillRect(x, y, 4, 4);
      }
    }
    ctx.strokeStyle = "rgba(35,35,35,0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createVorakMaterials(): VorakMaterials {
  const forgedMap = createForgedTexture();

  const obsidian = new THREE.MeshStandardMaterial({
    color: 0x1b1b21,
    roughness: 0.48,
    metalness: 0.42,
    bumpMap: forgedMap,
    bumpScale: 0.03,
  });

  const charcoal = new THREE.MeshStandardMaterial({
    color: 0x26262d,
    roughness: 0.64,
    metalness: 0.28,
    bumpMap: forgedMap,
    bumpScale: 0.02,
  });

  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x363842,
    roughness: 0.42,
    metalness: 0.62,
    bumpMap: forgedMap,
    bumpScale: 0.018,
  });

  const metallicGrey = new THREE.MeshStandardMaterial({
    color: 0x52535c,
    roughness: 0.38,
    metalness: 0.68,
  });

  const mutedIron = new THREE.MeshStandardMaterial({
    color: 0x67656d,
    roughness: 0.44,
    metalness: 0.64,
  });

  const agedSilver = new THREE.MeshStandardMaterial({
    color: 0x989496,
    roughness: 0.34,
    metalness: 0.74,
  });

  const faceplate = new THREE.MeshStandardMaterial({
    color: 0x050507,
    roughness: 0.75,
    metalness: 0.2,
  });

  const crimsonCore = new THREE.MeshStandardMaterial({
    color: 0xff2838,
    emissive: new THREE.Color(0xff1828),
    emissiveIntensity: 2.8,
    roughness: 0.18,
    metalness: 0.05,
  });

  const crimsonEyes = new THREE.MeshStandardMaterial({
    color: 0xff3b4a,
    emissive: new THREE.Color(0xff1e2d),
    emissiveIntensity: 3.6,
    roughness: 0.12,
    metalness: 0.02,
  });

  const crimsonVein = new THREE.MeshStandardMaterial({
    color: 0xc91624,
    emissive: new THREE.Color(0xe61928),
    emissiveIntensity: 1.8,
    roughness: 0.24,
    metalness: 0.12,
  });

  const all = [
    obsidian,
    charcoal,
    gunmetal,
    metallicGrey,
    mutedIron,
    agedSilver,
    faceplate,
    crimsonCore,
    crimsonEyes,
    crimsonVein,
  ];

  return {
    obsidian,
    charcoal,
    gunmetal,
    metallicGrey,
    mutedIron,
    agedSilver,
    faceplate,
    crimsonCore,
    crimsonEyes,
    crimsonVein,
    dispose: () => {
      for (const m of all) m.dispose();
      forgedMap.dispose();
    },
  };
}