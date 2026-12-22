# Étiquette d'état d'un agent, style A « verre » (retenu le 22/12) : un agent peut avoir plusieurs tickets.
# ticket = (clé, titre, fait, total, action, suivi)  ; total None = pas encore de liste de tâches -> estimation « ~ »
GLASS=('background:linear-gradient(140deg,rgba(255,255,255,.20),rgba(255,255,255,.05) 55%,rgba(255,255,255,.10)),rgba(12,20,40,.42);'
       'backdrop-filter:blur(14px) saturate(170%);-webkit-backdrop-filter:blur(14px) saturate(170%);border:1px solid rgba(255,255,255,.28);'
       'box-shadow:0 10px 30px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.25)')
MAXL=2
def frac(t): return t[2]/t[3] if t[3] else .75
def txt(t): return f'{t[2]}/{t[3]}' if t[3] else '~'
def global_(ts):
    if any(t[3] is None for t in ts): return sum(frac(t) for t in ts)/len(ts), '~'
    a=sum(t[2] for t in ts); b=sum(t[3] for t in ts); return a/b, f'{a}/{b}'
def anneau(col,f,lab,sz=34,ep=4):
    return (f'<div style="width:{sz}px;height:{sz}px;border-radius:50%;background:conic-gradient({col} {f*360:.0f}deg,rgba(255,255,255,.16) 0);display:flex;align-items:center;justify-content:center;flex:none">'
            f'<div style="width:{sz-2*ep}px;height:{sz-2*ep}px;border-radius:50%;background:rgba(10,16,30,.6);display:flex;align-items:center;justify-content:center;font-size:{10 if len(lab)<4 else 9}px;font-weight:700;color:#fff">{lab}</div></div>')
def barre(col,f):
    return f'<div style="height:3px;border-radius:2px;background:rgba(255,255,255,.18)"><div style="width:{f*100:.0f}%;height:3px;border-radius:2px;background:{col}"></div></div>'
def etiquette(img,role,grade,niv,col,ts,repos='💤 au repos · aucun ticket'):
    multi=f' · <span style="color:#fff">{len(ts)} tickets</span>' if len(ts)>1 else ''
    head=f'<div style="font-weight:700;color:#fff;white-space:nowrap">{role} <span style="font-weight:500;color:rgba(255,255,255,.72)">· {grade} · niv. {niv}</span>{multi}</div>'
    if not ts:
        return (f'<div class="etq" style="display:flex;align-items:center;gap:9px;{GLASS};border-radius:16px;padding:6px 12px 6px 6px;font-size:11px;line-height:1.35">'
                f'<img src="{img}" alt="" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,.14);object-fit:cover;flex:none"><div>{head}<div class="etq-repos" style="color:rgba(226,236,250,.82)">{repos}</div></div></div>')
    f,l=global_(ts)
    rows=''.join(f'<div style="display:grid;grid-template-columns:auto auto 40px auto;gap:6px;align-items:center;margin-top:2px;white-space:nowrap">'
                 f'<span style="font-weight:700;color:{"#fde68a" if t[5] else "#fff"}">{t[0]}</span><span style="color:{"#fde68a" if t[5] else "rgba(255,255,255,.88)"}">{t[1]}</span>{barre(col,frac(t))}<span style="color:#fff;font-weight:600">{txt(t)}</span></div>' for t in ts[:MAXL])
    plus=f'<div style="color:rgba(255,255,255,.7);font-size:10px">+{len(ts)-MAXL} autre{"s" if len(ts)-MAXL>1 else ""}</div>' if len(ts)>MAXL else ''
    act=f'<div style="color:#fff;white-space:nowrap"><span style="color:{col}">●</span> {ts[0][4]}</div>'
    return (f'<div class="etq" style="display:flex;align-items:center;gap:9px;{GLASS};border-radius:16px;padding:7px 12px 7px 7px;font-size:11px;line-height:1.35">'
            f'{anneau(col,f,l)}<div>{head}{act}{rows}{plus}</div></div>')
