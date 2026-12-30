#!/usr/bin/env python3
# INDICE-MARCAS-INICIO (Paulo, 2026-12-27 09:53 America/Sao_Paulo)
# AUX 99 | fly/.github/scripts/diagnostico.py | TOP 22 | estado: usado
# Resumo: diagnostico da fila
# Buscar a marca leva do indice direto a parte e da parte ao indice. Parte nova numero novo no fim, nunca trocar.
# INDICE-MARCA fly/.github/scripts/diagnostico.py#P01-get | parte get | linha 0034
#   entrada: dados fila | saida: diagnostico.json | quem chama: workflow diagnostico
#   erro que pega: divergencia desta parte contra o esperado do TOP 22, com prova, nunca silencio
#   teste: conferir_indice_marcas.py bom passa ruim barra e rodada do Auditor do TOP
#   dependencia: arquivo pronto no GitHub | proibicao: nao chamar Cloudflare vazio teste ou codigo por codigo, cota 100 mil
#   volta atras: versao anterior no Git, sem apagar relatorio, producao sem parar
# INDICE-MARCA fly/.github/scripts/diagnostico.py#P02-main | parte main | linha 0045
#   entrada: dados fila | saida: diagnostico.json | quem chama: workflow diagnostico
#   erro que pega: divergencia desta parte contra o esperado do TOP 22, com prova, nunca silencio
#   teste: conferir_indice_marcas.py bom passa ruim barra e rodada do Auditor do TOP
#   dependencia: arquivo pronto no GitHub | proibicao: nao chamar Cloudflare vazio teste ou codigo por codigo, cota 100 mil
#   volta atras: versao anterior no Git, sem apagar relatorio, producao sem parar
# INDICE-MARCA fly/.github/scripts/diagnostico.py#P03-main | parte main | linha 0086
#   entrada: dados fila | saida: diagnostico.json | quem chama: workflow diagnostico
#   erro que pega: divergencia desta parte contra o esperado do TOP 22, com prova, nunca silencio
#   teste: conferir_indice_marcas.py bom passa ruim barra e rodada do Auditor do TOP
#   dependencia: arquivo pronto no GitHub | proibicao: nao chamar Cloudflare vazio teste ou codigo por codigo, cota 100 mil
#   volta atras: versao anterior no Git, sem apagar relatorio, producao sem parar
# INDICE-MARCAS-FIM
"""Diagnostico Dragonfly, programa unico que recebe, so leitura.
Rastreia pelo codigo identificador o caminho do paper em cada etapa:
chegou na fila, na fila agora, aprovado, reprovado, publicado, codigo
registrado. Gera diagnostico.json pronto para diagnostico.html.
Nao mexe no programa de publicacao nem para a producao."""
import json, os, urllib.request
from datetime import datetime, timezone
DISC=[("Mathematics","mathematics"),("Portuguese","portuguese"),("English","english"),("Chemistry","chemistry"),("Physics","physics"),("History","history"),("Geography","geography"),("Biology","biology"),("Philosophy","philosophy"),("Sociology","sociology"),("Literature","literature"),("General Knowledge","general-knowledge"),("Computer Science","computer-science"),("Game","game")]
# INDICE-MARCA fly/.github/scripts/diagnostico.py#P01-get
def get(url):
    req=urllib.request.Request(url,headers={"Accept":"application/vnd.github+json","User-Agent":"dragonfly-diagnostico"})
    t=os.environ.get("GH_TOKEN","")
    if t and "api.github.com" in url: req.add_header("Authorization","Bearer "+t)
    last=None
    for _ in range(3):
        try:
            with urllib.request.urlopen(req,timeout=15) as r: return json.load(r)
        except Exception as e: last=e
    raise last
# INDICE-MARCA fly/.github/scripts/diagnostico.py#P02-main
def main():
    try:
        # Virada 1GB (correcao 2026-12-29 andradepsageral2): ler o indice de
        # todas as pastas centrais de volumes.json e usar o maior total,
        # igual as estatisticas. Antes lia so a antiga dragonfly fixa e o
        # publicado ficava parado em 24.534.
        _vol=get("https://raw.githubusercontent.com/andradepsa/dragonfly/main/volumes.json")
        _pastas=(_vol.get("central") or {}).get("volumes") or ["dragonfly"]
        _indices=[]
        for _p in _pastas:
            try:
                _i=get(f"https://raw.githubusercontent.com/andradepsa/{_p}/main/articles-index.json")
                if isinstance(_i,dict) and _i.get("total"): _indices.append(_i)
            except Exception: pass  # pasta futura ainda sem indice, ignora
        index=max(_indices,key=lambda _i:_i.get("total",0))
    except Exception as e:
        index={"by_discipline":{},"latest":[],"index_error":str(e)[:120]}
    by=index.get("by_discipline") or {}
    rows={}; alerts=[]; totals={"chegou":0,"fila":0,"publicado":0,"aprovado_ultima":0,"reprovado_ultima":0}
    _disc_vols=(_vol.get("disciplines") or {}) if "_vol" in dir() else {}
    for name,slug in DISC:
        # Virada 1GB: fila soma inbox de TODOS os volumes da disciplina
        # (ex.: biology + biology-2), nao so o primeiro. Correcao 2026-12-30.
        _repos=(_disc_vols.get(name) or {}).get("volumes") or [f"dragonfly-{slug}"]
        fila=0; erro_fila=""
        for _repo in _repos:
            try:
                listing=get(f"https://api.github.com/repos/andradepsa/{_repo}/contents/article-inbox")
                fila+=sum(1 for f in listing if f.get("type")=="file" and f["name"].lower().endswith(".json"))
            except Exception as e:
                if "404" not in str(e): erro_fila=str(e)[:120]
        pub=int(by.get(name) or 0); apr=rej=0; erro=locals().get("erro_fila","")
        try:
            _ativo=(_disc_vols.get(name) or {}).get("active") or f"dragonfly-{slug}"
            rep=get(f"https://raw.githubusercontent.com/andradepsa/{_ativo}/main/latest-report.json")
            apr=len(rep.get("approved") or []); r=rep.get("rejected") or 0
            rej=len(r) if isinstance(r,list) else int(r or 0)
            erro=(rep.get("code_error") or "") or (rep.get("showcase_error") or "")
        except Exception as e: erro="relatorio nao lido: "+str(e)[:120]
        rows[name]={"chegou":pub+fila,"fila":fila,"publicado":pub,"aprovado_ultima":apr,"reprovado_ultima":rej,"erro":erro}
        totals["chegou"]+=pub+fila; totals["fila"]+=fila; totals["publicado"]+=pub
        totals["aprovado_ultima"]+=apr; totals["reprovado_ultima"]+=rej
        if rej: alerts.append(f"{name}: {rej} reprovado(s) na ultima rodada")
        if erro: alerts.append(f"{name}: {erro}")
        if fila>200: alerts.append(f"{name}: fila alta, {fila} esperando")
    latest=[]
    for a in (index.get("latest") or [])[:20]:
        code=a.get("code") or ""
        latest.append({"titulo":a.get("title",""),"disciplina":a.get("discipline",""),
          "codigo":"Dragonfly-"+code if code else "sem codigo",
          "etapas":["chegou na fila","aprovado","publicado","codigo registrado" if code else "codigo faltando"],
          "publicado_em":a.get("published_at",""),
          "url":"https://andradepsa.github.io/fly/articles/"+a.get("slug","")+"/"})
        if not code: alerts.append("Paper publicado sem codigo: "+a.get("slug",""))
    out={"generated_at":datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
         "totals":totals,"disciplines":rows,"alerts":alerts,"latest":latest,
         "ok":len(alerts)==0}
    open("diagnostico.json","w",encoding="utf-8").write(json.dumps(out,ensure_ascii=False,separators=(',',':'))+"\n")
    print(json.dumps({"totals":totals,"alerts":alerts},ensure_ascii=False))
# INDICE-MARCA fly/.github/scripts/diagnostico.py#P03-main
if __name__=="__main__": main()
