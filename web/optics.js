import * as T from "./three-module.js";

// Reuse the last world pass while only the foreground hand is moving. The
// depth buffer comes from the real table lens, so focus follows the table.
export function optics(renderer, world, lens, small) {
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: small ? 0 : Math.min(2, renderer.capabilities.maxSamples),
  });
  target.texture.colorSpace = T.SRGBColorSpace;
  const screen = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const resolution = new T.Vector2();
  const material = new T.ShaderMaterial({
    uniforms: {
      colorMap: { value: target.texture },
      depthMap: { value: target.depthTexture },
      size: { value: resolution },
      focus: { value: 1.8 },
      blur: { value: 1 },
      clip: { value: new T.Vector2(lens.near, lens.far) },
    },
    depthWrite: false,
    depthTest: false,
    vertexShader: `
     varying vec2 tex;
     void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}
   `,
    fragmentShader: `
    varying vec2 tex;
    uniform sampler2D colorMap, depthMap;
    uniform vec2 size,clip;
    uniform float focus,blur;
    void main(){
      float depth=texture2D(depthMap,tex).x;
      float dist=clip.x*clip.y/(clip.y-depth*(clip.y-clip.x));
      float coc=blur*smoothstep(.93,2.75,dist-focus);
      vec3 col=texture2D(colorMap,tex).rgb;
      if(coc>.03){
        vec2 radius=vec2(size.y/size.x,1.)*coc*.006;
        vec2 dir=vec2(1.,0.);
        const int steps=${small ? 6 : 14};
        for(int i=0;i<steps;i++){
          dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
          vec2 offset=dir*radius*sqrt((float(i)+.5)/float(steps));
          col+=texture2D(colorMap,tex+offset).rgb;
        }
        col/=float(steps+1);
      }
      vec2 p=tex-vec2(.5,.52);
      col*=1.055-.52*dot(p,p);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }
   `,
  });
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), material));
  let dirty = true;
  function refresh() {
    dirty = true;
  }
  return {
    refresh,
    dispose() {
      target.dispose();
      screen.children[0].geometry.dispose();
      material.dispose();
    },
    setQuality(quality) {
      const samples =
        small || quality === 0
          ? 0
          : Math.min(quality === 2 ? 4 : 2, renderer.capabilities.maxSamples);
      if (samples !== target.samples) {
        target.dispose();
        target.samples = samples;
      }
      material.uniforms.blur.value = quality === 0 ? 0 : 1;
      refresh();
    },
    draw(tour = false) {
      if (dirty) {
        renderer.getDrawingBufferSize(resolution);
        target.setSize(resolution.x, resolution.y);
        material.uniforms.focus.value = tour
          ? lens.far
          : lens.position.length();
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(world, lens);
        renderer.setRenderTarget(null);
        dirty = false;
      }
      renderer.clear();
      renderer.render(screen, camera);
    },
  };
}
