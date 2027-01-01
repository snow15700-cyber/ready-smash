# 📦 쉿, 낚시 금지 — 목소리 만들기 (docs/dev/stealth-fishing.md 2장). 사용자가 녹음한 경비 대사 한 파일(1/1, 저장소에 없음) →
#   voice/*.mp3      경비 '조금 웅얼' 17 + 30마디 (이야기 대사의 글자 소리는 첫 녹음에서만 뽑음)
#   voice/say/*.mp3  사장님(만나서 = 쉰 목소리 웅얼, 이동 중 무전 = 로봇 무전기)·이야기 속 경비 : 녹음에서 글자 소리를 뽑아 대사에 맞춰 이어 붙임. 파일 이름 = 대사 글의 번호(talk.js의 sayId)
# 쓰기: python3 scripts/stealth-voice.py <첫 녹음.m4a> [둘째 녹음.m4a] [say]   (say = 이야기 대사만) · 필요: ffmpeg, pip install numpy scipy pyworld "setuptools<80"
#       python3 scripts/stealth-voice.py <둘째 녹음.m4a> new   = 아직 목소리가 없는 이야기 대사만 더함 (글자 소리를 둘째 녹음에서 뽑음, 있던 파일은 그대로)
#       python3 scripts/stealth-voice.py made  = 녹음 원본 없이, 이미 만든 voice/*.mp3(경비 47마디)에서 글자 소리를 뽑아 아직 목소리가 없는 '경비' 대사만 더함 (벌써 웅얼거리는 소리라 다시 뭉개지는 않음)
# ⚠️ talk.js·guards/people.js의 대사를 고치면 그 대사는 목소리가 없어짐(글만 나옴) → 다시 돌리기
import sys,os,re,json,zlib,subprocess as sp,numpy as np,pyworld as pw
from concurrent.futures import ThreadPoolExecutor as P
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/src/games/stealth/';sr=48000
REC=[a for a in sys.argv[1:] if a not in('say','new','made')];ONLY='say' in sys.argv;NEW='new' in sys.argv;MADE='made' in sys.argv
load=lambda f:np.frombuffer(sp.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).astype(float)
X=None if MADE else load(REC[0])
# 녹음 속 자리: (파일 이름, 말, 시작 초, 끝 초)
T=[('ask0','음?',.03,.75),('ask1','거기 누구야?',1.94,2.54),('ask2','방금 뭐였지?',4.0,4.74),('chase1','거기 서!',6.1,6.74),('chase2','낚시 금지라니까!',7.8,9.27),('grab','잡았다!',11.03,11.69),('lift','여기 있었구나!',12.84,13.69),('cover1','앞이 안 보여!',15.35,16.23),('cover2','누가 불 껐어?',17.63,18.51),('lost','어디로 갔지?',20.2,20.85),('give','다음엔 안 봐준다',22.56,23.47),('none','기분 탓인가',25.27,26.06),('fine','그냥 짐이네',27.45,28.44),('hear','무슨 소리야?',30.37,30.9),('splash','물소리가 났는데?',32.54,33.42),('sunja1','순자야!!',35.0,35.96),('sunja2','순자를 놔줘!',36.84,38.46)]
# 두 번째 녹음 (30마디)
T2=[('puff1', '헉... 헉...', 0.29, 2.14), ('puff2', '아이고, 숨차...', 2.91, 4.14), ('rest1', '하아암...', 5.0, 6.28), ('rest2', '물 참 좋다', 7.58, 9.14), ('rest3', '오늘도 조용하네', 10.67, 11.76), ('fish1', '어이쿠, 물고기!', 13.53, 14.57), ('fish2', '얘가 왜 여기 있어!', 15.79, 16.51), ('bye1', '잘 가라', 18.02, 18.79), ('bye2', '다신 잡히지 마라', 20.01, 21.57), ('sting1', '아이고 매워!', 22.75, 24.41), ('sting2', '내 눈!', 25.75, 27.21), ('free1', '누구 짓이야!', 28.6, 29.77), ('free2', '이 상자, 낯이 익은데?', 31.55, 33.16), ('friend', '거기서 뭐 하는 거야!', 34.77, 35.73), ('box1', '웬 상자야?', 37.88, 38.59), ('box2', '이런 데 상자가 있었나?', 40.45, 41.62), ('none2', '잘못 봤나 보네', 43.47, 44.42), ('fine2', '누가 두고 갔나', 46.42, 47.28), ('lift2', '상자에 발이 달렸네!', 49.1, 50.53), ('lost2', '분명히 이쪽이었는데', 52.33, 53.58), ('give2', '놓쳤네', 55.28, 56.77), ('hear1', '무슨 일이야?', 57.86, 58.51), ('hear2', '저쪽이다!', 60.21, 60.8), ('step1', '누가 뛰어?', 62.93, 63.47), ('step2', '발소리가 났는데', 65.46, 66.7), ('crash2', '찻길 쪽인데?', 68.16, 69.08), ('splash2', '누가 물장난이야?', 70.83, 72.05), ('cat1', '웬 고양이지?', 73.71, 74.51), ('cat2', '고양이가 왜 울어?', 76.33, 77.21), ('sunja3', '우리 순자를!', 78.97, 80.38)]
RAW=('puff','rest1') # 숨소리·하품: 웅얼거리게 하지 않고 굵기만 바꿈
def ana(t):
    n,txt,s,e=t;x=load(ROOT+f'voice/{n}.mp3') if MADE else X[int(max(0,s-.04)*sr):int((e+.06)*sr)].copy();f0,tt=pw.harvest(x,sr,f0_floor=65,f0_ceil=420);f0=pw.stonemask(x,f0,tt,sr)
    S=pw.cheaptrick(x,f0,tt,sr);A=pw.d4c(x,f0,tt,sr);E=10*np.log10(S.sum(1)+1e-9);on=np.where(E>E.max()-26)[0];a,b=on[0],on[-1]+1
    N=len(re.findall('[가-힣]',txt));cut=[a];L=(b-a)/N;sm=np.convolve(E,np.ones(5)/5,'same')
    for i in range(1,N):
        c=a+L*i;lo,hi=int(max(cut[-1]+L*.5,c-L*.35)),int(c+L*.35)+1;r=np.arange(lo,max(hi,lo+1));cut.append(int(r[np.argmin(sm[r]+.5*((r-c)/L*6)**2)]))
    return n,txt,f0,S,A,cut+[b]
def sm(M,s): # 시간 방향으로 번지게
    r=int(s*3)+1;k=np.exp(-.5*(np.arange(-r,r+1)/s)**2);k/=k.sum();Q=np.pad(M,((r,r),(0,0)),mode='edge') if M.ndim>1 else np.pad(M,r,mode='edge')
    return np.apply_along_axis(lambda c:np.convolve(c,k,'valid'),0,Q)
def warp(M,f): B=M.shape[1];q=np.minimum(np.arange(B)/f,B-1);return np.array([np.interp(q,np.arange(B),r) for r in M])
def fill(f0): v=np.where(f0>0)[0];return np.exp(np.interp(np.arange(len(f0)),v,np.log(f0[v]))) if len(v) else np.full(len(f0),110.)
if MADE: T=[q for q in T+T2 if not q[0].startswith((*RAW,'cover'))]
if NEW: T=[q for q in T2 if not q[0].startswith(RAW)]
with P(4) as p: D=list(p.map(ana,T))
# 글자 창고: (첫소리, 가운뎃소리, 받침, 조각)
bank=[];J=lambda c:((ord(c)-44032)//588,(ord(c)-44032)%588//28,(ord(c)-44032)%28)
for n,txt,f0,S,A,cut in D:
    for c,a,b in zip(re.findall('[가-힣]',txt),cut,cut[1:]):
        if n!='ask0' and (f0[a:b]>0).mean()>.35: bank.append((*J(c),np.log(S[a:b]+1e-16),A[a:b],f0[a:b]>0))
NEAR={1:0,5:4,3:2,7:6,10:7,11:5,15:5,14:4,9:0,12:8,17:13,19:18,6:4,2:0,16:20} # 비슷한 모음
def boss(txt): # 글자마다 가장 비슷한 조각을 이어 붙임
    rng=np.random.default_rng(zlib.crc32(txt.encode()));Ls,As,V,H=[],[],[],[];B=bank[0][3].shape[1];used=[];N=len(re.findall('[가-힣]',txt));i=0
    def rest(s): k=int(s/.005);Ls.append(np.full((k,B),-34.));As.append(np.ones((k,B)));V.append(np.zeros(k,bool));H.append(np.zeros(k))
    for m,ch in enumerate(txt):
        if ch in '.!?': rest(.26); continue
        if ch==',': rest(.16); continue
        if ch==' ': rest(.03); continue
        if not '가'<=ch<='힣': continue
        a,b,c=J(ch);sc=[4*(q[1]==b)+2.5*(NEAR.get(q[1],q[1])==NEAR.get(b,b))+2*(q[0]==a)+(bool(q[2])==bool(c))-2.5*(z in used[-4:])+rng.random()*.3 for z,q in enumerate(bank)];z=int(np.argmax(sc));used.append(z);q=bank[z]
        end=m+1<len(txt) and txt[m+1] in '.!?,' or m==len(txt)-1;k=int((.15 if not end else .25)/.005);j=np.linspace(0,len(q[3])-1,k).round().astype(int);L=q[3][j];L=L-np.log(np.exp(L).sum(1).max())+2
        e=np.minimum(1,np.minimum(np.arange(k)/3+.25,(k-np.arange(k))/(6. if end else 3.)));Ls.append(L+1.6*np.log(e)[:,None]);As.append(q[4][j]);V.append(q[5][j]);h=rng.uniform(-1.6,1.6)-2.2*i/N+(-1.5 if end else 0)+(4 if end and txt[m+1:m+2]=='?' else 0);H.append(np.full(k,h));i+=1
    return np.concatenate(Ls),np.concatenate(As),np.concatenate(V),np.concatenate(H)
def stretch(t,*M): n=len(M[0]);j=np.linspace(0,n-1,int(n/t));i=np.floor(j).astype(int);return [m[i] for m in M]
def synth(L,A,f): return pw.synthesize(f.astype(float),np.exp(np.clip(L,-36,None)).copy('C'),np.clip(A,0,1).copy('C'),sr,5.)
def mumble(L,A,V,pitch,form,key,m=(4.5,.14,1000,1.25)): # 입을 다문 듯: 말소리 모양을 번지게 + 혀 소리 지움 + 목소리는 안 끊기게
    lev=np.log(np.exp(L).sum(1));L0=L-lev[:,None];spk=lev>lev.max()-7;avg=L0[spk].mean(0);L1=(1-m[1])*sm(L0,m[0])+m[1]*avg;B=L.shape[1];hz=np.arange(B)*sr/2/(B-1);tilt=-np.clip(np.log2(np.maximum(hz,1)/m[2]),0,None)*m[3]
    lv=sm(np.maximum(lev,lev.max()-9),1.6);lv=lv+.9*(lv-sm(lv,16));q=sm(spk.astype(float),3);L2=warp(L1+tilt,form)+(lv+np.log(np.clip(q,1e-5,1))*2.5)[:,None];return synth(L2,np.clip(sm(A,6)*.5,0,1),sm(pitch,5)*(1+.012*np.sin(np.arange(len(pitch))*.005*2*np.pi*5.2)))
def robot(L,A,V,pitch,form,key): # 음높이를 계단처럼 + 쇳소리
    q=12*np.log2(pitch/82);q=np.round(np.median(np.pad(q,12,mode='edge')[np.arange(len(q))[:,None]+np.arange(0,25)],axis=1)/2)*2;f=np.where(V|(sm(V.astype(float),4)>.3),82*2**(q/12),0.);y=synth(warp(L,form),A*.7,f);t=np.arange(len(y))/sr;y=y/abs(y).max();return .62*y+.38*y*np.sign(np.sin(2*np.pi*55*t))
def chief(L,A,V,pitch,form,key,rough=.5,breath=.35,nose=0): # 사장님 '쉰 목소리': 경비와 달리 음절이 또박또박 끊기고, 쇳소리·숨소리가 섞임
    rng=np.random.default_rng(zlib.crc32(key.encode()));lev=np.log(np.exp(L).sum(1));L0=L-lev[:,None];B=L.shape[1];hz=np.arange(B)*sr/2/(B-1);L1=sm(L0,3.2)-np.clip(np.log2(np.maximum(hz,1)/1500),0,None)*.8+1.6*np.exp(-((hz-2100)/700)**2)
    if nose: L1=L1+nose*(1.8*np.exp(-((hz-1050)/260)**2)-1.6*np.exp(-((hz-600)/200)**2))
    f=sm(pitch,2)*(1+rough*.05*sm(rng.normal(size=len(pitch)),1.2));y=synth(warp(L1,form)+lev[:,None],np.clip(sm(A,3)+breath,0,1),f);n=len(y);ph=np.cumsum(np.interp(np.arange(n)/sr/.005,np.arange(len(f)),f))/sr;return y*(1-rough*.55*(.5+.5*np.sin(np.pi*ph*1.0)))
def radio(y,key): # 무전기: 좁은 소리 + 찌그러짐 + 잡음 + 시작 '치직' · 끝 '칙-삑'
    from scipy.signal import butter,sosfilt
    rng=np.random.default_rng(zlib.crc32(key.encode()));bp=lambda x,a,b,o=3:sosfilt(butter(o,[a,b],'band',fs=sr,output='sos'),x);y=bp(y,420,2700);y=np.tanh(y/np.percentile(abs(y),98)*1.5);a,b=int(.13*sr),int(.2*sr);z=np.r_[np.zeros(a),y,np.zeros(b)];n=rng.normal(size=len(z));n=bp(n,700,3600);n/=n.std();g=np.full(len(z),.028)
    crack=np.repeat(rng.random(len(z)//2400+1)>.93,2400)[:len(z)];g[crack]=.09;g[:int(.085*sr)]=.3*np.linspace(1,.6,int(.085*sr));g[-b:]=0;g[-b:-b+int(.07*sr)]=.33;out=bp(z*.8,380,3000,2)+n*g;t=np.arange(int(.075*sr))/sr;s=len(z)-int(.1*sr);out[s:s+len(t)]+=.22*np.sin(2*np.pi*1250*t)*np.hanning(len(t))**.3;return out
def wr(o,y,lo,f='highpass=f=60',br='80k',rate='44100'):
    y=y/abs(y).max()*.8;b=y.astype(np.float32).tobytes();c=['ffmpeg','-hide_banner','-nostats','-f','f32le','-ar','48000','-ac','1','-i','-','-af'];f+=',apad=pad_dur=0.5';g=lambda z:sp.run(c+[f+','+z,'-f','null','-'],input=b,capture_output=True).stderr.decode()
    pk=float(re.search(r'max_volume: (\S+)',g('volumedetect'))[1]);I=float(re.findall(r'I:\s+(\S+) LUFS',g('ebur128=framelog=quiet'))[-1]);sp.run(c+[f'{f},volume={min(lo-I,-1-pk):.2f}dB,atrim=0:{len(y)/sr+.06:.3f}','-v','error','-y','-ac','1','-ar',rate,'-b:a',br,o],input=b,check=True,capture_output=True)
COV='lowpass=f=900:p=2,equalizer=f=260:t=q:w=1.2:g=6,aecho=0.9:0.6:9|17:0.45|0.3'

def guard(d): # 경비 '조금 웅얼'
    n,txt,f0,S,A,cut=d;a,b=max(0,cut[0]-4),min(len(S),cut[-1]+8);L,A,V,p=stretch(.85,np.log(S[a:b]+1e-16),A[a:b],f0[a:b]>0,fill(f0)[a:b])
    y=synth(warp(L,.84),A,np.where(V,p*2**(-5/12),0.)) if n.startswith(RAW) else mumble(L,A,V,p*2**(-5/12),.84,n)
    wr(ROOT+f'voice/{n}.mp3',y,-15 if re.match('chase|grab|sunja|lift|friend|fish|sting|free1',n) else -18,COV if n.startswith('cover') else 'highpass=f=60')
SOFT=(1.2,.85,350,-.75) # made: 글자 사이만 잇고, 먹먹해진 만큼 밝게
def sid(t): # talk.js의 sayId와 같은 계산
    h=5381
    for c in t: h=(h*33^ord(c))&0xffffffff
    return f'{h:08x}'
NUM={'1분 30초':'일분 삼십초','30년':'삼십년','20년':'이십년','3분':'삼분','F를':'에프를'}
def say(z):
    t,who=z;q=t
    for a,b in NUM.items(): q=q.replace(a,b)
    L,A,V,H=boss(q);o=ROOT+f'voice/say/{sid(t)}.mp3'
    if who=='boss': wr(o,chief(L,A,V,150*2**(H*1.4/12),1.02,q),-18,br='40k',rate='22050')
    elif who=='radio': wr(o,radio(robot(L,A,V,96*2**(H*1.3/12),.86,q),q),-18,br='40k',rate='22050')
    else: # 경비: 관리실·이야기 = 그대로, 호수 지킴이·주차 담당은 조금 높고 밝게
        hi,form={'guard':(1,1),'lake':(1.1,1.04),'car':(1.22,1.08)}[who];wr(o,mumble(L,A,V,100*hi*2**(H*1.5/12),form if MADE else .84*form,q,SOFT if MADE else (4.5,.14,1000,1.25)),-18,br='40k',rate='22050')
def lines(): # talk.js에서 대사 읽기
    js="const s=require('fs').readFileSync(process.argv[1],'utf8'),a=s.indexOf('export const STORY'),e=s.indexOf('let shot');const {STORY,MANY,FREE,RADIO,PEEK}=new Function(s.slice(a,e).replace(/export const/g,'const').replace(/\\/\\/[^\\n]*$/gm,'')+';return {STORY,MANY,FREE,RADIO,PEEK}')(),o={};for(const t of PEEK)o[t]='boss';for(const q of [...STORY.flat(2),...MANY])if(Array.isArray(q))o[q[1]]='boss';else if(q.guard)o[q.say]='guard';for(const q of Object.values(FREE).flat(1))if(Array.isArray(q))o[q[1]]='boss';for(const t of Object.values(RADIO).flat())o[t]='radio';const u=require('fs').readFileSync(process.argv[1].replace('stealth/talk.js','guards/people.js'),'utf8').replace(/export const/g,'const').replace(/\\/\\/[^\\n]*$/gm,''),{GUARDS,SORRY,HURT,PARKED,MOVE}=new Function(u+';return {GUARDS,SORRY,HURT,PARKED,MOVE}')();for(const w of GUARDS)for(const q of Object.values(w.lines).flat(2))o[q.say]??=w.id==='office'?'guard':w.id;for(const t of [...SORRY,...HURT,...Object.values(PARKED)].flat().concat(MOVE.yes,MOVE.no,MOVE.gone))o[t]='car';console.log(JSON.stringify(o))"
    return json.loads(sp.run(['node','-e',js,ROOT+'talk.js'],capture_output=True,text=True,check=True).stdout)
if __name__=='__main__':
    os.makedirs(ROOT+'voice/say',exist_ok=True);G=lines();keep={sid(t)+'.mp3' for t in G};assert len(keep)==len(G)
    for f in os.listdir(ROOT+'voice/say'):
        if f not in keep: os.remove(ROOT+'voice/say/'+f) # 없어진 대사
    if MADE: G={t:w for t,w in G.items() if w in('guard','lake','car') and not os.path.exists(ROOT+f'voice/say/{sid(t)}.mp3')}
    if NEW: G={t:w for t,w in G.items() if not os.path.exists(ROOT+f'voice/say/{sid(t)}.mp3')}
    with P(4) as p:
        if not ONLY and not NEW and not MADE:
            list(p.map(guard,D))
            if len(REC)>1: X=load(REC[1]);list(p.map(guard,p.map(ana,T2)))
        list(p.map(say,G.items()))
    print('경비',len(D),'이야기',len(G))
