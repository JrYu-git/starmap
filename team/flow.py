"""Local, shared Git worktree queue. No network, push, release tag or main updates."""
import argparse
import datetime
import fcntl
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

sys.dont_write_bytecode=True
from check import check

HERE=Path(__file__).resolve().parents[1]
LANES=('codex','ds')
INTEGRATION='team/integration'

def require(value,msg):
    if not value:
        raise ValueError(msg)

def git(p,*args,content=None,binary=False):
    proc=subprocess.run(['git',*args],cwd=p,input=content,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    if proc.returncode:
        raise RuntimeError((proc.stderr or proc.stdout).decode(errors='replace')[:1200] or 'Git 操作失败')
    return proc.stdout if binary else proc.stdout.decode().strip()

def now():
    return datetime.datetime.now().astimezone().isoformat(timespec='seconds')

def encode(obj):
    return json.dumps(obj,ensure_ascii=False,indent=2)+'\n'

def store(path,text):
    with tempfile.NamedTemporaryFile(mode='w',encoding='utf-8',dir=path.parent,delete=False) as f:
        f.write(text)
        f.flush()
        os.fsync(f.fileno())
    os.replace(f.name,path)

def common(p):
    return Path(git(p,'rev-parse','--path-format=absolute','--git-common-dir')).resolve()

def head(p):
    return git(p,'rev-parse','HEAD')

def branch(p):
    return git(p,'branch','--show-current')

def clean(p):
    require(not git(p,'status','--porcelain','--untracked-files=all'),str(p)+' 有未提交的改动，请先处理')
    for name in ('MERGE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','rebase-merge','rebase-apply','sequencer'):
        require(not Path(git(p,'rev-parse','--path-format=absolute','--git-path',name)).exists(),'Git 操作尚未结束')

def ancestor(p,old,new):
    return subprocess.run(['git','merge-base','--is-ancestor',old,new],cwd=p).returncode==0

def event(db,message):
    db['events'].append(dict(time=now(),text=message))
    print(message)

def configure(a):
    root=common(HERE)
    paths={k:str(Path(getattr(a,k)).resolve()) for k in ('integration',*LANES)}
    require(len(set(paths.values()))==3,'需要三个独立目录')
    for lane,s in paths.items():
        p=Path(s)
        require(common(p)==root and branch(p)=='team/'+lane and head(p)==head(HERE),'目录、分支或起点不一致 '+s)
        clean(p)
    desk=Path(a.desk).resolve()
    require(desk.is_file() and 'starmap-v09145' in desk.read_text(encoding='utf-8'),'请指定星图工作台')
    require(not desk.with_name('starmap-team.js').exists(),'已存在协作快照，请核对该工作台')
    return dict(schema=1,paths=paths,desk=str(desk),base=head(HERE),hashes=json.loads((HERE/'team/hashes.json').read_text()),tasks={},candidate=None,events=[])

def snapshot(db):
    lanes={}
    for name,s in db['paths'].items():
        p=Path(s)
        lanes[name]=dict(path=s,branch=branch(p),head=head(p),dirty=bool(git(p,'status','--porcelain')))
    return dict(schema=1,project='starmap-v09145',at=now(),lanes=lanes,tasks=db['tasks'],
                candidate=db['candidate'],events=db['events'][-60:],base=db['base'],
                last=(db.get('accepted') or [None])[-1])

def publish(db):
    obj=snapshot(db)
    path=Path(db['desk']).with_name('starmap-team.js')
    store(path,'window.STARMAP_TEAM = '+encode(obj).replace('<','\\u003c')+';\n')
    return obj

def current(db,lane):
    return next((t for t in db['tasks'].values() if t['lane']==lane and t['status'] in ('active','ready')),None)

def integration(db):
    p=Path(db['paths']['integration'])
    require(branch(p)==INTEGRATION,'请先恢复集成目录的 team/integration 分支')
    return p

def task(db,n):
    require(n in db['tasks'],'没有领取 #'+n)
    return db['tasks'][n]

def start(db,a):
    num=a.id
    require(a.lane in LANES, '未知工作区')
    p=Path(db['paths'][a.lane])
    i=integration(db)
    require(num not in db['tasks'],'任务编号已存在，不能重复领取')
    require(not current(db,a.lane),'该工作区已有任务，请先集成或暂存')
    require(branch(p)=='team/'+a.lane,'工作区没有停在待命分支')
    clean(p)
    base=head(i)
    require(ancestor(i,head(p),base),'待命分支有未集成的提交')
    name='task/'+a.lane+'-'+num
    title=a.title or json.loads((HERE/'team/titles.json').read_text()).get(num)
    require(title and title.strip(),'新任务请加 --title 说明标题')
    git(p,'switch','--no-track','-c',name,base)
    db['tasks'][num]=dict(id=num,title=title,lane=a.lane,branch=name,status='active',base=base,
                          head='',proof='',at=now())
    event(db,'#'+num+' '+title+' · '+name+' 已从 '+base[:9]+' 领取')
    print(p)

def verify_tip(db,t):
    p=Path(db['paths'][t['lane']])
    require(branch(p)==t['branch'],'任务分支与目录不符')
    clean(p)
    require(head(p)==t['head'],'任务在送验后发生变化，请重新 ready')
    return p

def update(db,a):
    t=task(db,a.id)
    p=Path(db['paths'][t['lane']])
    clean(p)
    if a.action=='resume':
        require(t['status']=='parked' and not current(db,t['lane']) and branch(p)=='team/'+t['lane'],'不能恢复此任务')
        git(p,'switch',t['branch'])
        t['status']='active'
    else:
        require(t['status'] in ('active','ready') and branch(p)==t['branch'],'任务尚未开始或已集成')
        if a.action=='park':
            git(p,'switch','team/'+t['lane'])
            t['status']='parked'
        else:
            require(a.proof.strip() and a.proof.strip() not in ('实际输入与验证结果','复测输入、实际结果、影响和未测范围'),'请填写真实验收证据')
            sha=head(p)
            require(sha!=t['base'] and ancestor(p,t['base'],sha),'需在任务基线上提交实际改动')
            require(git(p,'diff','--name-only',t['base'],sha),'没有文件变化')
            git(p,'diff','--check',t['base'],sha)
            t.update(status='ready',head=sha,proof=a.proof.strip())
    if db['candidate'] and a.id in db['candidate']['ids']:
        db['candidate']=None
    t['at']=now()
    event(db,'#'+a.id+' '+t['title']+' · '+{'ready':'已送验 '+t['head'][:9],'parked':'已暂存','active':'已恢复'}[t['status']])

def candidate(db,a):
    i=integration(db)
    clean(i)
    require(len(a.ids)==len(set(a.ids)),'任务编号重复')
    base=sha=head(i)
    tips={}
    for n in a.ids:
        t=task(db,n)
        require(t['status']=='ready','#'+n+' 还未送验')
        verify_tip(db,t)
        tip=t['head']
        require(not ancestor(i,tip,sha),'该改动已经包含在候选中')
        tips[n]=tip
        # Merge into unreferenced objects first. No checked-out file is touched.
        tree=git(i,'merge-tree','--write-tree',sha,tip).splitlines()[0]
        sha=git(i,'-c','user.name=Starmap Integration','-c','user.email=integration@localhost','commit-tree',tree,'-p',sha,'-p',tip,'-m','Integrate #'+n+' '+t['title'])
    git(i,'diff','--check',base,sha)
    with tempfile.TemporaryDirectory(prefix='star-candidate-') as d:
        game=Path(d)/'network.html'
        game.write_bytes(git(i,'show',sha+':network.html',binary=True))
        tests=check(game)
    require(tests['hashes']==db['hashes'] or (a.reason and a.reason.strip()),
            '历史校验码已变化，请审查差异 '+str(tests['hashes'])+'，有意改变规则时加 --reason 记录原因')
    for n in a.ids:
        verify_tip(db,task(db,n))
    require(head(i)==base,'集成基线已变化，重新生成候选')
    name='candidate/'+sha[:12]
    git(i,'branch',name,sha)
    db['candidate']=dict(ids=a.ids,tips=tips,sha=sha,branch=name,base=base,checks=tests,reason=a.reason or '',at=now())
    event(db,'候选 '+name+' 已通过自检 · '+', '.join('#'+n for n in a.ids))
    print('审阅 git diff '+base[:12]+' '+name+' 后，可执行 python3 team/flow.py accept '+sha[:12])

def accept(db,a):
    c=db['candidate']
    require(c and a.sha in (c['sha'][:12],c['sha']),'请输入当前候选的 12 位或完整提交号')
    i=integration(db)
    clean(i)
    require(head(i)==c['base'] and git(i,'rev-parse','refs/heads/'+c['branch'])==c['sha'],'候选或基线变化，需重验')
    for n in c['ids']:
        t=task(db,n)
        require(t['status']=='ready' and t['head']==c['tips'][n],'送验信息已变化')
        verify_tip(db,t)
    git(i,'merge','--ff-only',c['sha'])
    for n in c['ids']:
        t=task(db,n)
        t.update(status='integrated',merged=c['sha'],at=now())
    db['hashes']=c['checks']['hashes']
    db.setdefault('accepted',[]).append(c)
    db['candidate']=None
    event(db,c['branch']+' 已进入 team/integration，未发布')
    for t in [task(db,n) for n in c['ids']]:
        try:
            p=verify_tip(db,t)
            git(p,'switch','team/'+t['lane'])
            git(p,'merge','--ff-only',c['sha'])
        except (RuntimeError,ValueError) as err:
            print('已集成，需手动检查待命目录',err,file=sys.stderr)
    # Keep unused, clean staging branches in sync. Never touch a busy lane.
    for lane in LANES:
        p=Path(db['paths'][lane])
        try:
            if not current(db,lane) and branch(p)=='team/'+lane and head(p)==c['base']:
                clean(p)
                git(p,'merge','--ff-only',c['sha'])
        except (RuntimeError,ValueError) as err:
            print('空闲目录未同步，检查后再领取',err,file=sys.stderr)

def number(s):
    require(re.fullmatch('[0-9]{1,8}',s) and int(s)>0,'请使用正整数任务号')
    return str(int(s))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    subs=parser.add_subparsers(dest='action',required=True)
    setup=subs.add_parser('init')
    for opt in ('integration','codex','ds','desk'):
        setup.add_argument('--'+opt,required=True)
    subs.add_parser('status')
    for cmd in ('start','park','resume','ready'):
        sp=subs.add_parser(cmd)
        sp.add_argument('id',type=number)
        if cmd=='start':
            sp.add_argument('lane',choices=LANES)
            sp.add_argument('--title')
        if cmd=='ready':
            sp.add_argument('--proof',required=True)
    sp=subs.add_parser('candidate')
    sp.add_argument('ids',type=number,nargs='+')
    sp.add_argument('--reason')
    subs.add_parser('accept').add_argument('sha')
    a=parser.parse_args()
    home=common(HERE)/'starmap-team'
    home.mkdir(exist_ok=True)
    file=home/'board.json'
    with (home/'board.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        if a.action=='init':
            require(not file.exists(),'已经初始化')
            db=configure(a)
            event(db,'协作已启用 · 基线 '+db['base'][:9])
        else:
            require(file.exists(),'请先在集成目录初始化')
            db=json.loads(file.read_text())
            require(all(common(p)==common(HERE) for p in db['paths'].values()),'工作区发生移动，请核对登记路径')
            if a.action=='status':
                print(encode(publish(db)))
                return
            try:
                dict(start=start,ready=update,park=update,resume=update,candidate=candidate,accept=accept)[a.action](db,a)
            except (RuntimeError,ValueError,subprocess.SubprocessError,OSError) as exc:
                if a.action=='candidate':
                    db['candidate']=None
                    event(db,'候选未通过 · '+str(exc)[:400])
                    store(file,encode(db))
                    publish(db)
                raise
        store(file,encode(db))
        publish(db)

if __name__=='__main__':
    try:
        main()
    except (RuntimeError,ValueError,OSError,subprocess.SubprocessError) as e:
        sys.exit('未完成 · '+str(e))
