import { Group, MathUtils } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class ModelController {
  constructor(placement) {
    this.pivot = new Group();
    this.pivot.name = 'User rotation';
    placement.add(this.pivot);
    this.loader = new GLTFLoader();
    this.catalog = new Map();
    this.color = '#78bca9';
    this.selected = null;
  }

  async load(ids) {
    await Promise.all(ids.map(async (id) => {
      const url = new URL(`../assets/models/${id}.glb`, import.meta.url);
      const { scene } = await this.loader.loadAsync(url.href);
      const accents = new Set();
      scene.traverse((node) => {
        if (node.isMesh && node.material.name.startsWith('Accent ')) accents.add(node.material);
      });
      this.catalog.set(id, { scene, accents });
    }));
  }

  select(id) {
    const next = this.catalog.get(id);
    if (!next || next === this.selected) return;
    if (this.selected) this.pivot.remove(this.selected.scene);
    this.selected = next;
    this.pivot.add(next.scene);
    this.setColor(this.color);
  }

  setColor(color) {
    this.color = color;
    this.selected?.accents.forEach((material) => material.color.set(color));
  }

  setRotation(degrees) {
    this.pivot.rotation.y = MathUtils.degToRad(degrees);
  }
}
