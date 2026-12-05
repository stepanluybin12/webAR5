import {
  CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion,
  Raycaster, SRGBColorSpace, Vector3
} from 'three';

// A controller-operated panel for headsets and emulators without DOM Overlay.
export class SpatialControls {
  constructor(actions) {
    this.group = new Group();
    this.group.visible = false;
    this.tiles = [];
    this.raycaster = new Raycaster();
    this.direction = new Vector3();
    this.offset = new Vector3();
    this.orientation = new Quaternion();
    const geometry = new PlaneGeometry(0.156, 0.057);
    actions.forEach(([label, run], index) => {
      const canvas = document.createElement('canvas');
      canvas.width = 312;
      canvas.height = 114;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#172d27';
      ctx.beginPath();
      ctx.roundRect(2, 2, 308, 110, 17);
      ctx.fill();
      ctx.strokeStyle = '#9bdbc2';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#e6faf1';
      ctx.font = 'bold 31px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 156, 57, 284);
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      const tile = new Mesh(geometry, new MeshBasicMaterial({
        map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false
      }));
      tile.position.set((index % 3 - 1) * 0.166, -Math.floor(index / 3) * 0.069, 0);
      tile.renderOrder = 5;
      tile.userData.run = run;
      this.tiles.push(tile);
      this.group.add(tile);
    });
  }

  update(viewerPose) {
    this.group.visible = Boolean(viewerPose);
    if (!viewerPose) return;
    const { position, orientation } = viewerPose.transform;
    this.group.quaternion.copy(orientation);
    this.offset.set(0, -0.29, -0.91).applyQuaternion(this.group.quaternion);
    this.group.position.copy(position).add(this.offset);
    this.group.updateMatrixWorld(true);
  }

  select(rayPose) {
    if (!this.group.visible || !rayPose) return false;
    const { position, orientation } = rayPose.transform;
    this.orientation.copy(orientation);
    this.direction.set(0, 0, -1).applyQuaternion(this.orientation);
    this.raycaster.set(position, this.direction);
    const [hit] = this.raycaster.intersectObjects(this.tiles, false);
    if (!hit) return false;
    hit.object.userData.run();
    return true;
  }
}
