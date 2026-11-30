"""Build the visitor edition from the pinned ProjectChat client. Requires Python and Node."""
import os, shutil, subprocess, tempfile
from pathlib import Path

here = Path(__file__).resolve().parent
revision = '060e7eab3168d3ed96d2111a65e202943d6ce0f6'
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    checkout = Path(tmp) / 'ProjectChat'
    subprocess.run(['git','clone','-q','https://github.com/Juanblack1/ProjectChat.git',str(checkout)],check=True)
    subprocess.run(['git','-C',str(checkout),'checkout','-q',revision],check=True)
    client=checkout/'Client'
    def write(path,value): (client/path).write_text(value,encoding='utf8')
    def change(path,old,new):
        s=(client/path).read_text(encoding='utf8')
        if old not in s: raise ValueError(path)
        write(path,s.replace(old,new))
    shutil.copyfile(here/'guest.js',client/'src/utils/SupabaseChat.js')
    shutil.copyfile(here/'GuestMain.jsx',client/'src/components/Main.jsx')
    shutil.rmtree(client/'src/pages/api')
    for name in ['login','onboarding','logout']: (client/f'src/pages/{name}.jsx').unlink()
    write('next.config.js',"module.exports={output:'export',images:{unoptimized:true},reactStrictMode:false};")
    p='src/components/Chatlist/List.jsx'
    change(p,'...(aiContact ? [aiContact] : []), ...sourceContacts','...sourceContacts')
    p='src/components/Chatlist/ChatListHeader.jsx'
    s=(client/p).read_text(encoding='utf8')
    write(p,'import {leave} from "@/utils/SupabaseChat";\n'+s[:s.index('  const logout =')]+ '  const logout=leave;\n'+s[s.index('  const resetDemo'):])
    p='src/components/Chat/ChatHeader.jsx'
    change(p,'<BsThreeDotsVertical','{false && <BsThreeDotsVertical')
    change(p,'onClick={showContextMenu}\n      />','onClick={showContextMenu}\n      />}')
    write('src/styles/globals.css',(client/'src/styles/globals.css').read_text(encoding='utf8')+'\n#\u005f_next .h-screen .h-screen {height:100%;min-height:0} #__next .max-h-screen{max-height:100%}\n')
    write('src/styles/globals.css',(client/'src/styles/globals.css').read_text(encoding='utf8')+(here/'visitor.css').read_text())
    npm='npm.cmd' if os.name=='nt' else 'npm'
    subprocess.run([npm,'ci','--no-audit','--no-fund'],cwd=client,check=True)
    subprocess.run(['node','node_modules/next/dist/bin/next','build','--webpack'],cwd=client,check=True,env={**os.environ,'NEXT_PUBLIC_DEMO_MODE':'false','NEXT_TELEMETRY_DISABLED':'1'})
    shutil.copytree(client/'out',here/'out',dirs_exist_ok=True)
