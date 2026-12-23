// Small CPU triangle renderer for browsers with hardware acceleration turned off.
// Interpolated depth keeps disassembled parts visible from either side.
export function software(canvas) {
  const ctx=canvas.getContext('2d')
  let n,scale,frame,zbuf,pixels
  const clamp=v=>Math.min(255,Math.max(0,v))
  return {
    begin(size,s){
      if(size!==n){
        n=size
        frame=ctx.createImageData(n,n)
        pixels=frame.data
        zbuf=new Float32Array(n*n)
      }
      scale=n*s*.5
      zbuf.fill(-10)
      pixels.fill(0)
    },
    draw(part,m,off){
      const {vertices:v,faces:f}=part
      if(!part.screen){
        part.screen=new Float32Array(v.length/16*6)
        part.pos=new Int16Array(v.buffer,v.byteOffset,v.length/2)
        part.norm=new Int8Array(v.buffer,v.byteOffset,v.length)
      }
      const {pos:p,norm:h,screen:a}=part
      for(let i=0,j=0;i<v.length;i+=16,j+=6){
        const x=p[i/2]/8000,y=p[i/2+1]/8000,z=p[i/2+2]/8000
        a[j]=n*.5+scale*(m[0]*x+m[3]*y+m[6]*z+off[0])
        a[j+1]=n*.5-scale*(m[1]*x+m[4]*y+m[7]*z+off[1])
        a[j+2]=m[2]*x+m[5]*y+m[8]*z+off[2]
        const r=h[i+6]/127,s=h[i+7]/127,t=h[i+8]/127
        const u=m[0]*r+m[3]*s+m[6]*t,b=m[1]*r+m[4]*s+m[7]*t,w=m[2]*r+m[5]*s+m[8]*t
        const ao=v[i+9]/255
        const diff=(.49+.46*Math.max(0,-.52*u+.71*b+.54*w)+.32*Math.max(0,.91*u+.4*b+.21*w))*ao+v[i+15]*.008
        const spec=ao*(Math.max(0,-.31*u+.39*b+.86*w)**45*165+Math.max(0,.48*u+.22*b+.85*w)**64*98+48*(1-w)**3)
        const edge=(1-w)**3*65
        a[j+3]=clamp(v[i+10]*diff+spec+edge*Math.max(0,-u))
        a[j+4]=clamp(v[i+11]*diff+spec+edge*.48)
        a[j+5]=clamp(v[i+12]*diff+spec+edge*Math.max(0,u)+9)
      }
      for(let i=0;i<f.length;i+=3){
        const j=f[i]*6,k=f[i+1]*6,l=f[i+2]*6
        const x=a[j],y=a[j+1],dx=a[k]-x,dy=a[k+1]-y,ex=a[l]-x,ey=a[l+1]-y
        const area=dx*ey-ex*dy
        if(area>=-.0001)continue
        const x0=Math.max(0,Math.ceil(Math.min(x,a[k],a[l]))), x1=Math.min(n-1,Math.max(x,a[k],a[l]))
        const y0=Math.max(0,Math.ceil(Math.min(y,a[k+1],a[l+1]))), y1=Math.min(n-1,Math.max(y,a[k+1],a[l+1]))
        for(let py=y0;py<=y1;py++){
          for(let px=x0;px<=x1;px++){
            const q=((px-x)*ey-(py-y)*ex)/area
            const r=((py-y)*dx-(px-x)*dy)/area,s=1-r-q
            if(q<-.00001||r<-.00001||s<-.00001)continue
            const zz=s*a[j+2]+q*a[k+2]+r*a[l+2]
            const at=py*n+px
            if(zz<=zbuf[at])continue
            zbuf[at]=zz
            for(let c=0;c<3;c++)pixels[at*4+c]=s*a[j+3+c]+q*a[k+3+c]+r*a[l+3+c]
            pixels[at*4+3]=255
          }
        }
      }
    },
    end(){ctx.putImageData(frame,0,0)}
  }
}
