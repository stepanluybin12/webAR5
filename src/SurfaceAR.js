import { Group, Matrix4, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { SpatialControls } from './SpatialControls.js';

export class SurfaceAR {
  constructor(studio, ui) {
    this.studio = studio;
    this.ui = ui;
    this.pending = false;
    this.aiming = false;
    this.status = null;

    const geometry = new RingGeometry(0.079, 0.087, 56).rotateX(-Math.PI / 2);
    this.reticle = new Group();
    this.reticle.add(new Mesh(geometry, new MeshBasicMaterial({ color: 0xb7ffe0, toneMapped: false })));
    this.reticle.children[0].position.y = 0.003;
    this.reticle.matrixAutoUpdate = false;
    this.reticle.visible = false;
    this.hitMatrix = new Matrix4();
    this.panel = new SpatialControls([
      ['След. модель', () => ui.cycleModel()],
      ['След. цвет', () => ui.cycleColor()],
      ['Поворот +30°', () => ui.setRotation(Number(ui.rotation.value) + 30)],
      ['Переставить', () => this.reposition()],
      ['Выйти из AR', () => this.stop()]
    ]);
    this.studio.scene.add(this.reticle, this.panel.group);

    ui.enter.addEventListener('click', () => this.start());
    ui.exit.addEventListener('click', () => this.stop());
    ui.reposition.addEventListener('click', () => this.reposition());
    ui.overlay.addEventListener('beforexrselect', (event) => {
      if (event.target.closest?.('[data-xr-ui]')) event.preventDefault();
    });
  }

  async checkSupport() {
    try {
      this.supported = Boolean(window.isSecureContext && await navigator.xr?.isSessionSupported('immersive-ar'));
    } catch {
      this.supported = false;
    }
    this.ui.enter.disabled = !this.supported;
    this.ui.availability.textContent = this.supported
      ? 'Наведите камеру на пол или стол.'
      : (window.isSecureContext ? 'На этом устройстве доступен 3D-предпросмотр.' : 'Для запуска AR откройте страницу по HTTPS.');
  }

  async start() {
    if (!this.supported || this.pending || this.session) return;
    this.pending = true;
    this.ui.enter.disabled = true;
    this.ui.overlay.hidden = false;
    this.ui.availability.textContent = 'Запускаем AR…';
    let session;
    try {
      session = await navigator.xr.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test'],
        optionalFeatures: ['local-floor', 'dom-overlay'],
        domOverlay: { root: this.ui.overlay }
      });
      this.session = session;
      session.addEventListener('end', () => this.reset(session), { once: true });
      const type = await session.requestReferenceSpace('local-floor')
        .then(() => 'local-floor', () => 'local');
      const viewer = await session.requestReferenceSpace('viewer');
      const source = await session.requestHitTestSource({ space: viewer, entityTypes: ['plane'] });
      if (this.session !== session) {
        source.cancel();
        return;
      }
      this.hitSource = source;
      this.studio.renderer.xr.setReferenceSpaceType(type);
      this.studio.setARActive(true);
      await this.studio.renderer.xr.setSession(session);
      if (this.session !== session) return;

      this.hasOverlay = Boolean(session.domOverlayState);
      session.addEventListener('select', (event) => this.select(event));
      this.ui.setARActive(true, this.hasOverlay);
      this.reposition();
    } catch (error) {
      console.error('WebXR session:', error);
      if (session && this.session === session) {
        await session.end().catch(() => {});
        this.reset(session);
      }
      this.ui.overlay.hidden = true;
      this.ui.availability.textContent = 'AR не запустилась. Проверьте доступ к камере и поддержку поиска поверхностей.';
    } finally {
      this.pending = false;
      this.ui.enter.disabled = Boolean(this.session) || !this.supported;
    }
  }

  stop() {
    this.session?.end().catch((error) => console.error('Ending WebXR session:', error));
  }

  reset(session) {
    if (session !== this.session) return;
    this.hitSource?.cancel();
    this.hitSource = null;
    this.session = null;
    this.aiming = false;
    this.status = null;
    this.hasOverlay = false;
    this.reticle.visible = false;
    this.panel.group.visible = false;
    this.studio.setARActive(false);
    this.ui.setARActive(false);
    this.ui.enter.disabled = !this.supported;
    this.ui.availability.textContent = 'Наведите камеру на пол или стол.';
  }

  reposition() {
    if (!this.session) return;
    this.aiming = true;
    this.reticle.visible = false;
    this.setStatus('searching');
  }

  setStatus(status) {
    if (status === this.status) return;
    this.status = status;
    this.ui.setPlacementStatus(status);
  }

  update(frame) {
    if (!this.session || !frame || !this.hitSource) return;
    const reference = this.studio.renderer.xr.getReferenceSpace();
    if (!reference) return;
    if (!this.hasOverlay) this.panel.update(frame.getViewerPose(reference));
    if (!this.aiming) return;

    this.reticle.visible = false;
    for (const result of frame.getHitTestResults(this.hitSource)) {
      const pose = result.getPose(reference);
      if (!pose) continue;
      this.hitMatrix.fromArray(pose.transform.matrix);
      // The hit-test pose's Y axis points along the plane normal.
      if (this.hitMatrix.elements[5] < 0.82) continue;
      this.reticle.matrix.copy(this.hitMatrix);
      this.reticle.matrixWorldNeedsUpdate = true;
      this.reticle.visible = true;
      break;
    }
    this.setStatus(this.reticle.visible ? 'found' : 'searching');
  }

  select(event) {
    const reference = this.studio.renderer.xr.getReferenceSpace();
    if (!reference) return;
    if (!this.hasOverlay && this.panel.select(event.frame.getPose(event.inputSource.targetRaySpace, reference))) return;
    if (!this.aiming || !this.reticle.visible) return;

    // Freeze the model in session coordinates at the last displayed hit.
    const placement = this.studio.objectPlacement;
    placement.matrix.copy(this.reticle.matrix);
    placement.matrixWorldNeedsUpdate = true;
    placement.visible = true;
    this.reticle.visible = false;
    this.aiming = false;
    this.setStatus('placed');
  }
}
