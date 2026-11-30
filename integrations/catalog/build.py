"""Build an embedded product from a disposable, pinned upstream checkout with npm ci installed."""
from pathlib import Path
import json, shutil, subprocess, sys, urllib.request

here = Path(__file__).resolve().parent
name, path = sys.argv[1:]
root = Path(path).resolve()
versions = {'motoboy':'f28c26b0dd29696b6fb23d00d0ef9217e1201aa6','lumikids':'55ed45679a61a282b9e490df744c13870b99f16a','desk':'081c0050ccf6b9b5060cc191ae86a857ab61d928'}
def git(*args):
    return subprocess.check_output(['git','-C',root,*args]).decode('utf8')
assert git('rev-parse','HEAD').strip() == versions[name]
def original(p): return git('show','HEAD:'+p)
def write(p, data):
    dest=root/p
    dest.parent.mkdir(exist_ok=True,parents=True)
    dest.write_text(data,encoding='utf8')
project=root
if name=='motoboy':
    p='src/App.tsx'
    s=original(p).replace("window.history.pushState({}, '', path)","window.history.pushState({}, '', '#' + path)").replace("const pathname = window.location.pathname","const pathname = window.location.hash.slice(1)")
    s=s.replace('  function navigate(path: string)',"""  useEffect(() => {
    const route = readRoute()
    const role = route.name === 'client' ? 'client' : route.name === 'courier' ? 'courier' : 'admin'
    void login(role)
  }, [])

  function navigate(path: string)""")
    write(p,s.replace('/assets/','/vendor/motoboy/assets/'))
    p='src/components/MapCanvas.tsx'
    write(p,original(p).replace('/assets/','/vendor/motoboy/assets/'))
elif name=='lumikids':
    write('src/lib/api.ts',(here/'lumi-guest.ts').read_text(encoding='utf8'))
    for p in ('src/App.tsx','src/index.css'):
        write(p,original(p).replace('BrowserRouter','HashRouter').replace('/ai-assets/','/vendor/lumikids/ai-assets/'))
    for category in ('catalog','games','stories','printables'):
        with urllib.request.urlopen('https://lumikids-backend.vercel.app/api/'+category,timeout=20) as r:
            content=json.load(r)
        assert content.get('categories' if category=='catalog' else category)
        write('public/data/'+category+'.json',json.dumps(content,ensure_ascii=False))
else:
    project=root/'frontend'
    p='frontend/src/App.tsx'
    app='\n'.join(line for line in original(p).splitlines() if not line.startswith('const CopilotWorkspace = lazy('))
    start=app.index('      {copilotLaunchKey > 0 ? (')
    write(p,app[:start]+app[app.index(') : null}',start)+len(') : null}'):])
    p='frontend/src/components/AppChrome.tsx'
    chrome=original(p)
    index=chrome.index('onClick={onOpenCopilot}')
    start=chrome.rindex('<button',0,index)
    write(p,chrome[:start]+chrome[chrome.index('</button>',index)+len('</button>'):])
    prefix='frontend/src/lib/'
    for p in ('domain/ticketRepository.ts','domain/serviceDeskCatalog.ts','ai/agents/IntakeQualityAgent.ts'):
        s=original('backend/src/'+p).replace('import { randomUUID } from "node:crypto";','const randomUUID = () => crypto.randomUUID();')
        s=s.replace('constructor() {\n    this.seed();','constructor(rows = []) {\n    for (const row of rows) { this.tickets.set(row.id,row);this.sequence=Math.max(this.sequence,Number(row.number.split("-")[1])) }')
        write(prefix+p,s)
    triage=original('backend/src/ai/agents/TicketTriageAgent.ts')
    write(prefix+'ai/agents/fallback.ts','export '+triage[triage.index('function fallbackTriage'):])
    write(prefix+'guest.ts',(here/'desk-guest.ts').read_text(encoding='utf8'))
    api=original(prefix+'api.ts')
    write(prefix+'api.ts','import { guestRequest } from "./guest";\n'+api[:api.index('  const headers = new Headers')]+'  return guestRequest(path, init) as Promise<T>;\n}\n')
    p='frontend/src/views/tickets/TicketWorkspaceView.tsx'
    s='\n'.join(line for line in original(p).splitlines() if not line.startswith('const TicketAssistantChat = lazy('))
    start=s.index('          <Suspense fallback={<TicketAssistantChatFallback')
    write(p,s[:start]+s[s.index('</Suspense>',start)+len('</Suspense>'):])
destination=here.parent.parent/'vendor'/name
subprocess.run(['node',str(root/'node_modules/vite/bin/vite.js'),'build','--base=/vendor/'+name+'/','--outDir',str(destination),'--emptyOutDir'],cwd=project,check=True)
