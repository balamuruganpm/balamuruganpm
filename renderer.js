// All models use orthographic projection. Local rotations are applied about each joint.
const {sin, cos} = Math
const X = a => [1,0,0, 0,cos(a),sin(a), 0,-sin(a),cos(a)]
const Y = a => [cos(a),0,-sin(a), 0,1,0, sin(a),0,cos(a)]
const Z = a => [cos(a),sin(a),0, -sin(a),cos(a),0, 0,0,1]
const mul = (a,b) => b.map((_,i) => a[i%3]*b[i-i%3]+a[i%3+3]*b[i-i%3+1]+a[i%3+6]*b[i-i%3+2])
const dirs = {
  pack:[0,.08,-1.65], helmet:[0,.89,0], 'arm-1':[-.94,.06,0], arm1:[.94,.06,0],
  'boot-1':[-.46,-.72,.33], boot1:[.48,-.81,.15], loop:[0,.92,0],
  housing:[0,-.61,-.39], plate:[-.29,-.18,1.77], stand:[0,-.88,0], capsule:[0,.9,.16],
  tray:[0,-.96,0], bar0:[-.35,.77,.1], bar1:[0,.98,.1], bar2:[.33,.84,.1],
  handle:[0,.21,-1.16], 'wing-1':[-1,0,0], wing1:[1,0,0]
}
const zero = [0,0,0]
function pose(name,t,x,kick,move) {
  let pivot=zero, rot=X(0), dy=0
  const sway = sin(t*1.9)*move
  if(name==='helmet') {
    pivot=[0,.91,0]
    rot=mul(Y(.09*sway),Z(.038*sway-.09*kick))
  } else if(name==='arm1') {
    pivot=[.691,-.124,0]
    rot=Z(.1*sway+kick*(.48+.4*sin(t*17)))
  } else if(name==='boot-1') {
    pivot=[-.359,-.948,0]
    rot=X(.085*sway)
  } else if(name==='loop') {
    dy=kick*.43
  } else if(name==='capsule') {
    pivot=[0,.468,0]
    rot=X(.11*sway+kick*.42)
  } else if(name.startsWith('bar')) {
    dy=(.04*move+.4*kick)*(.5+.5*sin(t*5+Number(name[3])*2))
  } else if(name.startsWith('wing')) {
    rot=X((.25*sway+kick*1.9)*(name==='wing1'?1:-1))
  }
  const offset=mul(rot,pivot).map((v,i)=>pivot[i]-v+x*(dirs[name]||zero)[i])
  offset[1]+=dy
  return [rot,offset]
}

// gzip stream, 4-byte JSON size, group table, then indexed interleaved geometry.
export async function loadModel(id) {
  const res=await fetch('./objects/'+id+'.mesh')
  if(!res.ok) throw Error('Missing model')
  const buf=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const len=new DataView(buf).getUint32(0,true)
  const {groups,camera}=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,len)))
  let start=4+len
  const parts=groups.map(([name,n,m])=>{
    const vertices=new Uint8Array(buf,start,n*16)
    const faces=new Uint16Array(buf,start+n*16,m)
    start+=16*n+2*m
    return {name,vertices,faces}
  })
  return {camera,parts}
}

const vertex=`
attribute vec3 pos, normal, color, surface;
attribute float shade;
uniform mat3 matrix;
uniform vec3 offset;
uniform float scale;
varying vec3 N,C,M,P;
varying float ao;
void main(){
  P=matrix*(pos/8000.)+offset;
  gl_Position=vec4(P.xy*scale,-P.z*.15,1.);
  N=matrix*normal;
  C=color;
  M=surface;
  ao=shade;
}`
const fragment=`
precision highp float;
varying vec3 N,C,M,P;
varying float ao;
float boxLight(vec2 uv,vec2 center,vec2 size,float blur){
  vec2 q=abs(uv-center)-size;
  return 1.-smoothstep(-blur,blur,length(max(q,vec2(0.)))+min(max(q.x,q.y),0.));
}
void main(){
  vec3 n=normalize(N);
  vec3 r=reflect(vec3(0.,0.,-1.),n);
  vec3 key=normalize(vec3(-.55,.78,.72));
  vec3 cold=vec3(.44,.70,1.);
  vec3 warm=vec3(1.,.35,.12);
  float metal=M.g, rough=M.r;
  float edge=pow(1.-clamp(n.z,0.,1.),2.5);
  float a=max(0.,dot(n,key));
  float b=max(0.,dot(n,normalize(vec3(.95,.28,.38))));
  float rim=max(0.,dot(n,normalize(vec3(.58,.73,-.45))));
  float bounce=max(0.,dot(n,normalize(vec3(-.9,-.44,-.38))));
  vec3 base=C*C;
  vec3 diffuse=vec3(.16,.185,.25)+a*vec3(1.,.93,.83)+b*vec3(.40,.52,.68)+cold*rim*.6+warm*bounce*.8;
  vec3 light=base*diffuse*(1.-metal*.57)*ao*ao;
  float blur=rough*rough*1.9+.018;
  vec2 uv=r.xy+P.xy*.095;
  float soft=boxLight(uv,vec2(-.34,.59),vec2(.46,.074),blur);
  soft+=.66*boxLight(uv,vec2(.69,.32),vec2(.18,.055),blur);
  float sky=smoothstep(.13,.8,r.y);
  vec3 reflection=vec3(.04,.06,.1)*sky + vec3(.5,.67,1.)*pow(max(0.,-r.y),6.)*.35;
  reflection+=pow(max(0.,dot(key,r)),17.)*.14;
  reflection+=soft*vec3(1.,.985,.95)*max(.0,r.z);
  reflection+=cold*pow(rim,4.)*2.4+warm*pow(bounce,6.)*2.1;
  light+=reflection*(.27+metal*1.38+edge)*(1.-rough)*ao;
  light+=edge*vec3(.1,.14,.18)*ao+base*M.b*9.;
  light+=metal*metal*base*sky*.44;
  gl_FragColor=vec4(pow(light/(1.+.23*light),vec3(.47)),1.);
}`
function gpu(gl){
  const program=gl.createProgram()
  for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const s=gl.createShader(kind)
    gl.shaderSource(s,src)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(program,s)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('3D shader link failed')
  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)
  const loc=name=>gl.getUniformLocation(program,name)
  const matrix=loc('matrix'),offset=loc('offset'),scale=loc('scale')
  const atts=[['pos',3,gl.SHORT,false,0],['normal',3,gl.BYTE,true,6],['shade',1,gl.UNSIGNED_BYTE,true,9],
    ['color',3,gl.UNSIGNED_BYTE,true,10],['surface',3,gl.UNSIGNED_BYTE,true,13]].map(([name,...a])=>[gl.getAttribLocation(program,name),...a])
  const buffer=(type,data)=>{
    const b=gl.createBuffer()
    gl.bindBuffer(type,b)
    gl.bufferData(type,data,gl.STATIC_DRAW)
    return b
  }
  return {
    begin(size,s){
      gl.viewport(0,0,size,size)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniform1f(scale,s)
    },
    draw(part,m,v){
      if(!part.vbo) {
        part.vbo=buffer(gl.ARRAY_BUFFER,part.vertices)
        part.ibo=buffer(gl.ELEMENT_ARRAY_BUFFER,part.faces)
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,part.vbo)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,part.ibo)
      for(const [idx,n,type,norm,off] of atts) {
        gl.enableVertexAttribArray(idx)
        gl.vertexAttribPointer(idx,n,type,norm,16,off)
      }
      gl.uniformMatrix3fv(matrix,false,m)
      gl.uniform3fv(offset,v)
      gl.drawElements(gl.TRIANGLES,part.faces.length,gl.UNSIGNED_SHORT,0)
    },
    end(){}
  }
}

export async function renderer(canvas){
  let driver
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true})
  if(gl) driver=gpu(gl)
  else driver=(await import('./software.js')).software(canvas)
  return (model,yaw,pitch,t,split,kick,move)=>{
    const [dist,az,el,roll]=model.camera
    const d=Math.PI/180
    const size=Math.max(1,Math.min(gl?1600:520,Math.round(canvas.clientWidth*Math.min(2,devicePixelRatio))))
    if(canvas.width!==size)canvas.width=canvas.height=size
    const view=mul(Z(-roll*d+.033*sin(1.5*t)*move),mul(X(pitch+el*d),Y(yaw-az*d)))
    driver.begin(size,2/(dist+split*2.12+kick*.24))
    for(const part of model.parts){
      const [rotation,v]=pose(part.name,t,split,kick,move)
      const p=mul(view,v)
      p[1]+=.061*sin(t*1.9)*move
      driver.draw(part,mul(view,rotation),p)
    }
    driver.end()
  }
}
