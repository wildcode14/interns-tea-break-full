import os, sqlite3, hashlib, secrets, json
from datetime import datetime, timezone
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional

DB = os.getenv("DATABASE_PATH", os.path.join(os.path.dirname(__file__), "tea_break.db"))
# Postgres-ready: set DATABASE_URL in production and swap driver; SQLite default needs no paid service.
app = FastAPI(title="Interns Tea Break API")
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("CORS_ORIGINS","*").split(","), allow_methods=["*"], allow_headers=["*"])

def db():
    c = sqlite3.connect(DB); c.row_factory = sqlite3.Row; return c
def now(): return datetime.now(timezone.utc).isoformat()
def hash_pw(pw, salt=None):
    salt = salt or secrets.token_hex(16)
    return salt, hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), 120000).hex()

def init():
    c=db(); cur=c.cursor()
    cur.executescript("""
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, salt TEXT, pw TEXT, role TEXT, org TEXT, skills TEXT, bio TEXT, xp INTEGER DEFAULT 0, active INTEGER DEFAULT 1, created TEXT);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER);
    CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY, owner_id INTEGER, title TEXT, org TEXT, description TEXT, skills TEXT, category TEXT, duration TEXT, stipend TEXT, status TEXT DEFAULT 'open', created TEXT);
    CREATE TABLE IF NOT EXISTS applications(id INTEGER PRIMARY KEY, project_id INTEGER, intern_id INTEGER, message TEXT, status TEXT DEFAULT 'applied', created TEXT, UNIQUE(project_id, intern_id));
    CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, project_id INTEGER, sender_id INTEGER, body TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY, project_id INTEGER, assignee_id INTEGER, title TEXT, status TEXT DEFAULT 'todo', created TEXT);
    CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY, project_id INTEGER, from_id INTEGER, to_id INTEGER, rating INTEGER, body TEXT, created TEXT);
    """)
    demos=[("Admin","admin@demo.com","admin123","admin","Interns Tea Break","platform","Platform admin",500),
    ("VVCE Innovation Cell","college@demo.com","demo123","provider","VVCE Mysuru","mentoring,projects","College provider demo",300),
    ("Abhishek Demo Intern","intern@demo.com","demo123","intern","VVCE Mysuru","React,Python,FastAPI","Demo intern",240),
    ("Prof Mentor Demo","teacher@demo.com","demo123","teacher","VVCE Mysuru","ML,Web,Research","Demo teacher/mentor",350)]
    for name,email,pw,role,org,skills,bio,xp in demos:
        if not cur.execute("SELECT id FROM users WHERE email=?",(email,)).fetchone():
            salt,h=hash_pw(pw); cur.execute("INSERT INTO users(name,email,salt,pw,role,org,skills,bio,xp,created) VALUES(?,?,?,?,?,?,?,?,?,?)",(name,email,salt,h,role,org,skills,bio,xp,now()))
    prov=cur.execute("SELECT id FROM users WHERE email='college@demo.com'").fetchone()[0]
    if not cur.execute("SELECT id FROM projects").fetchone():
        projects=[("Civic Issue Map for Mysuru","VVCE Mysuru","Build photo+GPS civic reporting dashboard.","React,FastAPI,Leaflet","Web App","4 weeks","Certificate"),
        ("Farmer Crop Advisory UI","Demo College Partner","Kannada/Hindi/English crop advisory frontend.","React,ML,UI","AI/ML","3 weeks","Certificate"),
        ("Hostel Mess Feedback App","Demo Institute","QR feedback, menu ratings, admin charts.","React,Python","Web App","2 weeks","₹2,000"),
        ("Library Seat Finder","Demo University","Live seat availability and booking.","JavaScript,Maps","Product","3 weeks","Certificate"),
        ("AI Resume Builder for Students","Interns Tea Break","Skill passport to resume generator.","Python,AI,React","AI/ML","4 weeks","₹3,000"),
        ("College Fest Reel Kit","Demo College Partner","Templates and automation for fest reels.","Video,Design,AI","Media","1 week","Certificate")]
        for t,org,d,s,cat,dur,st in projects:
            cur.execute("INSERT INTO projects(owner_id,title,org,description,skills,category,duration,stipend,created) VALUES(?,?,?,?,?,?,?,?,?)",(prov,t,org,d,s,cat,dur,st,now()))
    c.commit(); c.close()
init()

class Auth(BaseModel): name: Optional[str]=""; email:str; password:str; role: Optional[str]="intern"; org: Optional[str]=""; skills: Optional[str]=""
class ProjectIn(BaseModel): title:str; org:Optional[str]=""; description:str; skills:Optional[str]=""; category:Optional[str]="Web App"; duration:Optional[str]="2 weeks"; stipend:Optional[str]="Certificate"
class ApplyIn(BaseModel): message:Optional[str]="I want to build this project."
class StatusIn(BaseModel): status:str
class MsgIn(BaseModel): body:str
class TaskIn(BaseModel): title:str; assignee_id:Optional[int]=None; status:Optional[str]="todo"
class FeedbackIn(BaseModel): to_id:int; rating:int=5; body:str

def user_from(auth):
    if not auth or not auth.startswith("Bearer "): raise HTTPException(401,"Login required")
    c=db(); r=c.execute("SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=?",(auth[7:],)).fetchone(); c.close()
    if not r or not r["active"]: raise HTTPException(401,"Invalid session")
    return dict(r)
def pub(u): return {k:u[k] for k in ["id","name","email","role","org","skills","bio","xp","active"]}
def rows(q,args=()):
    c=db(); r=[dict(x) for x in c.execute(q,args).fetchall()]; c.close(); return r

@app.get("/api/health")
def health(): return {"ok":True,"service":"Interns Tea Break","time":now()}
@app.post("/api/auth/register")
def register(a:Auth):
    if a.role not in ["intern","provider","teacher"]: raise HTTPException(400,"Role must be intern, provider or teacher")
    salt,h=hash_pw(a.password); c=db()
    try: cur=c.execute("INSERT INTO users(name,email,salt,pw,role,org,skills,bio,xp,created) VALUES(?,?,?,?,?,?,?,?,0,?)",(a.name or a.email.split("@")[0],a.email.lower(),salt,h,a.role,a.org,a.skills,"",now())); c.commit()
    except sqlite3.IntegrityError: raise HTTPException(400,"Email already registered")
    uid=cur.lastrowid; token=secrets.token_urlsafe(32); c.execute("INSERT INTO sessions VALUES(?,?)",(token,uid)); c.commit(); u=dict(c.execute("SELECT * FROM users WHERE id=?",(uid,)).fetchone()); c.close()
    return {"token":token,"user":pub(u)}
@app.post("/api/auth/login")
def login(a:Auth):
    c=db(); r=c.execute("SELECT * FROM users WHERE email=?",(a.email.lower(),)).fetchone()
    if not r: raise HTTPException(401,"Invalid email or password")
    _,h=hash_pw(a.password,r["salt"])
    if h!=r["pw"] or not r["active"]: raise HTTPException(401,"Invalid email or password")
    token=secrets.token_urlsafe(32); c.execute("INSERT INTO sessions VALUES(?,?)",(token,r["id"])); c.commit(); c.close()
    return {"token":token,"user":pub(dict(r))}
@app.get("/api/me")
def me(authorization:str=Header(None)): return pub(user_from(authorization))
@app.get("/api/projects")
def projects(q:str=""):
    return rows("SELECT p.*,u.name owner_name,(SELECT COUNT(*) FROM applications a WHERE a.project_id=p.id) applicants FROM projects p JOIN users u ON u.id=p.owner_id WHERE p.title LIKE ? OR p.skills LIKE ? OR p.org LIKE ? ORDER BY p.id DESC",(f"%{q}%",f"%{q}%",f"%{q}%"))
@app.post("/api/projects")
def create_project(p:ProjectIn,authorization:str=Header(None)):
    u=user_from(authorization)
    if u["role"] not in ["provider","teacher","admin"]: raise HTTPException(403,"Only college/provider, teacher or admin can post projects")
    c=db(); cur=c.execute("INSERT INTO projects(owner_id,title,org,description,skills,category,duration,stipend,created) VALUES(?,?,?,?,?,?,?,?,?)",(u["id"],p.title,p.org or u["org"],p.description,p.skills,p.category,p.duration,p.stipend,now())); c.commit(); pid=cur.lastrowid; c.close(); return {"id":pid}
@app.put("/api/projects/{pid}")
def update_project(pid:int,p:ProjectIn,authorization:str=Header(None)):
    u=user_from(authorization); c=db(); r=c.execute("SELECT * FROM projects WHERE id=?",(pid,)).fetchone()
    if not r: raise HTTPException(404,"Project not found")
    if u["role"]!="admin" and r["owner_id"]!=u["id"]: raise HTTPException(403,"Not your project")
    c.execute("UPDATE projects SET title=?,org=?,description=?,skills=?,category=?,duration=?,stipend=? WHERE id=?",(p.title,p.org,p.description,p.skills,p.category,p.duration,p.stipend,pid)); c.commit(); c.close(); return {"ok":True}
@app.delete("/api/projects/{pid}")
def delete_project(pid:int,authorization:str=Header(None)):
    u=user_from(authorization); c=db(); r=c.execute("SELECT * FROM projects WHERE id=?",(pid,)).fetchone()
    if not r: raise HTTPException(404,"Project not found")
    if u["role"]!="admin" and r["owner_id"]!=u["id"]: raise HTTPException(403,"Not your project")
    c.execute("DELETE FROM projects WHERE id=?",(pid,)); c.commit(); c.close(); return {"ok":True}
@app.post("/api/projects/{pid}/apply")
def apply(pid:int,a:ApplyIn,authorization:str=Header(None)):
    u=user_from(authorization)
    if u["role"]!="intern": raise HTTPException(403,"Only interns can apply")
    c=db()
    try: c.execute("INSERT INTO applications(project_id,intern_id,message,created) VALUES(?,?,?,?)",(pid,u["id"],a.message,now())); c.execute("UPDATE users SET xp=xp+10 WHERE id=?",(u["id"],)); c.commit()
    except sqlite3.IntegrityError: raise HTTPException(400,"Already applied")
    c.close(); return {"ok":True,"xp_added":10}
@app.get("/api/applications")
def applications(authorization:str=Header(None)):
    u=user_from(authorization)
    if u["role"]=="intern": return rows("SELECT a.*,p.title,p.org FROM applications a JOIN projects p ON p.id=a.project_id WHERE a.intern_id=? ORDER BY a.id DESC",(u["id"],))
    if u["role"] in ["provider","teacher"]: return rows("SELECT a.*,p.title,u.name intern_name,u.email intern_email,u.skills FROM applications a JOIN projects p ON p.id=a.project_id JOIN users u ON u.id=a.intern_id WHERE p.owner_id=? ORDER BY a.id DESC",(u["id"],))
    return rows("SELECT a.*,p.title,u.name intern_name FROM applications a JOIN projects p ON p.id=a.project_id JOIN users u ON u.id=a.intern_id ORDER BY a.id DESC")
@app.patch("/api/applications/{aid}")
def app_status(aid:int,s:StatusIn,authorization:str=Header(None)):
    u=user_from(authorization)
    if s.status not in ["applied","shortlisted","accepted","rejected"]: raise HTTPException(400,"Bad status")
    c=db(); r=c.execute("SELECT a.*,p.owner_id FROM applications a JOIN projects p ON p.id=a.project_id WHERE a.id=?",(aid,)).fetchone()
    if not r: raise HTTPException(404,"Application not found")
    if u["role"]!="admin" and r["owner_id"]!=u["id"]: raise HTTPException(403,"Not your project")
    c.execute("UPDATE applications SET status=? WHERE id=?",(s.status,aid))
    if s.status=="accepted": c.execute("UPDATE users SET xp=xp+50 WHERE id=?",(r["intern_id"],))
    c.commit(); c.close(); return {"ok":True}
@app.get("/api/projects/{pid}/messages")
def messages(pid:int,authorization:str=Header(None)):
    user_from(authorization); return rows("SELECT m.*,u.name sender_name,u.role sender_role FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.project_id=? ORDER BY m.id",(pid,))
@app.post("/api/projects/{pid}/messages")
def send_message(pid:int,m:MsgIn,authorization:str=Header(None)):
    u=user_from(authorization); c=db(); c.execute("INSERT INTO messages(project_id,sender_id,body,created) VALUES(?,?,?,?)",(pid,u["id"],m.body,now())); c.commit(); c.close(); return {"ok":True}
@app.get("/api/projects/{pid}/tasks")
def tasks(pid:int,authorization:str=Header(None)):
    user_from(authorization); return rows("SELECT t.*,u.name assignee_name FROM tasks t LEFT JOIN users u ON u.id=t.assignee_id WHERE t.project_id=? ORDER BY t.id DESC",(pid,))
@app.post("/api/projects/{pid}/tasks")
def create_task(pid:int,t:TaskIn,authorization:str=Header(None)):
    u=user_from(authorization); c=db(); cur=c.execute("INSERT INTO tasks(project_id,assignee_id,title,status,created) VALUES(?,?,?,?,?)",(pid,t.assignee_id or u["id"],t.title,t.status,now())); c.commit(); c.close(); return {"id":cur.lastrowid}
@app.patch("/api/tasks/{tid}")
def task_status(tid:int,s:StatusIn,authorization:str=Header(None)):
    u=user_from(authorization); c=db(); c.execute("UPDATE tasks SET status=? WHERE id=?",(s.status,tid))
    if s.status=="done": c.execute("UPDATE users SET xp=xp+20 WHERE id=?",(u["id"],))
    c.commit(); c.close(); return {"ok":True}
@app.post("/api/projects/{pid}/feedback")
def feedback(pid:int,f:FeedbackIn,authorization:str=Header(None)):
    u=user_from(authorization); c=db(); c.execute("INSERT INTO feedback(project_id,from_id,to_id,rating,body,created) VALUES(?,?,?,?,?,?)",(pid,u["id"],f.to_id,f.rating,f.body,now())); c.execute("UPDATE users SET xp=xp+? WHERE id=?",(f.rating*5,f.to_id)); c.commit(); c.close(); return {"ok":True}
@app.get("/api/passport")
def passport(authorization:str=Header(None)):
    u=user_from(authorization)
    return {"user":pub(u),"applications":rows("SELECT a.status,p.title FROM applications a JOIN projects p ON p.id=a.project_id WHERE a.intern_id=?",(u["id"],)),
    "feedback":rows("SELECT f.*,u.name from_name FROM feedback f JOIN users u ON u.id=f.from_id WHERE f.to_id=? ORDER BY f.id DESC",(u["id"],)),
    "tasks_done":rows("SELECT COUNT(*) c FROM tasks WHERE assignee_id=? AND status='done'",(u["id"],))[0]["c"]}
@app.get("/api/leaderboard")
def leaderboard(): return rows("SELECT id,name,role,org,skills,xp FROM users WHERE active=1 ORDER BY xp DESC LIMIT 20")
@app.get("/api/colleges")
def colleges(): return [{"name":n,"city":c,"type":"Public demo listing — colleges join and post real projects themselves"} for n,c in [("VVCE Mysuru","Mysuru"),("Demo Institute Bengaluru","Bengaluru"),("Demo University Pune","Pune"),("Demo College Hyderabad","Hyderabad"),("Demo Institute Chennai","Chennai")]]
@app.get("/api/admin/stats")
def admin_stats(authorization:str=Header(None)):
    u=user_from(authorization)
    if u["role"]!="admin": raise HTTPException(403,"Admin only")
    def one(q): return rows(q)[0]["c"]
    return {"users":one("SELECT COUNT(*) c FROM users"),"projects":one("SELECT COUNT(*) c FROM projects"),"applications":one("SELECT COUNT(*) c FROM applications"),"messages":one("SELECT COUNT(*) c FROM messages"),
    "by_role":rows("SELECT role,COUNT(*) c FROM users GROUP BY role"),"users_list":rows("SELECT id,name,email,role,org,xp,active FROM users ORDER BY id DESC"),
    "projects_list":rows("SELECT p.id,p.title,p.org,p.status,u.name owner_name FROM projects p JOIN users u ON u.id=p.owner_id ORDER BY p.id DESC")}
@app.patch("/api/admin/users/{uid}")
def admin_user(uid:int,s:StatusIn,authorization:str=Header(None)):
    u=user_from(authorization)
    if u["role"]!="admin": raise HTTPException(403,"Admin only")
    c=db(); c.execute("UPDATE users SET active=? WHERE id=?",(1 if s.status=="active" else 0,uid)); c.commit(); c.close(); return {"ok":True}
