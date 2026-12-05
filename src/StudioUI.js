const byId = (id) => document.getElementById(id);

export class StudioUI {
  constructor() {
    this.overlay = byId('xr-overlay');
    this.controls = byId('object-controls');
    this.fields = byId('object-fields');
    this.model = byId('model');
    this.rotation = byId('rotation');
    this.angle = byId('angle');
    this.swatches = [...this.controls.querySelectorAll('[data-color]')];
    this.enter = byId('enter-ar');
    this.exit = byId('exit-ar');
    this.reposition = byId('reposition');
    this.resetCamera = byId('reset-camera');
    this.previewStatus = byId('preview-status');
    this.arStatus = byId('ar-status');
    this.availability = byId('ar-availability');
    this.previewStatus.textContent = 'Загружаем модели и освещение…';
    byId('inspector-slot').append(this.controls);
  }

  bindModel(controller) {
    this.controller = controller;
    this.model.addEventListener('change', () => controller.select(this.model.value));
    this.swatches.forEach((swatch) => swatch.addEventListener('click', () => this.setColor(swatch)));
    this.rotation.addEventListener('input', () => this.setRotation(Number(this.rotation.value)));
  }

  setColor(swatch) {
    this.swatches.forEach((button) => button.setAttribute('aria-pressed', String(button === swatch)));
    this.controller.setColor(swatch.dataset.color);
  }

  cycleColor() {
    const index = this.swatches.findIndex((swatch) => swatch.getAttribute('aria-pressed') === 'true');
    this.setColor(this.swatches[(index + 1) % this.swatches.length]);
  }

  cycleModel() {
    this.model.selectedIndex = (this.model.selectedIndex + 1) % this.model.options.length;
    this.controller.select(this.model.value);
  }

  setRotation(degrees) {
    const angle = (degrees + 360) % 360;
    this.rotation.value = angle;
    this.angle.value = `${angle}°`;
    this.controller.setRotation(angle);
  }

  setReady() {
    this.fields.disabled = false;
    this.resetCamera.disabled = false;
    this.previewStatus.textContent = 'Перетащите, чтобы осмотреть модель.';
  }

  setARActive(active, hasOverlay = false) {
    // Reuse the same form in both modes so sliders, selection and focus state cannot diverge.
    const host = byId(active && hasOverlay ? 'overlay-controls' : 'inspector-slot');
    host.append(this.controls);
    this.overlay.hidden = !(active && hasOverlay);
    this.overlay.dataset.active = String(active && hasOverlay);
    byId('ar-status').hidden = !active;
    this.reposition.disabled = true;
  }

  setPlacementStatus(state) {
    this.arStatus.textContent = {
      searching: 'Наведите камеру на пол или стол.',
      found: 'Коснитесь экрана, чтобы разместить модель.',
      placed: 'Модель размещена.'
    }[state];
    this.reposition.disabled = state !== 'placed';
  }
}
