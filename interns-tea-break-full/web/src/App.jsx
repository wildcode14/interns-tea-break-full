import React,{useEffect,useMemo,useRef,useState} from 'react';
import TeaScene from './TeaScene.jsx';
const API=import.meta.env.VITE_API_URL||'http://127.0.0.1:8000';
async function api(path,opts={},token){const r=await fetch(API+path,{headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...opts});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.detail||'Request failed');return d;}
const roleLabel={admin:'Admin',provider:'College / Provider',intern:'Intern / User',teacher:'Teacher / Mentor'};
const demos=[['Intern','intern@demo.com','demo123'],['College','college@demo.com','demo123'],['Teacher','teacher@demo.com','demo123'],['Admin','admin@demo.com','admin123']];
function go(id){document.getElementById(id)?.scrollIntoView({behavior:'smooth',block:'start'});}
function Magnetic({children,className='',onClick}){const ref=useRef(null);return <button ref={ref} className={`btn magnetic ${className}`} onClick={onClick}
 onMouseMove={e=>{const r=ref.current.getBoundingClientRect();ref.current.style.transform=`translate(${(e.clientX-r.left-r.width/2)*.12}px,${(e.clientY-r.top-r.height/2)*.22}px)`}}
 onMouseLeave={()=>ref.current.style.transform=''}>{children}</button>;}

export default function App(){
 const [projects,setProjects]=useState([]),[leader,setLeader]=useState([]),[colleges,setColleges]=useState([]),[q,setQ]=useState(''),[cat,setCat]=useState('All'),[toast,setToast]=useState('');
 const [token,setToken]=useState(localStorage.getItem('itb_token')||''),[user,setUser]=useState(()=>{try{return JSON.parse(localStorage.getItem('itb_user')||'null')}catch{return null}});
 const [auth,setAuth]=useState({name:'',email:'intern@demo.com',password:'demo123',role:'intern',org:'',skills:''}),[mode,setMode]=useState('login');
 const [apps,setApps]=useState([]),[admin,setAdmin]=useState(null),[passport,setPassport]=useState(null),[selected,setSelected]=useState(null),[msgs,setMsgs]=useState([]),[tasks,setTasks]=useState([]),[msg,setMsg]=useState(''),[task,setTask]=useState('');
 const [tab,setTab]=useState('overview'),[palette,setPalette]=useState(false),[palQ,setPalQ]=useState(''),[fb,setFb]=useState({to_id:'',rating:5,body:''}),[busy,setBusy]=useState('');
 const [form,setForm]=useState({title:'',org:'',description:'',skills:'',category:'Web App',duration:'2 weeks',stipend:'Certificate'});
 const toastTimer=useRef(null);
 const show=m=>{setToast(m);clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(''),4200);};
 async function load(){try{const [p,l,c]=await Promise.all([api('/api/projects?q='+encodeURIComponent(q)),api('/api/leaderboard'),api('/api/colleges')]);setProjects(p);setLeader(l);setColleges(c);}catch(e){show('Backend waking up / not reachable: '+e.message+' — wait 50s and tap Refresh.');}}
 useEffect(()=>{const t=setTimeout(load,250);return()=>clearTimeout(t)},[q]);
 async function loadDash(){if(!token)return;try{setApps(await api('/api/applications',{},token));const ps=await api('/api/passport',{},token);setPassport(ps);if(ps?.user){setUser(ps.user);localStorage.setItem('itb_user',JSON.stringify(ps.user));}if(user?.role==='admin')setAdmin(await api('/api/admin/stats',{},token));}catch(e){show(e.message)}}
 useEffect(()=>{loadDash()},[token]);
 // Scroll reveal + cursor glow + Ctrl/Cmd+K palette (Raycast signature)
 useEffect(()=>{const io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&e.target.classList.add('in')),{threshold:.12});
  document.querySelectorAll('.reveal').forEach(el=>io.observe(el));
  const glow=e=>document.documentElement.style.setProperty('--mx',e.clientX+'px')||document.documentElement.style.setProperty('--my',e.clientY+'px');
  const key=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setPalette(p=>!p);}if(e.key==='Escape')setPalette(false);};
  window.addEventListener('pointermove',glow,{passive:true});window.addEventListener('keydown',key);
  return()=>{io.disconnect();window.removeEventListener('pointermove',glow);window.removeEventListener('keydown',key)};},[projects,user,selected,tab]);
 async function doAuth(payload,modeUsed){setBusy('auth');try{const d=await api(modeUsed==='login'?'/api/auth/login':'/api/auth/register',{method:'POST',body:JSON.stringify(payload)});setToken(d.token);setUser(d.user);localStorage.setItem('itb_token',d.token);localStorage.setItem('itb_user',JSON.stringify(d.user));setTab('overview');show('Welcome '+d.user.name+' — '+roleLabel[d.user.role]);setTimeout(()=>go('dashboard'),80);}catch(e){show(e.message)}finally{setBusy('')}}
 const submitAuth=e=>{e.preventDefault();doAuth(auth,mode);};
 const quickLogin=(email,password)=>{setMode('login');setAuth(a=>({...a,email,password}));doAuth({email,password},'login');};
 function logout(){setToken('');setUser(null);setSelected(null);setApps([]);setAdmin(null);setPassport(null);localStorage.removeItem('itb_token');localStorage.removeItem('itb_user');show('Logged out');window.scrollTo({top:0,behavior:'smooth'});}
 function joinAs(role){if(user){setTab(role==='provider'&&['provider','teacher','admin'].includes(user.role)?'post':'overview');go('dashboard');return;}setMode('register');setAuth(a=>({...a,role,email:'',password:''}));show('Create free '+roleLabel[role]+' account');go('join');}
 function postProjectCTA(){if(user&&['provider','teacher','admin'].includes(user.role)){setTab('post');go('dashboard');}else if(user){show('Intern account cannot post projects — logout and join as College / Provider or Teacher.');go('join');}else joinAs('provider');}
 async function apply(p){if(!user){show('Login as Intern first — demo login is one tap below.');go('join');return;}if(user.role!=='intern'){show('Only Intern accounts can apply. You are '+roleLabel[user.role]+'.');return;}setBusy('apply'+p.id);try{await api(`/api/projects/${p.id}/apply`,{method:'POST',body:JSON.stringify({message:'I want to build this project and earn Skill Passport XP.'})},token);show('Applied to “'+p.title+'” +10 XP');await load();await loadDash();}catch(e){show(e.message)}finally{setBusy('')}}
 async function createProject(e){e.preventDefault();try{await api('/api/projects',{method:'POST',body:JSON.stringify(form)},token);show('Project published — interns can apply now');setForm({title:'',org:'',description:'',skills:'',category:'Web App',duration:'2 weeks',stipend:'Certificate'});await load();setTab('myprojects');go('projects');}catch(e){show(e.message)}}
 async function setAppStatus(id,status){try{await api(`/api/applications/${id}`,{method:'PATCH',body:JSON.stringify({status})},token);show('Application '+status);loadDash();}catch(e){show(e.message)}}
 async function openWorkspace(p){if(!user){show('Login first to open workspace');go('join');return;}setSelected(p);setFb(f=>({...f,to_id:p.owner_id||''}));try{setMsgs(await api(`/api/projects/${p.id}/messages`,{},token));setTasks(await api(`/api/projects/${p.id}/tasks`,{},token));setTimeout(()=>go('workspace'),60);}catch(e){show(e.message)}}
 async function sendMsg(){if(!msg.trim())return show('Type a message first');try{await api(`/api/projects/${selected.id}/messages`,{method:'POST',body:JSON.stringify({body:msg})},token);setMsg('');openWorkspace(selected);}catch(e){show(e.message)}}
 async function addTask(){if(!task.trim())return show('Type a task first');try{await api(`/api/projects/${selected.id}/tasks`,{method:'POST',body:JSON.stringify({title:task})},token);setTask('');openWorkspace(selected);}catch(e){show(e.message)}}
 async function doneTask(t){try{await api(`/api/tasks/${t.id}`,{method:'PATCH',body:JSON.stringify({status:'done'})},token);show('Task done +20 XP');openWorkspace(selected);loadDash();}catch(e){show(e.message)}}
 async function sendFeedback(){const to=Number(fb.to_id);if(!to)return show('Choose who gets feedback');if(!fb.body.trim())return show('Write feedback first');try{await api(`/api/projects/${selected.id}/feedback`,{method:'POST',body:JSON.stringify({to_id:to,rating:Number(fb.rating),body:fb.body})},token);show('Feedback sent ⭐');setFb({...fb,body:''});loadDash();}catch(e){show(e.message)}}
 async function moderateProject(id){try{await api(`/api/projects/${id}`,{method:'DELETE'},token);show('Project removed');await load();loadDash();}catch(e){show(e.message)}}
 async function toggleUser(u){try{await api(`/api/admin/users/${u.id}`,{method:'PATCH',body:JSON.stringify({status:u.active?'inactive':'active'})},token);show(u.name+(u.active?' blocked':' activated'));loadDash();}catch(e){show(e.message)}}
 const cats=['All',...new Set(projects.map(p=>p.category).filter(Boolean))];
 const shown=cat==='All'?projects:projects.filter(p=>p.category===cat);
 const myProjects=user?projects.filter(p=>p.owner_id===user.id):[];
 const tabs=user?[['overview','Overview'],['applications',user.role==='intern'?'My applications':'Applications'],...(['provider','teacher','admin'].includes(user.role)?[['post','Post project'],['myprojects','My projects']]:[]),['passport','Skill Passport'],...(user.role==='admin'?[['admin','Admin control']]:[])]:[];
 const palActions=[['Explore projects',()=>go('projects')],['Post a project',postProjectCTA],['Join free',()=>joinAs('intern')],['Leaderboard',()=>go('leaderboard')],['Colleges',()=>go('colleges')],...(user?[['My dashboard',()=>go('dashboard')],['Logout',logout]]:demos.map(([n,e,p])=>[n+' demo login',()=>quickLogin(e,p)]))];
 return <div className="app">
  <div className="cursorGlow"/>
  <nav className="pillNav">
   <button className="brand" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}><span className="logo">☕</span> Interns Tea Break</button>
   <div className="navLinks">
    <button onClick={()=>go('roles')}>Roles</button><button onClick={()=>go('projects')}>Projects</button>
    <button onClick={postProjectCTA}>For Colleges</button><button onClick={()=>go('leaderboard')}>Leaderboard</button>
    <button className="kbdBtn" onClick={()=>setPalette(true)}>⌘K</button>
   </div>
   {user?<div className="navUser"><button className="userPill" onClick={()=>go('dashboard')}>{user.name} · {roleLabel[user.role]} · {user.xp} XP</button><button className="btn small danger" onClick={logout}>Logout</button></div>
   :<button className="btn small primary" onClick={()=>joinAs('intern')}>Join free</button>}
  </nav>

  <header className="hero" id="home">
   <div className="heroGlow"/>
   <p className="eyebrow pop">☕ SMALL PROJECTS. BIG CAREER BREAKS.</p>
   <h1 className="pop d1">Real projects<br/>for interns.<br/><span className="grad">Real talent<br/>for colleges.</span></h1>
   <p className="sub pop d2">Colleges and providers upload projects. Interns apply, build in a workspace, chat, finish tasks, earn XP and a Skill Passport. Teachers mentor. Admin controls everything.</p>
   <div className="cta pop d3">
    <Magnetic className="primary big" onClick={()=>go('projects')}>Explore projects ↓</Magnetic>
    <Magnetic className="ghost big" onClick={postProjectCTA}>College? Post a project</Magnetic>
    <Magnetic className="ghost big" onClick={()=>setPalette(true)}>⌘K Command</Magnetic>
   </div>
   <div className="stats pop d4">
    <button onClick={()=>go('projects')}><b>{projects.length}</b><span>live projects</span></button>
    <button onClick={()=>go('leaderboard')}><b>{leader.length}</b><span>builders ranked</span></button>
    <button onClick={()=>go('roles')}><b>4</b><span>roles open</span></button>
    <button onClick={load}><b>↻</b><span>refresh data</span></button>
   </div>

   <div className="window reveal" aria-label="Interns Tea Break dashboard preview with interactive 3D tea cup">
    <div className="winBar"><span className="dot r"/><span className="dot y"/><span className="dot g"/><span className="winTitle">interns-tea-break — dashboard</span><span className="live">● LIVE</span></div>
    <div className="winBody">
     <aside className="winSide">
      {[['🏠 Overview','home'],['🎓 Roles','roles'],['🚀 Projects','projects'],['🏫 Post project',null],['🏆 Leaderboard','leaderboard'],['👤 Join / Login','join']].map(([label,id])=>
       <button key={label} onClick={()=>id?go(id):postProjectCTA()}>{label}</button>)}
      <div className="sideCard"><b>Drag the cup</b><span>Interactive 3D — drag, scroll, move mouse.</span></div>
     </aside>
     <div className="sceneWrap"><TeaScene/><div className="sceneHint">Spline-style 3D · drag to rotate · scroll = Apple rotation</div></div>
    </div>
   </div>
  </header>

  <div className="marquee"><div>{'INTERNS ✦ COLLEGES ✦ PROVIDERS ✦ TEACHERS ✦ SKILL PASSPORT ✦ REAL PROJECTS ✦ '.repeat(4)}</div></div>

  <section id="roles" className="section">
   <p className="eyebrow reveal">OPEN TO EVERYONE</p><h2 className="reveal">Pick your role. Tap a card.</h2>
   <div className="bento">
    {[['intern','🎓','Intern / User','Apply, build, chat, finish tasks, earn XP and a Skill Passport.','Apply to projects →'],
      ['provider','🏫','College / Provider','Separate dashboard to upload projects, shortlist and accept interns.','Post a project →'],
      ['teacher','👩‍🏫','Teacher / Mentor','Post projects, mentor teams, give feedback and ratings.','Mentor a team →'],
      ['admin','🛡️','Admin','Stats, users, projects, moderation and full platform control.','Admin demo login →']]
     .map(([role,icon,title,desc,cta],i)=><button key={role} className={`roleCard reveal ${i===1?'wideCard':''}`}
       onClick={()=>role==='admin'&&!user?quickLogin('admin@demo.com','admin123'):joinAs(role)}>
      <span className="roleIcon">{icon}</span><h3>{title}</h3><p>{desc}</p><b>{cta}</b></button>)}
   </div>
  </section>

  <main id="projects" className="section">
   <div className="head reveal"><div><p className="eyebrow">PROJECT FEED</p><h2>Open projects from colleges & providers</h2></div>
    <div className="searchBox"><input placeholder="Search skill, college, project…" value={q} onChange={e=>setQ(e.target.value)}/>{q&&<button onClick={()=>setQ('')}>✕ Clear</button>}</div></div>
   <div className="chips">{cats.map(c=><button key={c} className={cat===c?'chip on':'chip'} onClick={()=>setCat(c)}>{c}</button>)}
    <button className="chip" onClick={load}>↻ Refresh</button></div>
   {shown.length===0&&<div className="empty panel"><h3>No projects found</h3><p>Backend may be waking up (free server, ~50s) or search is too narrow.</p><div className="row"><button className="btn primary" onClick={load}>↻ Refresh projects</button><button className="btn ghost" onClick={()=>{setQ('');setCat('All');}}>Clear filters</button></div></div>}
   <div className="grid">{shown.map((p,i)=><article className="card reveal" key={p.id} style={{transitionDelay:(i%3)*70+'ms'}}>
    <div className="row between"><span className="tag">{p.category}</span><span className="muted">{p.applicants} applicants</span></div>
    <h3>{p.title}</h3><p>{p.description}</p><p><b>{p.org}</b> · {p.duration} · {p.stipend}</p><p className="skills">{p.skills}</p>
    <div className="row"><button className="btn primary" disabled={busy==='apply'+p.id} onClick={()=>apply(p)}>{busy==='apply'+p.id?'Applying…':'Apply +10 XP'}</button>
    <button className="btn ghost" onClick={()=>openWorkspace(p)}>Workspace</button></div></article>)}</div>
  </main>

  <section id="join" className="section split">
   <form onSubmit={submitAuth} className="panel reveal"><p className="eyebrow">{mode==='login'?'WELCOME BACK':'JOIN FREE'}</p>
    <h2>{mode==='login'?'Login':'Create free account'}</h2>
    <div className="segmented"><button type="button" className={mode==='login'?'on':''} onClick={()=>setMode('login')}>Login</button>
     <button type="button" className={mode==='register'?'on':''} onClick={()=>setMode('register')}>Register</button></div>
    {mode==='register'&&<><input placeholder="Full name" value={auth.name} onChange={e=>setAuth({...auth,name:e.target.value})} required/>
     <div className="rolePick">{['intern','provider','teacher'].map(r=><button type="button" key={r} className={auth.role===r?'on':''} onClick={()=>setAuth({...auth,role:r})}>{roleLabel[r]}</button>)}</div>
     <input placeholder="College / organisation" value={auth.org} onChange={e=>setAuth({...auth,org:e.target.value})}/>
     <input placeholder="Skills, comma separated" value={auth.skills} onChange={e=>setAuth({...auth,skills:e.target.value})}/></>}
    <input placeholder="Email" type="email" value={auth.email} onChange={e=>setAuth({...auth,email:e.target.value})} required/>
    <input type="password" placeholder="Password" value={auth.password} onChange={e=>setAuth({...auth,password:e.target.value})} required/>
    <button className="btn primary wide big" disabled={busy==='auth'}>{busy==='auth'?'Please wait…':mode==='login'?'Login →':'Join Interns Tea Break →'}</button>
    <p className="demo">One-tap demo login:</p>
    <div className="row">{demos.map(([n,e,p])=><button type="button" key={n} className="btn ghost small" onClick={()=>quickLogin(e,p)}>{n} demo</button>)}</div>
   </form>
   <div className="stack">
    <div className="panel reveal" id="leaderboard"><p className="eyebrow">LEADERBOARD</p><h2>Top builders</h2>
     {leader.length?leader.map((u,i)=><button className="lineBtn" key={u.id} onClick={()=>{setQ(u.skills?.split(',')[0]||'');go('projects');}}>
      <span>#{i+1} <b>{u.name}</b> — {roleLabel[u.role]}</span><b className="xp">{u.xp} XP</b></button>):<p className="muted">Loading builders… tap Refresh above.</p>}</div>
    <div className="panel reveal" id="colleges"><p className="eyebrow">COLLEGE DISCOVERY</p><h2>Colleges</h2>
     {colleges.map(c=><button className="lineBtn" key={c.name} onClick={()=>{setQ(c.name);go('projects');}}><span>🏫 {c.name}, {c.city}</span><span>→</span></button>)}
     <small className="muted">Demo/public names only. Real colleges join and post projects themselves — no scraped personal data.</small></div>
   </div>
  </section>

  {user&&<section id="dashboard" className="section">
   <p className="eyebrow reveal">{roleLabel[user.role].toUpperCase()} DASHBOARD</p><h2 className="reveal">Hi {user.name} · {user.xp} XP</h2>
   <div className="tabs">{tabs.map(([id,label])=><button key={id} className={tab===id?'on':''} onClick={()=>setTab(id)}>{label}</button>)}
    <button onClick={()=>{load();loadDash();show('Dashboard refreshed');}}>↻ Refresh</button><button onClick={logout}>Logout</button></div>

   {tab==='overview'&&<div className="bento">
    <button className="roleCard" onClick={()=>go('projects')}><span className="roleIcon">🚀</span><h3>{projects.length} live projects</h3><p>Browse and {user.role==='intern'?'apply':'open workspaces'}.</p><b>Explore →</b></button>
    <button className="roleCard" onClick={()=>setTab('applications')}><span className="roleIcon">📩</span><h3>{apps.length} applications</h3><p>{user.role==='intern'?'Track your applications.':'Shortlist, accept or reject interns.'}</p><b>Open →</b></button>
    {['provider','teacher','admin'].includes(user.role)&&<button className="roleCard" onClick={()=>setTab('post')}><span className="roleIcon">🏫</span><h3>Post a project</h3><p>Upload a real project for interns.</p><b>Publish →</b></button>}
    <button className="roleCard" onClick={()=>setTab('passport')}><span className="roleIcon">🏅</span><h3>Skill Passport</h3><p>{passport?passport.tasks_done+' tasks done · '+passport.user.xp+' XP':'Your proof of work.'}</p><b>View →</b></button>
    {user.role==='admin'&&<button className="roleCard" onClick={()=>setTab('admin')}><span className="roleIcon">🛡️</span><h3>Admin control</h3><p>Users, projects, moderation.</p><b>Control →</b></button>}
   </div>}

   {tab==='post'&&['provider','teacher','admin'].includes(user.role)&&<form className="panel reveal in" onSubmit={createProject}><h3>Upload / provide a project</h3>
    <input placeholder="Project title *" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} required/>
    <input placeholder="College / organisation" value={form.org} onChange={e=>setForm({...form,org:e.target.value})}/>
    <textarea placeholder="What should interns build? Deliverables, outcome… *" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} required/>
    <input placeholder="Skills needed, comma separated" value={form.skills} onChange={e=>setForm({...form,skills:e.target.value})}/>
    <div className="row3"><label>Category<input value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/></label>
     <label>Duration<input value={form.duration} onChange={e=>setForm({...form,duration:e.target.value})}/></label>
     <label>Stipend / reward<input value={form.stipend} onChange={e=>setForm({...form,stipend:e.target.value})}/></label></div>
    <button className="btn primary wide big">Publish project →</button></form>}

   {tab==='myprojects'&&<div className="panel"><h3>My projects ({myProjects.length})</h3>
    {myProjects.length?myProjects.map(p=><div className="line" key={p.id}><span><b>{p.title}</b> · {p.org} · {p.applicants} applicants</span>
     <span className="row"><button className="btn ghost small" onClick={()=>openWorkspace(p)}>Workspace</button>
     <button className="btn danger small" onClick={()=>moderateProject(p.id)}>Delete</button></span></div>)
    :<><p className="muted">No projects posted by you yet.</p><button className="btn primary" onClick={()=>setTab('post')}>Post your first project →</button></>}</div>}

   {tab==='applications'&&<div className="panel"><h3>{user.role==='intern'?'My applications':'Applications received'}</h3>
    {apps.length?apps.map(a=><div className="line" key={a.id}><span><b>{a.title}</b>{a.intern_name&&<> · {a.intern_name}</>} · <span className="status">{a.status}</span>{a.message&&<><br/><small className="muted">{a.message}</small></>}</span>
     {user.role!=='intern'&&<span className="row"><button className="btn ghost small" onClick={()=>setAppStatus(a.id,'shortlisted')}>Shortlist</button>
      <button className="btn primary small" onClick={()=>setAppStatus(a.id,'accepted')}>Accept</button>
      <button className="btn danger small" onClick={()=>setAppStatus(a.id,'rejected')}>Reject</button></span>}</div>)
    :<><p className="muted">No applications yet.</p><button className="btn primary" onClick={()=>go('projects')}>Explore projects →</button></>}</div>}

   {tab==='passport'&&<div className="panel"><h3>🏅 Skill Passport</h3>
    {passport?<><p><b>{passport.user.name}</b> · {roleLabel[passport.user.role]} · {passport.user.xp} XP · {passport.tasks_done} tasks done</p>
     <p className="skills">{passport.user.skills||'Add skills at registration'}</p>
     <h4>Applications</h4>{passport.applications?.length?passport.applications.map((a,i)=><p key={i}>• {a.title} — {a.status}</p>):<p className="muted">None yet.</p>}
     <h4>Feedback received</h4>{passport.feedback?.length?passport.feedback.map(f=><p key={f.id}>⭐ {f.rating} — {f.body} ({f.from_name})</p>):<p className="muted">No feedback yet. Finish tasks in a workspace.</p>}</>
    :<p className="muted">Loading passport…</p>}</div>}

   {tab==='admin'&&user.role==='admin'&&<div className="panel">{admin?<><h3>🛡️ Admin control centre</h3>
    <div className="stats">{[['users',admin.users],['projects',admin.projects],['applications',admin.applications],['messages',admin.messages]].map(([l,v])=><div key={l}><b>{v}</b><span>{l}</span></div>)}</div>
    <h4>Users</h4>{admin.users_list.map(u=><div className="line" key={u.id}><span>{u.name} · {u.email} · {roleLabel[u.role]} · {u.xp} XP · {u.active?'active':'blocked'}</span>
     <button className={`btn small ${u.active?'danger':'primary'}`} onClick={()=>toggleUser(u)}>{u.active?'Block':'Activate'}</button></div>)}
    <h4>Projects moderation</h4>{admin.projects_list.map(p=><div className="line" key={p.id}><span>{p.title} · {p.org} · {p.owner_name}</span>
     <button className="btn danger small" onClick={()=>moderateProject(p.id)}>Remove</button></div>)}</>
    :<p className="muted">Loading admin stats…</p>}</div>}
  </section>}

  {selected&&<section id="workspace" className="section"><div className="panel windowLike">
   <div className="row between"><h2>Workspace: {selected.title}</h2><button className="btn ghost small" onClick={()=>setSelected(null)}>✕ Close workspace</button></div>
   <p className="muted">{selected.org} · {selected.skills}</p>
   <div className="splitInner">
    <div><h3>💬 Team chat</h3><div className="chatBox">{msgs.length?msgs.map(m=><p key={m.id}><b>{m.sender_name}</b> <span className="muted">({roleLabel[m.sender_role]})</span>: {m.body}</p>):<p className="muted">No messages yet. Say hello 👋</p>}</div>
     <div className="row"><input placeholder="Message team… (Enter to send)" value={msg} onChange={e=>setMsg(e.target.value)} onKeyDown={e=>e.key==='Enter'&&sendMsg()}/><button className="btn primary" onClick={sendMsg}>Send</button></div></div>
    <div><h3>✅ Tasks</h3>{tasks.length?tasks.map(t=><div className="line" key={t.id}><span>{t.status==='done'?'✅':'⬜'} {t.title} · {t.status}</span>
      {t.status!=='done'&&<button className="btn primary small" onClick={()=>doneTask(t)}>Done +20 XP</button>}</div>):<p className="muted">No tasks yet.</p>}
     <div className="row"><input placeholder="New task… (Enter to add)" value={task} onChange={e=>setTask(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addTask()}/><button className="btn primary" onClick={addTask}>Add task</button></div>
     <h3>⭐ Give feedback</h3>
     <div className="row"><select value={fb.to_id} onChange={e=>setFb({...fb,to_id:e.target.value})}>
       <option value="">Choose person…</option>
       {selected.owner_id&&selected.owner_id!==user?.id&&<option value={selected.owner_id}>Project owner ({selected.owner_name||selected.org})</option>}
       {apps.filter(a=>a.project_id===selected.id&&a.intern_id).map(a=><option key={a.id} value={a.intern_id}>{a.intern_name} (intern)</option>)}
      </select>
      <select value={fb.rating} onChange={e=>setFb({...fb,rating:e.target.value})}>{[5,4,3,2,1].map(r=><option key={r} value={r}>{r} ⭐</option>)}</select></div>
     <div className="row"><input placeholder="Feedback…" value={fb.body} onChange={e=>setFb({...fb,body:e.target.value})} onKeyDown={e=>e.key==='Enter'&&sendFeedback()}/>
      <button className="btn ghost" onClick={sendFeedback}>Send feedback</button></div>
    </div>
   </div></div></section>}

  <section className="section finalCta reveal"><h2>Your next project is<br/><span className="grad">one tea break away.</span></h2>
   <div className="cta center"><Magnetic className="primary big" onClick={()=>go('projects')}>Explore projects</Magnetic>
   <Magnetic className="ghost big" onClick={postProjectCTA}>Post a project</Magnetic></div></section>

  <footer>
   <button className="brand" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}>☕ Interns Tea Break</button>
   <div className="row">{[['Roles','roles'],['Projects','projects'],['Join','join'],['Leaderboard','leaderboard'],['Colleges','colleges']].map(([l,id])=><button key={id} className="footLink" onClick={()=>go(id)}>{l}</button>)}
   {user&&<button className="footLink" onClick={logout}>Logout</button>}</div>
   <p>Open to interns, colleges, providers, teachers and everyone. Demo seed data clearly marked; real colleges post real projects.</p>
  </footer>

  {palette&&<div className="paletteBack" onClick={()=>setPalette(false)}><div className="palette" onClick={e=>e.stopPropagation()}>
   <input autoFocus placeholder="Type a command or project…  (Esc to close)" value={palQ} onChange={e=>setPalQ(e.target.value)}/>
   {palActions.filter(([l])=>l.toLowerCase().includes(palQ.toLowerCase())).map(([l,fn])=><button key={l} onClick={()=>{setPalette(false);setPalQ('');fn();}}>⌘ {l}</button>)}
   {projects.filter(p=>(p.title+p.skills+p.org).toLowerCase().includes(palQ.toLowerCase())).slice(0,5).map(p=>
    <button key={p.id} onClick={()=>{setPalette(false);setPalQ('');openWorkspace(p);}}>🚀 {p.title} <span className="muted">— {p.org}</span></button>)}
  </div></div>}
  {toast&&<div className="toast" role="status">{toast}</div>}
 </div>;
}
