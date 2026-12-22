/* Dedicated interactive view for one of the original Blender exports.
   Standard model-viewer camera-controls; local Canvas/WebGL fallback for file:// or limited GPUs. */
(async () => {
  const id = new URLSearchParams(location.search).get('id');
  const model = window.PORTFOLIO.models.find(model => model.id === id);
  const stage = document.getElementById('model-container');
  const controls = document.getElementById('model-controls');
  if (!model) {
    stage.textContent = 'Model not found. Return to 3D Graphics to choose a project.';
    return;
  }
  document.title = model.title + ' | The Enchanted Observatory';
  document.getElementById('model-title').textContent = model.title;
  document.getElementById('model-crumb').textContent = model.title;
  document.getElementById('model-concept').textContent = model.concept;
  document.getElementById('model-download').href = model.original;
  for (const [label, value] of [['Tools and techniques', model.tools],['Work performed', model.work],['Author', model.author]]) {
    const p = document.createElement('p');
    const strong = document.createElement('strong');
    strong.textContent = label + ': ';
    p.append(strong, document.createTextNode(value));
    document.getElementById('model-details').append(p);
  }

  let fallback = false;
  function useFallback() {
    if (fallback) return;
    fallback = true;
    stage.replaceChildren();
    controls.replaceChildren();
    const src = location.protocol === 'file:' ? (window.MODEL_DATA?.[model.src] || model.src) : model.src;
    window.GLBViewer(stage, controls, src);
  }
  function button(label, action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', action);
    controls.append(b);
  }
  // Local file URLs disallow JavaScript modules in several browsers.
  if (location.protocol === 'file:') { useFallback(); return; }
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) { useFallback(); return; }
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  const status = document.createElement('p');
  status.className = 'viewer-status';
  status.textContent = 'Loading 3D model…';
  stage.append(status);
  try {
    await import('./vendor/model-viewer.min.js');
    await customElements.whenDefined('model-viewer');
    const viewer = document.createElement('model-viewer');
    viewer.setAttribute('alt', model.title + ' – interactive 3D model');
    viewer.setAttribute('camera-controls', '');
    viewer.setAttribute('touch-action', 'none');
    viewer.setAttribute('interaction-prompt', 'none');
    viewer.setAttribute('loading', 'eager');
    viewer.setAttribute('camera-orbit', '25deg 78deg auto');
    viewer.setAttribute('shadow-intensity', '0.65');
    viewer.setAttribute('exposure', '1');
    viewer.addEventListener('load', () => { status.remove(); }, { once:true });
    viewer.addEventListener('error', useFallback, { once:true });
    viewer.src = model.src;
    stage.prepend(viewer);
    function rotate(delta) {
      const o = viewer.getCameraOrbit();
      viewer.cameraOrbit = (o.theta + delta) + 'rad ' + o.phi + 'rad ' + o.radius + 'm';
    }
    function zoom(factor) {
      const o = viewer.getCameraOrbit();
      viewer.cameraOrbit = o.theta + 'rad ' + o.phi + 'rad ' + (o.radius * factor) + 'm';
    }
    button('Rotate left', () => rotate(-0.35));
    button('Rotate right', () => rotate(0.35));
    button('Zoom +', () => zoom(0.8));
    button('Zoom −', () => zoom(1.25));
    button('Reset', () => {
      viewer.cameraOrbit = '25deg 78deg auto';
      viewer.cameraTarget = 'auto auto auto';
      viewer.fieldOfView = 'auto';
      viewer.jumpCameraToGoal();
    });
    setTimeout(() => { if (!viewer.loaded && viewer.isConnected) useFallback(); }, 12000);
  } catch (error) {
    console.warn('Using the offline viewer:', error);
    useFallback();
  }
})();
