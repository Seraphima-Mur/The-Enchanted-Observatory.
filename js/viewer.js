/* Offline WebGL viewer for uncompressed glTF 2.0 binary (.glb) files.
   Supports mesh scene transforms, vertex normals/UVs and embedded base-colour textures.
   Camera rotation and zoom work with mouse, touch, and keyboard. */
(() => {
  const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  const multiply=(a,b)=>{let c=new Float32Array(16);for(let col=0;col<4;col++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)c[col*4+row]+=a[k*4+row]*b[col*4+k];return c};
  const vsub=(a,b)=>a.map((v,i)=>v-b[i]);
  const norm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const transform=(m,v)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]];
  function nodeMatrix(n){
    if(n.matrix)return new Float32Array(n.matrix);
    let [x,y,z,w]=n.rotation||[0,0,0,1], [sx,sy,sz]=n.scale||[1,1,1], [tx,ty,tz]=n.translation||[0,0,0];
    return new Float32Array([(1-2*y*y-2*z*z)*sx,(2*x*y+2*z*w)*sx,(2*x*z-2*y*w)*sx,0,(2*x*y-2*z*w)*sy,(1-2*x*x-2*z*z)*sy,(2*y*z+2*x*w)*sy,0,(2*x*z+2*y*w)*sz,(2*y*z-2*x*w)*sz,(1-2*x*x-2*y*y)*sz,0,tx,ty,tz,1]);
  }
  function perspective(aspect,near,far){const f=1/Math.tan(Math.PI/8);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0])}
  function lookAt(eye,target){const z=norm(vsub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
  function readGlb(bytes){
    const view=new DataView(bytes);
    if(view.byteLength<20||view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2)throw Error('Please use a glTF 2.0 .glb file.');
    let json,bin;for(let offset=12;offset+8<=bytes.byteLength;){const len=view.getUint32(offset,true),type=view.getUint32(offset+4,true);offset+=8;if(offset+len>bytes.byteLength)throw Error('Invalid GLB chunk.');if(type===0x4e4f534a)json=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,offset,len)).trim());if(type===0x004e4942)bin=bytes.slice(offset,offset+len);offset+=len;}
    if(!json||!bin)throw Error('The model must include an embedded binary buffer.');return {json,bin};
  }
  const format={5120:[1,'getInt8'],5121:[1,'getUint8'],5122:[2,'getInt16'],5123:[2,'getUint16'],5125:[4,'getUint32'],5126:[4,'getFloat32']};
  const components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
  function accessor(json,bin,index,integer=false){
    const a=json.accessors[index],bv=json.bufferViews[a.bufferView];if(a.sparse||!bv||bv.buffer!==0)throw Error('Export the model without mesh compression or sparse accessors.');
    const [size,method]=format[a.componentType],count=components[a.type],stride=bv.byteStride||size*count,base=(bv.byteOffset||0)+(a.byteOffset||0);
    const data=integer?new Uint32Array(a.count*count):new Float32Array(a.count*count),view=new DataView(bin);
    for(let i=0;i<a.count;i++)for(let j=0;j<count;j++){
      let val=view[method](base+i*stride+j*size,true);
      if(a.normalized&&!integer&&a.componentType!==5126){const bits=size*8;val=a.componentType===5120||a.componentType===5122?Math.max(-1,val/(2**(bits-1)-1)):val/(2**bits-1)}
      data[i*count+j]=val;
    }
    return data;
  }
  function computeNormals(pos,ids){
    const n=new Float32Array(pos.length),point=i=>[pos[i*3],pos[i*3+1],pos[i*3+2]],len=ids?ids.length:pos.length/3;
    for(let i=0;i+2<len;i+=3){const a=ids?ids[i]:i,b=ids?ids[i+1]:i+1,c=ids?ids[i+2]:i+2;const f=cross(vsub(point(b),point(a)),vsub(point(c),point(a)));for(const j of [a,b,c])for(let k=0;k<3;k++)n[j*3+k]+=f[k]}
    for(let i=0;i<n.length;i+=3)n.set(norm([n[i],n[i+1],n[i+2]]),i);
    return n;
  }
  function normalMatrix(m){
    const a=[m[0],m[1],m[2]],b=[m[4],m[5],m[6]],c=[m[8],m[9],m[10]],det=dot(a,cross(b,c))||1;
    return new Float32Array([...cross(b,c).map(x=>x/det),...cross(c,a).map(x=>x/det),...cross(a,b).map(x=>x/det)]);
  }
  const VS=`attribute vec3 aPosition;attribute vec3 aNormal;attribute vec2 aUV;uniform mat4 uVP;uniform mat4 uModel;uniform mat3 uNormalMatrix;varying vec3 vNormal;varying vec2 vUV;void main(){gl_Position=uVP*uModel*vec4(aPosition,1.0);vNormal=normalize(uNormalMatrix*aNormal);vUV=aUV;}`;
  const FS=`precision mediump float;varying vec3 vNormal;varying vec2 vUV;uniform vec4 uColor;uniform sampler2D uTexture;uniform float uHasTex;void main(){vec4 base=uColor;if(uHasTex>0.5)base*=texture2D(uTexture,vUV);if(base.a<0.05)discard;vec3 n=normalize(vNormal);float shade=0.57+0.43*max(dot(n,normalize(vec3(-0.3,0.8,0.9))),0.0);gl_FragColor=vec4(base.rgb*shade,base.a);}`;
  function compile(gl,type,src){const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader}
  function makeProgram(gl){const p=gl.createProgram();gl.attachShader(p,compile(gl,gl.VERTEX_SHADER,VS));gl.attachShader(p,compile(gl,gl.FRAGMENT_SHADER,FS));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
  function makeBuffer(gl,data,target){const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b}
  async function makeTexture(gl,json,bin,index){
    const texture=json.textures[index],img=json.images[texture.source];if(img.bufferView==null)throw Error('Export the model with embedded textures.');
    const v=json.bufferViews[img.bufferView],blob=new Blob([bin.slice(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)],{type:img.mimeType}),url=URL.createObjectURL(blob);
    const image=new Image();try{image.src=url;await image.decode();const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}finally{URL.revokeObjectURL(url)}
  }

  // Canvas software fallback keeps orbit and zoom usable without a WebGL context.
  async function softwareViewer(canvas,controls,status,src){
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('No Canvas renderer is available.');
    const res=await fetch(src);if(!res.ok)throw Error('Model file could not be opened.');
    const {json,bin}=readGlb(await res.arrayBuffer());
    const triangles=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    const visit=(index,parent)=>{
      const n=json.nodes[index],matrix=multiply(parent,nodeMatrix(n));
      if(n.mesh!=null)for(const primitive of json.meshes[n.mesh].primitives){
        if(primitive.mode!=null&&primitive.mode!==4)continue;
        const positions=accessor(json,bin,primitive.attributes.POSITION),ids=primitive.indices!=null?accessor(json,bin,primitive.indices,true):null;
        const color=json.materials?.[primitive.material]?.pbrMetallicRoughness?.baseColorFactor||[.72,.79,.76,1];
        const pts=[];for(let i=0;i<positions.length;i+=3){const pt=transform(matrix,[positions[i],positions[i+1],positions[i+2]]);pts.push(pt);for(let k=0;k<3;k++){min[k]=Math.min(min[k],pt[k]);max[k]=Math.max(max[k],pt[k]);}}
        const count=ids?ids.length:pts.length;
        // Limit software work on very dense meshes. WebGL uses the entire mesh.
        const step=3;
        for(let i=0;i+2<count;i+=step){const a=pts[ids?ids[i]:i],b=pts[ids?ids[i+1]:i+1],c=pts[ids?ids[i+2]:i+2];triangles.push({a,b,c,color,n:norm(cross(vsub(b,a),vsub(c,a)))})}
      }
      for(const child of n.children||[])visit(child,matrix);
    };
    for(const node of json.scenes[json.scene||0].nodes||[])visit(node,identity());
    if(!triangles.length)throw Error('No triangular meshes were found.');
    const center=min.map((v,i)=>(v+max[i])/2),radius=Math.max(.001,Math.hypot(...vsub(max,min))/2);
    let theta=.45,phi=.22,distance=2.65,pointer=null,frame=0;
    function render(){
      if(!canvas.isConnected)return;const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1,960/Math.max(1,r.width),640/Math.max(1,r.height)),w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      ctx.clearRect(0,0,w,h);const eye=[center[0]+radius*distance*Math.cos(phi)*Math.sin(theta),center[1]+radius*distance*Math.sin(phi),center[2]+radius*distance*Math.cos(phi)*Math.cos(theta)],z=norm(vsub(eye,center)),x=norm(cross([0,1,0],z)),y=cross(z,x),scale=h*.5/Math.tan(Math.PI/8);
      const project=pt=>{const q=vsub(pt,eye),depth=-dot(q,z);return [w/2+dot(q,x)*scale/depth,h/2-dot(q,y)*scale/depth,depth]};
      // Per-pixel depth testing prevents hidden surfaces from painting over clothes,
      // hair, or overlapping geometry on devices without WebGL.
      const frame=ctx.createImageData(w,h), pixels=frame.data, depths=new Float32Array(w*h);
      depths.fill(-Infinity);
      const light=norm([-.3,.8,.9]);
      const edge=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
      for(const t of triangles){
        const a=project(t.a),b=project(t.b),c=project(t.c);
        if(Math.min(a[2],b[2],c[2])<=.0001)continue;
        const area=edge(a,b,c[0],c[1]);if(Math.abs(area)<.00001)continue;
        const loX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),
              hiX=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0]))),
              loY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),
              hiY=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));
        const shading=.56+.44*Math.max(0,dot(t.n,light)), rgb=t.color.slice(0,3).map(v=>Math.round(Math.pow(Math.max(0,Math.min(1,v*shading)),1/2.2)*255));
        const invA=1/a[2],invB=1/b[2],invC=1/c[2];
        for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
          const u=edge(b,c,x+.5,y+.5)/area,v=edge(c,a,x+.5,y+.5)/area,q=1-u-v;
          if(u<-.00001||v<-.00001||q<-.00001)continue;
          const depth=u*invA+v*invB+q*invC, i=y*w+x;
          if(depth<=depths[i])continue;
          depths[i]=depth;
          const k=i*4;pixels[k]=rgb[0];pixels[k+1]=rgb[1];pixels[k+2]=rgb[2];pixels[k+3]=255;
        }
      }
      ctx.putImageData(frame,0,0);
    }
    function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(render)}
    function orbit(dx,dy){theta+=dx;phi=Math.max(-1.48,Math.min(1.48,phi+dy));schedule()}
    function zoom(f){distance=Math.max(1.15,Math.min(15,distance*f));schedule()}
    canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointer={x:e.clientX,y:e.clientY}});
    canvas.addEventListener('pointermove',e=>{if(pointer){orbit((e.clientX-pointer.x)*.01,(e.clientY-pointer.y)*.01);pointer={x:e.clientX,y:e.clientY}}});
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>pointer=null);
    canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))},{passive:false});
    canvas.addEventListener('keydown',e=>{const keys={ArrowLeft:()=>orbit(-.15,0),ArrowRight:()=>orbit(.15,0),ArrowUp:()=>orbit(0,.15),ArrowDown:()=>orbit(0,-.15),'+':()=>zoom(.85),'=':()=>zoom(.85),'-':()=>zoom(1.18)};if(keys[e.key]){e.preventDefault();keys[e.key]()}});
    for(const [label,fn] of [['Rotate left',()=>orbit(-.3,0)],['Rotate right',()=>orbit(.3,0)],['Zoom +',()=>zoom(.8)],['Zoom −',()=>zoom(1.25)],['Reset',()=>{theta=.45;phi=.22;distance=2.65;schedule()}]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);controls.append(b)}
    const note=document.createElement('p');note.className='file-note';note.textContent='Software preview: simplified materials because WebGL is unavailable.';controls.after(note);status.remove();new ResizeObserver(schedule).observe(canvas);schedule();
  }
  window.GLBViewer=async function(container,controls,src){
    const canvas=document.createElement('canvas');canvas.tabIndex=0;canvas.setAttribute('aria-label','Interactive 3D model. Use arrow keys to rotate, plus and minus to zoom.');container.append(canvas);
    const status=document.createElement('div');status.className='viewer-status';status.textContent='Loading 3D model…';container.append(status);
    let gl;try{
      gl=canvas.getContext('webgl',{alpha:true,antialias:true});if(!gl){await softwareViewer(canvas,controls,status,src);return;}
      const p=makeProgram(gl);gl.useProgram(p);const loc={};for(const name of ['aPosition','aNormal','aUV'])loc[name]=gl.getAttribLocation(p,name);for(const name of ['uVP','uModel','uNormalMatrix','uColor','uTexture','uHasTex'])loc[name]=gl.getUniformLocation(p,name);
      const response=await fetch(src);if(!response.ok)throw Error('Model file could not be opened.');const {json,bin}=readGlb(await response.arrayBuffer());
      let items=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],textures=new Map();
      const visit=async(index,parent)=>{
        const n=json.nodes[index],matrix=multiply(parent,nodeMatrix(n));
        if(n.mesh!=null)for(const primitive of json.meshes[n.mesh].primitives){
          if(primitive.mode!=null&&primitive.mode!==4)continue;
          if(primitive.extensions?.KHR_draco_mesh_compression)throw Error('Export GLB with Draco compression turned off.');
          const at=primitive.attributes,position=accessor(json,bin,at.POSITION),ids=primitive.indices!=null?accessor(json,bin,primitive.indices,true):null,normal=at.NORMAL!=null?accessor(json,bin,at.NORMAL):computeNormals(position,ids);
          const mat=json.materials?.[primitive.material]?.pbrMetallicRoughness||{},texInfo=mat.baseColorTexture,uvIndex=at['TEXCOORD_'+(texInfo?.texCoord||0)],uv=uvIndex!=null?accessor(json,bin,uvIndex):new Float32Array(position.length/3*2);
          for(let j=0;j<position.length;j+=3){const pt=transform(matrix,[position[j],position[j+1],position[j+2]]);for(let k=0;k<3;k++){min[k]=Math.min(min[k],pt[k]);max[k]=Math.max(max[k],pt[k]);}}
          let tex=null;if(texInfo){if(!textures.has(texInfo.index))textures.set(texInfo.index,await makeTexture(gl,json,bin,texInfo.index));tex=textures.get(texInfo.index)}
          let ib=null,itype=gl.UNSIGNED_SHORT;if(ids){let high=0;for(const id of ids)high=Math.max(high,id);if(high>65535){if(!gl.getExtension('OES_element_index_uint'))throw Error('This model has too many vertices for this device.');itype=gl.UNSIGNED_INT;}ib=makeBuffer(gl,itype===gl.UNSIGNED_INT?ids:new Uint16Array(ids),gl.ELEMENT_ARRAY_BUFFER)}
          items.push({matrix,normalMatrix:normalMatrix(matrix),pos:makeBuffer(gl,position,gl.ARRAY_BUFFER),norm:makeBuffer(gl,normal,gl.ARRAY_BUFFER),uv:makeBuffer(gl,uv,gl.ARRAY_BUFFER),ib,itype,count:ids?ids.length:position.length/3,tex,color:mat.baseColorFactor||[.83,.86,.82,1]});
        }
        for(const child of n.children||[])await visit(child,matrix);
      };
      for(const root of json.scenes[json.scene||0].nodes||[])await visit(root,identity());
      if(!items.length)throw Error('No renderable triangular meshes were found.');
      const center=min.map((v,i)=>(v+max[i])/2),radius=Math.max(.001,Math.hypot(...vsub(max,min))/2);
      let theta=.48,phi=.22,distance=2.65,pointer=null;
      function render(){
        if(!canvas.isConnected)return;
        const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
        if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
        gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
        const eye=[center[0]+radius*distance*Math.cos(phi)*Math.sin(theta),center[1]+radius*distance*Math.sin(phi),center[2]+radius*distance*Math.cos(phi)*Math.cos(theta)];
        gl.uniformMatrix4fv(loc.uVP,false,multiply(perspective(w/h,radius*.015,radius*60),lookAt(eye,center)));
        for(const item of items){
          gl.uniformMatrix4fv(loc.uModel,false,item.matrix);gl.uniformMatrix3fv(loc.uNormalMatrix,false,item.normalMatrix);gl.uniform4fv(loc.uColor,item.color);
          for(const [key,n,size] of [['pos','aPosition',3],['norm','aNormal',3],['uv','aUV',2]]){gl.bindBuffer(gl.ARRAY_BUFFER,item[key]);gl.enableVertexAttribArray(loc[n]);gl.vertexAttribPointer(loc[n],size,gl.FLOAT,false,0,0)}
          gl.uniform1f(loc.uHasTex,item.tex?1:0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,item.tex);gl.uniform1i(loc.uTexture,0);
          if(item.ib){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,item.ib);gl.drawElements(gl.TRIANGLES,item.count,item.itype,0)}else gl.drawArrays(gl.TRIANGLES,0,item.count);
        }
      }
      function orbit(dx,dy){theta+=dx;phi=Math.max(-1.48,Math.min(1.48,phi+dy));render()}
      function zoom(factor){distance=Math.max(1.15,Math.min(15,distance*factor));render()}
      canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointer={x:e.clientX,y:e.clientY}});
      canvas.addEventListener('pointermove',e=>{if(pointer){orbit((e.clientX-pointer.x)*.01,(e.clientY-pointer.y)*.01);pointer={x:e.clientX,y:e.clientY}}});
      for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>pointer=null);
      canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))},{passive:false});
      canvas.addEventListener('keydown',e=>{const ops={ArrowLeft:()=>orbit(-.15,0),ArrowRight:()=>orbit(.15,0),ArrowUp:()=>orbit(0,.15),ArrowDown:()=>orbit(0,-.15),'+':()=>zoom(.85),'=':()=>zoom(.85),'-':()=>zoom(1.18)};if(ops[e.key]){e.preventDefault();ops[e.key]()}});
      for(const [label,fn] of [['Rotate left',()=>orbit(-.3,0)],['Rotate right',()=>orbit(.3,0)],['Zoom +',()=>zoom(.8)],['Zoom −',()=>zoom(1.25)],['Reset',()=>{theta=.48;phi=.22;distance=2.65;render()}]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);controls.append(b)}
      const resize=new ResizeObserver(render);resize.observe(canvas);status.remove();render();
    }catch(e){status.textContent='Unable to display model: '+e.message;console.error(e)}
  };
})();
