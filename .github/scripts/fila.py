#!/usr/bin/env python3
# INDICE-MARCAS-INICIO (Paulo, 2026-12-27 09:53 America/Sao_Paulo)
# AUX 100 | fly/.github/scripts/fila.py | TOP 24 | estado: usado
# Resumo: fila papers
# Buscar a marca leva do indice direto a parte e da parte ao indice. Parte nova numero novo no fim, nunca trocar.
# INDICE-MARCA fly/.github/scripts/fila.py#P01-get | parte get | linha 0049
#   entrada: inbox disciplinas | saida: fila.json | quem chama: workflow fila
#   erro que pega: divergencia desta parte contra o esperado do TOP 24, com prova, nunca silencio
#   teste: conferir_indice_marcas.py bom passa ruim barra e rodada do Auditor do TOP
#   dependencia: arquivo pronto no GitHub | proibicao: nao chamar Cloudflare vazio teste ou codigo por codigo, cota 100 mil
#   volta atras: versao anterior no Git, sem apagar relatorio, producao sem parar
# INDICE-MARCA fly/.github/scripts/fila.py#P02-main | parte main | linha 0066
#   entrada: inbox disciplinas | saida: fila.json | quem chama: workflow fila
#   erro que pega: divergencia desta parte contra o esperado do TOP 24, com prova, nunca silencio
#   teste: conferir_indice_marcas.py bom passa ruim barra e rodada do Auditor do TOP
#   dependencia: arquivo pronto no GitHub | proibicao: nao chamar Cloudflare vazio teste ou codigo por codigo, cota 100 mil
#   volta atras: versao anterior no Git, sem apagar relatorio, producao sem parar
# INDICE-MARCA fly/.github/scripts/fila.py#P03-main | parte main | linha 0097
#   entrada: inbox disciplinas | saida: fila.json | quem chama: workflow fila
#   erro que pega: divergencia desta parte contra o esperado do TOP 24, com prova, nunca silencio
#   teste: conferir_indice_marcas.py bom passa ruim barra e rodada do Auditor do TOP
#   dependencia: arquivo pronto no GitHub | proibicao: nao chamar Cloudflare vazio teste ou codigo por codigo, cota 100 mil
#   volta atras: versao anterior no Git, sem apagar relatorio, producao sem parar
# INDICE-MARCAS-FIM
"""Conta a fila Dragonfly e grava fila.json pronto para a pagina fila.html.

So leitura: conta JSON em article-inbox de cada disciplina e le o indice
central de publicados. Nao mexe no programa de publicacao.
Roda no GitHub Actions com token, para a pagina nao depender da API
publica no navegador (limite por hora mostrava ? para o Paulo).
"""
import json
import os
import urllib.request
from datetime import datetime, timezone

DISC = [
    ("Mathematics", "mathematics"), ("Portuguese", "portuguese"),
    ("English", "english"), ("Chemistry", "chemistry"),
    ("Physics", "physics"), ("History", "history"),
    ("Geography", "geography"), ("Biology", "biology"),
    ("Philosophy", "philosophy"), ("Sociology", "sociology"),
    ("Literature", "literature"), ("General Knowledge", "general-knowledge"),
    ("Computer Science", "computer-science"), ("Game", "game"),
]


# INDICE-MARCA fly/.github/scripts/fila.py#P01-get
def get(url):
    req = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json",
                                                "User-Agent": "dragonfly-fila"})
    token = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if token and "api.github.com" in url:
        req.add_header("Authorization", "Bearer " + token)
    last=None
    for _ in range(3):
        try:
            with urllib.request.urlopen(req, timeout=15) as r:
                return json.load(r)
        except Exception as e:
            last=e
    raise last


# INDICE-MARCA fly/.github/scripts/fila.py#P02-main
def main():
    try:
        # Virada 1GB (correcao 2026-12-29 andradepsageral2): maior total
        # entre as pastas centrais de volumes.json, nao so a antiga fixa.
        _vol = get("https://raw.githubusercontent.com/andradepsa/dragonfly/main/volumes.json")
        _indices = []
        for _p in (_vol.get("central") or {}).get("volumes") or ["dragonfly"]:
            try:
                _i = get(f"https://raw.githubusercontent.com/andradepsa/{_p}/main/articles-index.json")
                if isinstance(_i, dict) and _i.get("total"): _indices.append(_i)
            except Exception: pass
        index = max(_indices, key=lambda _i: _i.get("total", 0))
    except Exception as e:
        index = {"by_discipline": {}, "index_error": str(e)[:120]}
    by = index.get("by_discipline") or {}
    rows, totals = {}, {"chegou": 0, "fila": 0, "publicado": 0}
    _disc_vols = (_vol.get("disciplines") or {}) if "_vol" in dir() else {}
    for name, slug in DISC:
        # Virada 1GB: fila soma inbox de TODOS os volumes da disciplina
        # (ex.: biology + biology-2). Correcao 2026-12-30 andradepsageral2.
        _repos = (_disc_vols.get(name) or {}).get("volumes") or [f"dragonfly-{slug}"]
        fila = 0; erro_fila = ""
        for _repo in _repos:
            try:
                listing = get(f"https://api.github.com/repos/andradepsa/{_repo}/contents/article-inbox")
                fila += sum(1 for f in listing if f.get("type") == "file" and f["name"].lower().endswith(".json"))
            except Exception as e:  # pasta vazia/ausente conta 0
                if "404" not in str(e): erro_fila = str(e)[:120]
        pub = int(by.get(name) or 0)
        rows[name] = {"chegou": pub + fila, "fila": fila, "publicado": pub, "erro": locals().get("erro_fila","")}
        totals["chegou"] += pub + fila
        totals["fila"] += fila
        totals["publicado"] += pub
    out = {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "disciplines": rows,
        "totals": totals,
    }
    with open("fila.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(',',':'))
        f.write("\n")
    print(json.dumps(totals))


# INDICE-MARCA fly/.github/scripts/fila.py#P03-main
if __name__ == "__main__":
    main()
