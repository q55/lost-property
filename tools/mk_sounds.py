# every new sound of this patch, made from nothing but sine waves and noise (numpy). usage: python3 mk_sounds.py outdir
import numpy as np, subprocess, sys
from scipy.signal import butter, sosfilt
SR=44100; out=sys.argv[1]
def bp(x,lo,hi,o=2):
    return sosfilt(butter(o,[lo,hi],'band',fs=SR,output='sos') if lo else butter(o,hi,'low',fs=SR,output='sos'),x)
def T(d): return np.arange(int(d*SR))/SR
def put(a,b,t,g=1.):
    i=int(t*SR); n=min(len(b),len(a)-i)
    if n>0: a[i:i+n]+=g*b[:n]
def modes(r,fs,dec,amp,d,det=.03):
    t=T(d); y=np.zeros(len(t))
    for f,q,a in zip(fs,dec,amp): y+=a*np.sin(6.2832*f*(1+r.uniform(-det,det))*t+r.uniform(0,.6))*np.exp(-t/q)
    return y*np.minimum(1,t/.0008)
def noise(r,d,att,dec): t=T(d); return r.standard_normal(len(t))*np.minimum(1,t/att)*np.exp(-t/dec)
def save(n,y,rms,peak=.75):
    e=np.sqrt(np.convolve(y*y,np.ones(4410)/4410,'same').max()); y=y*rms/e; p=abs(y).max(); y=np.tanh(y/peak*1.0)*peak if p>peak else y
    k=int(.012*SR); y[-k:]*=np.linspace(1,0,k); (y*32767).astype('<i2').tofile('/tmp/mk.raw')
    subprocess.run(f'ffmpeg -v error -y -f s16le -ar {SR} -ac 1 -i /tmp/mk.raw -b:a 96k -map_metadata -1 {out}/{n}.mp3',shell=True,check=True)
def wood(r):
    y=np.zeros(int(.5*SR)); k=r.uniform(.92,1.1)
    for t,g in((.004,1),(r.uniform(.07,.10),r.uniform(.4,.6))):
        put(y,modes(r,[88*k,168*k,262*k,415*k,655*k,1010*k],[.055,.05,.04,.028,.018,.010],[.8,1,.75,.5,.3,.16],.35),t,g); put(y,bp(noise(r,.07,.0006,.011),700,4200),t,1.15*g)
    put(y,bp(noise(r,.2,.02,.05),1200,5000),.03,.12)
    return y
def creak(r,y):
    d=r.uniform(.16,.24); t=T(d); f=np.cumsum(np.linspace(70,r.uniform(115,150),len(t))*(1+.05*np.sin(40*t)))/SR; s=((f%1)<.06).astype(float); put(y,bp(s,450,1500)*np.sin(np.pi*t/d)**1.5,.12,.9); return y
def tile(r):
    y=np.zeros(int(.42*SR)); k=r.uniform(.9,1.12)
    for t,g in((.003,1),(r.uniform(.065,.095),r.uniform(.35,.55))):
        put(y,modes(r,[140*k,330*k,760*k,1480*k,2550*k],[.022,.018,.013,.009,.006],[.7,.8,.7,.5,.3],.2),t,g); put(y,bp(noise(r,.03,.0003,.004),1500,7000),t,.7*g)
        for q in(.011,.019,.031): put(y,bp(noise(r,.03,.0005,.005),900,4000),t+q,.16*g)
    put(y,bp(noise(r,.16,.03,.04),2500,8000),.05,.025)
    return y
def rug(r):
    y=np.zeros(int(.42*SR))
    for t,g in((.004,1),(r.uniform(.08,.11),r.uniform(.4,.6))): put(y,bp(noise(r,.16,.007,.030),0,420),t,1.2*g); put(y,modes(r,[84,131],[.035,.03],[.8,.4],.2),t,.5*g); put(y,bp(noise(r,.14,.012,.035),900,3200),t,.75*g)
    return y
def ball1(r):
    f=r.uniform(620,1500); return modes(r,[f,f*1.83,f*2.7],[r.uniform(.010,.02),.008,.005],[1,.45,.2],.09)+.25*bp(noise(r,.09,.0004,.003),1500,6000)
def balls(r):
    y=np.zeros(int(.6*SR))
    for _ in range(r.integers(13,20)): put(y,ball1(r),abs(r.normal(.10,.10)),r.uniform(.15,1)**1.5)
    put(y,bp(noise(r,.4,.08,.10),500,2600),0,.16); return y
def drip(r):
    y=np.zeros(int(.5*SR))
    for t,g in((.01,1),)+(((r.uniform(.14,.2),.4),) if r.random()<.6 else ()):
        u=T(.12); f=r.uniform(820,1150)*(1+.55*(1-np.exp(-u/.018))); put(y,np.sin(6.2832*np.cumsum(f)/SR)*np.exp(-u/.022)*np.minimum(1,u/.001),t,g); put(y,bp(noise(r,.02,.0004,.003),2000,7000),t,.15*g)
    return y
def pipe(r):
    y=np.zeros(int(1.1*SR)); k=r.uniform(.85,1.2); t=.01
    for i in range(r.integers(1,4)): put(y,modes(r,[233*k,547*k,1010*k,1630*k,2380*k],[.22,.16,.10,.07,.04],[.8,1,.6,.35,.2],.7,.004),t,.8**i); t+=r.uniform(.09,.26)
    return y
def settle(r):
    y=np.zeros(int(1.0*SR)); y=creak(r,y); put(y,modes(r,[64,112,190,330],[.10,.08,.06,.03],[1,.8,.5,.2],.5),.36,.5); return bp(y,0,1400)
def cheer(r):
    y=np.zeros(int(2.6*SR)) # a few people clapping: every clap is a 4 ms puff of air in two cupped hands
    for p in range(9):
        t=r.uniform(.02,.25); pr=r.uniform(.19,.27); f=r.uniform(800,1700)
        while t<2.3: put(y,bp(noise(r,.05,.0008,.007),f*.7,f*1.9),t,r.uniform(.6,1)*min(1,(2.5-t)/1.3)); t+=pr*r.uniform(.9,1.1)
    return y
def seed(n,i): return np.random.default_rng(sum(map(ord,n))*100+i)
for i in range(1,6):
    w=wood(seed('wood',i)); save(f'wood{i}',creak(seed('crk',i),w) if i==5 else w,.20)
    save(f'tile{i}',tile(seed('tile',i)),.16); save(f'rug{i}',rug(seed('rug',i)),.125); save(f'balls{i}',balls(seed('balls',i)),.10)
for i in range(1,4): save(f'drip{i}',drip(seed('drip',i)),.06,.5); save(f'pipe{i}',pipe(seed('pipe',i)),.07,.5); save(f'settle{i}',settle(seed('settle',i)),.07,.5)
save('cheer1',cheer(seed('cheer',1)),.11)
