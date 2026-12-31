"""Run against a LOCAL dev server with DEMO_OTP=true, ADMIN_TOKEN=testtoken123456 and seeded/empty DB."""
import json, urllib.request as u, random, uuid
B='http://localhost:5173/api'; n=[0]; res=[]
def call(path,data=None,h={},method=None,raw=None):
    n[0]+=1
    hd={'content-type':'application/json','cf-connecting-ip':f'10.{n[0]//250}.{n[0]%250}.1',**h}
    body=raw if raw is not None else (json.dumps(data).encode() if data is not None else None)
    try:
        r=u.urlopen(u.Request(B+path,body,hd,method=method)); return r.status,json.load(r),r.headers
    except u.HTTPError as e:
        try: j=json.load(e)
        except Exception: j={}
        return e.code,j,e.headers
def check(name,got,ok):
    res.append(ok); print('PASS' if ok else 'FAIL',name,'->',got[0],got[1].get('error',''))
def bad(name,path,data,code,**k):
    r=call(path,data,**k); check(name,r,r[1].get('error')==code); return r
def phone(): return '98'+str(random.randrange(10**8)).zfill(8)
def otp(p): return call('/otp',{'phone':p})[1]['demoCode']
for label,v in [('empty',''),('9 digits','981234567'),('11 digits','98123456789'),('starts 95','9512345678'),('letters','98abcdefgh')]:
    bad('phone: '+label,'/otp',{'phone':v},'phone')
p=phone(); r=call('/otp',{'phone':'+977 '+p}); check('phone: +977 prefix accepted',r,r[0]==200)
bad('otp: second code within a minute','/otp',{'phone':p},'slow')
p=phone(); c=otp(p); wrong='000000' if c!='000000' else '111111'
for i in range(5): call('/track',{'phone':p,'otp':wrong})
bad('otp: locked after 5 wrong tries','/track',{'phone':p,'otp':c},'otp')
bad('request: not JSON','/otp',None,'invalid',raw=b'x',h={'content-type':'text/plain'})
bad('request: foreign origin','/otp',{'phone':phone()},'invalid',h={'origin':'http://evil.example'})
# dealer
d=phone(); base={'phone':d,'password':'abc12345','name':'Test Gas','area':'Lakeside'}
bad('signup: short password','/dealer/signup',{**base,'password':'ab1'},'password')
bad('signup: no number','/dealer/signup',{**base,'password':'abcdefgh'},'weak')
bad('signup: empty shop name','/dealer/signup',{**base,'name':' '},'shopName')
bad('signup: pin outside Pokhara','/dealer/signup',{**base,'lat':'27.7','lng':'85.3'},'invalid')
bad('signup: area not in the list','/dealer/signup',{**base,'phone':phone(),'area':'Zzz Moon'},'area')
bad('signup: shop name only digits','/dealer/signup',{**base,'phone':phone(),'name':'123456'},'shopName')
call('/dealer/signup',base)
bad('signup: duplicate phone','/dealer/signup',base,'exists')
bad('login: before approval','/dealer/login',base,'pending')
bad('admin: wrong token','/admin/overview',None,'admin',h={'authorization':'Bearer no'})
call('/admin/approve',{'phone':d},h={'authorization':'Bearer testtoken123456'})
r=call('/dealer/login',base); check('login: approved dealer',r,r[0]==200)
ck={'cookie':r[2]['set-cookie'].split(';')[0]}
bad('login: wrong password','/dealer/login',{**base,'password':'wrong1234'},'credentials')
x=phone()
for i in range(5): call('/dealer/login',{'phone':x,'password':'wrong1234'})
bad('login: locked after 5 tries','/dealer/login',{'phone':x,'password':'wrong1234'},'locked')
bad('dealer: no session','/dealer/stock',{'quantity':1},'login')
for q in (0,-1,501,1.5,'abc'):
    bad(f'stock: quantity {q}','/dealer/stock',{'quantity':q,'submitToken':str(uuid.uuid4())},'quantity',h=ck)
did=[x for x in call('/dealers')[1] if x['name']=='Test Gas'][0]['id']
def join(p,name,c=None,dealer=did): return call('/join',{'phone':p,'name':name,'otp':c or otp(p),'dealerId':dealer})
for label,v,ok in [('1 letter','a',False),('81 characters','a'*81,False),('only digits','12345',False),('only symbols','@@@@',False),('HTML tags','<b>x</b>',False)]:
    r=join(phone(),v); check('name: rejects '+label,r,r[1].get('error')=='name')
p=phone(); c=otp(p); join(p,'a',c); r=join(p,'Sita Thapa',c); check('join: same code still works after fixing a bad name',r,r[0]==200)
p=phone(); r=join(p,'Ram Thapa'); check('join: valid',r,r[0]==200); tok=r[1]['token']
r=join(p,'Ram Thapa') if False else None
p2=phone(); join(p2,'Hari KC')
import time
bad('walk-in: duplicate number','/dealer/walkin',{'phone':p,'name':'Ram Thapa'},'duplicate',h=ck)
bad('complaint: too short',f'/requests/{tok}/complaint',{'message':'short'},'complaint')
bad('complaint: too long',f'/requests/{tok}/complaint',{'message':'x'*501},'complaint')
r=call(f'/requests/{tok}/complaint',{'message':'Dealer was closed today'}); check('complaint: valid',r,r[0]==200)
bad('complaint: second open one',f'/requests/{tok}/complaint',{'message':'Dealer was closed again'},'complained')
call('/dealer/stock',{'quantity':50,'submitToken':str(uuid.uuid4())},h=ck)
bad('pickup: wrong code','/dealer/verify',{'code':'abc'},'wrongCode',h=ck)
code=call(f'/requests/{tok}')[1]['code']
r=call('/dealer/verify',{'code':code},h=ck); check('pickup: right code',r,r[0]==200)
bad('pickup: code reused','/dealer/verify',{'code':code},'wrongCode',h=ck)
bad('cooldown: join again after collecting','/dealer/walkin',{'phone':p,'name':'Ram Thapa'},'cooldown',h=ck)
# anti-abuse
s=call('/join',{'phone':(q:=phone()),'name':'Maya Gurung','otp':otp(q),'dealerId':did}); check('device: first join',s,s[0]==200)
dev={'cookie':s[2]['set-cookie'].split(';')[0]}; q2=phone()
bad('device: second SIM, same browser','/join',{'phone':q2,'name':'Maya Gurung','otp':otp(q2),'dealerId':did},'device',h=dev)
r=join(phone(),'सीता थापा'); check('name: Nepali accepted',r,r[0]==200)
import sqlite3,glob,time
m=phone(); join(m,'Bina Rai')
for f in glob.glob('/home/claude/build/.wrangler/state/v3/d1/**/*.sqlite',recursive=True):
    db=sqlite3.connect(f,timeout=10)
    if db.execute("select 1 from sqlite_master where name='requests'").fetchone():
        hid=db.execute('select id from households where phone=?',(m,)).fetchone()[0]; now=int(time.time()*1000)
        db.execute("update requests set status='EXPIRED',expires_at=?,created_at=? where household_id=?",(now-1000,now-200000000,hid))
        db.execute("insert into requests(token,household_id,dealer_id,status,created_at,expires_at) values(?,?,?,'EXPIRED',?,?)",('a'*48,hid,did,now-200000000,now-5000)); db.commit()
bad('missed pickups: paused for a week','/dealer/walkin',{'phone':m,'name':'Bina Rai'},'noshow',h=ck)
print(f'{sum(res)} passed, {len(res)-sum(res)} failed, {len(res)} total')
