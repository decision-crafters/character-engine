"""Start First Light in an existing Ikemen GO installation."""
import argparse
import os
from pathlib import Path
import re
import subprocess
import uuid

roster={'renzo':'renzo_sol','sable':'fl_sable','bennu':'fl_bennu'}
modes=['solo','versus','watch','ladder']
def choose(title,items):
    print('\n'+title)
    for n,item in enumerate(items,1):
        print(f'  {n}  {item.title()}')
    while True:
        ans=input('> ').strip()
        if ans.isdigit() and 0<int(ans)<=len(items):
            return items[int(ans)-1]

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game',type=Path,help='Path to your Ikemen GO executable')
    parser.add_argument('--mode',choices=modes)
    parser.add_argument('--p1',choices=roster)
    parser.add_argument('--p2',choices=roster)
    parser.add_argument('--cpu',type=int,choices=range(1,9),default=8)
    opt=parser.parse_args()
    root=Path(__file__).resolve().parent
    exe=opt.game
    if not exe:
        names=['Ikemen_GO.exe','Ikemen_GO_Win64.exe','Ikemen_GO_Win32.exe'] if os.name=='nt' else ['Ikemen_GO_Linux','Ikemen_GO','Ikemen_GO_macOS']
        exe=next((root/n for n in names if (root/n).is_file()),None)
    if not exe or not exe.is_file():
        parser.error('Place play.py next to Ikemen GO or specify --game with its executable path.')
    exe=exe.resolve()
    for fighter in roster.values():
        for ext in ['air','sff','snd','cmd','cns','def']:
            if not (exe.parent/'chars'/fighter/(fighter+'.'+ext)).is_file():
                parser.error(f'Install the chars folder beside the game. Missing {fighter}.{ext}')
    for ext in ['sff','def']:
        if not (exe.parent/'stages'/('shrine.'+ext)).is_file():
            parser.error('Install the shrine stage beside the game.')
    print('FIRST LIGHT    /    IKEMEN GO')
    print('Solo  ·  Local versus  ·  Watch CPUs  ·  Winner faces Bennu')
    mode=opt.mode or choose('Game mode',modes)
    def fight(one,two):
        pair=[roster[one],roster[two]]
        args=[str(exe),'-p1',pair[0],'-p2',pair[1],'-s','stages/shrine.def','-rounds','1','-time','99','-nomusic']
        if mode in ['watch','ladder']:
            args+=['-p1.ai',str(opt.cpu)]
        if mode!='versus':
            args+=['-p2.ai',str(opt.cpu)]
        if mode=='ladder':
            log=exe.parent/('first-light-'+uuid.uuid4().hex[:12]+'.txt')
            args+=['-log',log.name]
        subprocess.run(args,cwd=exe.parent,check=True)
        if mode=='ladder' and log.exists():
            text=log.read_text(encoding='utf8')
            result=re.search(r'\["WinSide"\] => ([01])\b',text)
            if result and re.findall(r'\["Name"\] => "([^"]+)"',text)==pair:
                return [one,two][int(result[1])]
    if mode=='ladder':
        winner=fight('renzo','sable')
        if winner:
            winner=fight(winner,'bennu')
        print('Winner  '+winner.title() if winner else 'Ladder stopped without a decisive result.')
    else:
        one=opt.p1 or choose('First fighter',list(roster))
        two=opt.p2 or choose('Second fighter',[s for s in roster if s!=one])
        if one==two:
            parser.error('Choose two different fighters for distinct palettes.')
        fight(one,two)
if __name__=='__main__':
    main()
