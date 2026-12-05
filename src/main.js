import { ModelController } from './ModelController.js';
import { StudioScene } from './StudioScene.js';
import { StudioUI } from './StudioUI.js';
import { SurfaceAR } from './SurfaceAR.js';

const ui = new StudioUI();

async function startStudio() {
  const studio = new StudioScene(document.getElementById('view'));
  const model = new ModelController(studio.objectPlacement);
  const ar = new SurfaceAR(studio, ui);

  const environment = studio.loadEnvironment().catch((error) => {
    console.error('HDR environment:', error);
    return false;
  });
  const catalog = model.load([...ui.model.options].map((option) => option.value));
  const [lighting] = await Promise.all([environment, catalog]);
  ui.bindModel(model);
  model.select(ui.model.value);
  ui.resetCamera.addEventListener('click', () => studio.resetCamera());
  ui.setReady();
  if (lighting === false) ui.previewStatus.textContent = 'Не удалось загрузить HDRI-освещение.';
  studio.renderer.setAnimationLoop((_time, frame) => {
    ar.update(frame);
    studio.render();
  });
  await ar.checkSupport();
}

startStudio().catch((error) => {
  console.error(error);
  ui.previewStatus.textContent = 'Не удалось открыть сцену. Проверьте загрузку файлов и поддержку WebGL 2.';
  ui.availability.textContent = 'AR станет доступна после загрузки сцены.';
});
