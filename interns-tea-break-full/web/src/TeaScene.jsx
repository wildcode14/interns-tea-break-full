import { useEffect, useRef } from 'react'
import * as THREE from 'three'

function roundedCardTexture(title, sub, accent = '#f59e0b') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320
  const x = c.getContext('2d')
  x.fillStyle = 'rgba(17,18,20,0.96)'; x.beginPath(); x.roundRect(6, 6, 500, 308, 34); x.fill()
  x.strokeStyle = 'rgba(255,255,255,0.28)'; x.lineWidth = 3; x.stroke()
  x.fillStyle = accent; x.beginPath(); x.roundRect(34, 34, 86, 34, 17); x.fill()
  x.fillStyle = '#111'; x.font = '800 19px Inter, sans-serif'; x.fillText('MATCH', 48, 58)
  x.fillStyle = '#fff'; x.font = '800 44px Inter, sans-serif'
  title.split('\n').forEach((line, i) => x.fillText(line, 34, 132 + i * 50))
  x.fillStyle = '#a3a3a3'; x.font = '500 25px Inter, sans-serif'; x.fillText(sub, 34, 262)
  x.fillStyle = accent; x.beginPath(); x.roundRect(34, 282, 150, 10, 5); x.fill()
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4
  return tex
}

export default function TeaScene({ compact = false }) {
  const mountRef = useRef(null)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mount.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x050607, 0.022)
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
    camera.position.set(0, 1.0, compact ? 9.5 : 9.2)

    scene.add(new THREE.AmbientLight(0xffffff, 1.15))
    const key = new THREE.PointLight(0xffb020, 170, 34); key.position.set(-4, 5, 6); scene.add(key)
    const rim = new THREE.PointLight(0xff5a1f, 120, 32); rim.position.set(5, 2, 4); scene.add(rim)
    const cool = new THREE.PointLight(0x7dd3fc, 60, 28); cool.position.set(0, -3, 6); scene.add(cool)

    const world = new THREE.Group(); scene.add(world)
    const cupGroup = new THREE.Group(); cupGroup.position.set(0, -0.25, 0); cupGroup.scale.setScalar(1.18); world.add(cupGroup)

    // Cup body: lathe profile gives a real curved ceramic silhouette.
    const profile = []
    ;[[0.02,-1.15],[0.72,-1.12],[1.02,-0.92],[1.22,-0.35],[1.32,0.35],[1.38,0.92],[1.34,1.02],[1.18,0.96],[1.1,0.35],[0.98,-0.45],[0.72,-0.82],[0.02,-0.86]]
      .forEach(([a,b]) => profile.push(new THREE.Vector2(a,b)))
    const cup = new THREE.Mesh(
      new THREE.LatheGeometry(profile, 72),
      new THREE.MeshPhysicalMaterial({ color: 0xf7ead7, roughness: 0.18, metalness: 0.02, clearcoat: 0.85, clearcoatRoughness: 0.18, side: THREE.DoubleSide })
    )
    cupGroup.add(cup)

    const tea = new THREE.Mesh(
      new THREE.CircleGeometry(1.14, 64),
      new THREE.MeshPhysicalMaterial({ color: 0x8a3b08, roughness: 0.08, metalness: 0.05, clearcoat: 1 })
    )
    tea.rotation.x = -Math.PI / 2; tea.position.y = 0.88; cupGroup.add(tea)

    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.13, 24, 64, Math.PI * 1.25),
      cup.material
    )
    handle.position.set(1.38, 0.05, 0); handle.rotation.z = -Math.PI * 0.62; cupGroup.add(handle)

    const saucer = new THREE.Mesh(
      new THREE.CylinderGeometry(1.85, 1.25, 0.16, 72),
      new THREE.MeshPhysicalMaterial({ color: 0x1c1917, roughness: 0.22, metalness: 0.35, clearcoat: 0.7 })
    )
    saucer.position.y = -1.28; cupGroup.add(saucer)

    const saucerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.86, 0.035, 12, 96),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    )
    saucerRing.rotation.x = Math.PI / 2; saucerRing.position.y = -1.18; cupGroup.add(saucerRing)

    // Orbit rings around the cup.
    const rings = []
    ;[[2.35,0xf59e0b,0.018],[2.75,0xff5a1f,0.012],[3.15,0xffffff,0.008]].forEach(([r,color,tube],i)=>{
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r,tube,10,160), new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.55-i*0.13}))
      ring.rotation.set(Math.PI/2.25+i*0.22, i*0.35, i*0.5); cupGroup.add(ring); rings.push(ring)
    })

    // Floating 3D project cards with real canvas-texture faces.
    const cards = []
    const cardData = [
      ['AI Chatbot\nfor Admissions','98% match · VVCE',-3.6,1.65,-0.8,-0.18],
      ['Smart Canteen\nQueue Predictor','92% match · 7 days',-4.15,-0.75,0.35,0.16],
      ['Fest Branding\nKit','89% match · Design',3.95,2.15,-1.15,-0.22],
      ['Skill\nPassport','+250 XP · Verified',4.25,-1.35,0.15,0.2],
    ]
    cardData.forEach(([title,sub,x,y,z,ry],i)=>{
      const mat = new THREE.MeshPhysicalMaterial({ map: roundedCardTexture(title,sub,i%2?'#fb923c':'#fbbf24'), roughness:0.32, metalness:0.05, clearcoat:0.55, transparent:true, opacity:0.96 })
      const card = new THREE.Mesh(new THREE.BoxGeometry(1.95,1.22,0.055), [new THREE.MeshStandardMaterial({color:0x17181b}),new THREE.MeshStandardMaterial({color:0x17181b}),new THREE.MeshStandardMaterial({color:0x17181b}),new THREE.MeshStandardMaterial({color:0x17181b}),mat,new THREE.MeshStandardMaterial({color:0x111214})])
      card.position.set(compact ? x*0.55 : x, y, z); card.rotation.y = ry; card.userData = { baseY:y, phase:i*1.37 }
      world.add(card); cards.push(card)
    })

    // Steam: animated tube curves that sway and fade.
    const steam = []
    for (let i=0;i<5;i++) {
      const pts=[]; for(let j=0;j<=24;j++){const t=j/24;pts.push(new THREE.Vector3(Math.sin(t*5+i)*0.18*t, t*2.25, Math.cos(t*4+i)*0.1*t))}
      const tube=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),48,0.025,8),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.2}))
      tube.position.set((i-2)*0.28,1.02,0); tube.userData.phase=i*1.2; cupGroup.add(tube); steam.push(tube)
    }

    // Particle field: tea-light sparks / stars with depth.
    const count = compact ? 260 : 650
    const pos = new Float32Array(count*3), col = new Float32Array(count*3)
    const palette=[new THREE.Color(0xfbbf24),new THREE.Color(0xff5a1f),new THREE.Color(0xffffff),new THREE.Color(0x7dd3fc)]
    for(let i=0;i<count;i++){
      pos[i*3]=(Math.random()-0.5)*17; pos[i*3+1]=(Math.random()-0.5)*9; pos[i*3+2]=(Math.random()-0.5)*7-1
      const c=palette[Math.floor(Math.random()*palette.length)]; col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b
    }
    const pGeo=new THREE.BufferGeometry(); pGeo.setAttribute('position',new THREE.BufferAttribute(pos,3)); pGeo.setAttribute('color',new THREE.BufferAttribute(col,3))
    const particles=new THREE.Points(pGeo,new THREE.PointsMaterial({size:0.045,vertexColors:true,transparent:true,opacity:0.85,depthWrite:false,blending:THREE.AdditiveBlending}))
    world.add(particles)

    // Glowing orbs for depth.
    const orbs=[]
    ;[[-2.2,2.7,-2,0.16,0xf59e0b],[1.1,-2.4,-1,0.11,0xff5a1f],[-5,-2,-2.5,0.2,0x7dd3fc],[5.4,0.4,-2.2,0.13,0xfbbf24]].forEach(([x,y,z,r,color],i)=>{
      const orb=new THREE.Mesh(new THREE.SphereGeometry(r,32,32),new THREE.MeshBasicMaterial({color}))
      orb.position.set(x,y,z); orb.userData={baseY:y,phase:i*1.6}; world.add(orb); orbs.push(orb)
    })

    let mx=0,my=0,tx=0,ty=0,scrollP=0,visible=true,raf=0,dragging=false,dragX=0,dragY=0,dragRotY=0,dragRotX=0,velY=0
    const onPointer=e=>{tx=(e.clientX/window.innerWidth-0.5)*2;ty=(e.clientY/window.innerHeight-0.5)*2}
    const onScroll=()=>{scrollP=THREE.MathUtils.clamp(window.scrollY/Math.max(1,window.innerHeight*1.15),0,1)}
    const resize=()=>{const w=mount.clientWidth||1,h=mount.clientHeight||1;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
    const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting},{threshold:0.02}); io.observe(mount)
    resize(); onScroll()
    window.addEventListener('pointermove',onPointer,{passive:true})
    const onDown=e=>{dragging=true;dragX=e.clientX;dragY=e.clientY}
    const onDrag=e=>{if(!dragging)return;velY=(e.clientX-dragX)*0.008;dragRotY+=velY;dragRotX=THREE.MathUtils.clamp(dragRotX+(e.clientY-dragY)*0.004,-0.55,0.55);dragX=e.clientX;dragY=e.clientY}
    const onUp=()=>{dragging=false}
    mount.addEventListener('pointerdown',onDown);window.addEventListener('pointermove',onDrag,{passive:true});window.addEventListener('pointerup',onUp)
    window.addEventListener('scroll',onScroll,{passive:true})
    window.addEventListener('resize',resize)

    const clock=new THREE.Clock()
    const render=()=>{
      const t=clock.getElapsedTime()
      mx+=(tx-mx)*0.045; my+=(ty-my)*0.045
      if(!reduced){
        if(!dragging){dragRotY+=velY;velY*=0.94} cupGroup.rotation.y=Math.sin(t*0.42)*0.22+mx*0.22+dragRotY+scrollP*Math.PI*1.65
        cupGroup.rotation.x=my*0.08+dragRotX+Math.sin(scrollP*Math.PI)*0.28
        cupGroup.position.y=-0.25+Math.sin(t*1.15)*0.13+Math.sin(scrollP*Math.PI)*0.55
        cupGroup.position.x=Math.sin(scrollP*Math.PI*2)*0.55
        rings.forEach((r,i)=>{r.rotation.z=t*(0.16+i*0.07)*(i%2?-1:1);r.rotation.x=Math.PI/2.25+Math.sin(t*0.5+i)*0.16})
        cards.forEach((c,i)=>{c.position.y=c.userData.baseY+Math.sin(t*0.9+c.userData.phase)*0.17;c.rotation.y+=Math.sin(t*0.7+i)*0.0016;c.rotation.x=Math.cos(t*0.6+i)*0.055})
        steam.forEach((s,i)=>{s.rotation.z=Math.sin(t*1.25+s.userData.phase)*0.13;s.material.opacity=0.13+Math.sin(t*1.7+i)*0.07;s.scale.y=1+Math.sin(t*0.9+i)*0.08})
        orbs.forEach(o=>{o.position.y=o.userData.baseY+Math.sin(t*1.3+o.userData.phase)*0.2})
        particles.rotation.y=t*0.018+mx*0.08; particles.rotation.x=my*0.035
        tea.rotation.z=t*0.12
      }
      camera.position.x=mx*0.85
      camera.position.y=1.15-my*0.55+scrollP*0.7
      camera.position.z=(compact?9.5:9.2)-Math.sin(scrollP*Math.PI)*1.7
      camera.lookAt(0,0.15,0)
      renderer.render(scene,camera)
    }
    const loop=()=>{raf=requestAnimationFrame(loop);if(visible&&!document.hidden)render()}
    if(reduced){render()}else{loop()}

    return ()=>{
      cancelAnimationFrame(raf); io.disconnect()
      window.removeEventListener('pointermove',onPointer);mount.removeEventListener('pointerdown',onDown);window.removeEventListener('pointermove',onDrag);window.removeEventListener('pointerup',onUp);window.removeEventListener('scroll',onScroll);window.removeEventListener('resize',resize)
      scene.traverse(o=>{o.geometry?.dispose?.();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{m?.map?.dispose?.();m?.dispose?.()})})
      renderer.dispose(); mount.removeChild(renderer.domElement)
    }
  },[compact])

  return <div ref={mountRef} className={`teaScene ${compact?'compact':''}`} aria-hidden="true"/>
}
