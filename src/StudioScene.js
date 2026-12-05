import {
  ACESFilmicToneMapping, AmbientLight, CanvasTexture, CylinderGeometry,
  DirectionalLight, EquirectangularReflectionMapping, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, WebGLRenderer
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export class StudioScene {
  constructor(view) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.xr.enabled = true;
    view.append(this.renderer.domElement);

    this.scene = new Scene();
    this.scene.environmentIntensity = 0.9;
    this.scene.add(new AmbientLight(0xffffff, 0.38));
    const fill = new DirectionalLight(0xe4faf4, 1.1);
    fill.position.set(-1.5, 2, 1.3);
    this.scene.add(fill);

    this.objectPlacement = new Group();
    this.objectPlacement.name = 'Fixed model pose';
    this.objectPlacement.matrixAutoUpdate = false;
    this.scene.add(this.objectPlacement);

    this.stage = this.createStage();
    this.scene.add(this.stage);
    this.camera = new PerspectiveCamera(35, 1, 0.02, 30);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 0.49;
    this.controls.maxDistance = 1.55;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.resetCamera();

    const fit = () => {
      if (this.renderer.xr.isPresenting) return;
      const { clientWidth, clientHeight } = view;
      if (!clientWidth || !clientHeight) return;
      this.renderer.setSize(clientWidth, clientHeight, false);
      this.camera.aspect = clientWidth / clientHeight;
      this.camera.updateProjectionMatrix();
    };
    this.resizeObserver = new ResizeObserver(fit);
    this.resizeObserver.observe(view);
    this.renderer.xr.addEventListener('sessionend', fit);
    fit();
  }

  createStage() {
    const stage = new Group();
    const deck = new Mesh(
      new CylinderGeometry(0.246, 0.26, 0.044, 96),
      new MeshStandardMaterial({ color: 0x445752, roughness: 0.72, metalness: 0.19 })
    );
    deck.position.y = -0.024;
    stage.add(deck);

    const lip = new Mesh(
      new CylinderGeometry(0.252, 0.251, 0.002, 96),
      new MeshStandardMaterial({ color: 0x74928a, metalness: 0.55, roughness: 0.40 })
    );
    lip.position.y = -0.019;
    stage.add(lip);

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    const shadow = context.createRadialGradient(64, 64, 12, 64, 64, 63);
    shadow.addColorStop(0, 'rgba(0, 0, 0, .66)');
    shadow.addColorStop(0.6, 'rgba(0, 0, 0, .28)');
    shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = shadow;
    context.fillRect(0, 0, 128, 128);
    const contact = new Mesh(
      new PlaneGeometry(0.39, 0.39),
      new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false })
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0;
    stage.add(contact);
    return stage;
  }

  async loadEnvironment() {
    const map = await new HDRLoader().loadAsync(new URL('../assets/studio.hdr', import.meta.url).href);
    map.mapping = EquirectangularReflectionMapping;
    this.scene.environment = map;
  }

  resetCamera() {
    this.camera.position.set(0.52, 0.37, 0.68);
    this.controls.target.set(0, 0.15, 0);
    this.controls.update();
  }

  setARActive(active) {
    this.stage.visible = !active;
    this.objectPlacement.visible = !active;
    this.controls.enabled = !active;
    if (!active) {
      this.objectPlacement.matrix.identity();
      this.objectPlacement.matrixWorldNeedsUpdate = true;
      this.resetCamera();
    }
  }

  render() {
    if (!this.renderer.xr.isPresenting) this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
