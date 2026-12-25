#!/usr/bin/env python3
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


def main():
    try:
        index = get("https://raw.githubusercontent.com/andradepsa/dragonfly/main/articles-index.json")
    except Exception as e:
        index = {"by_discipline": {}, "index_error": str(e)[:120]}
    by = index.get("by_discipline") or {}
    rows, totals = {}, {"chegou": 0, "fila": 0, "publicado": 0}
    for name, slug in DISC:
        try:
            listing = get(f"https://api.github.com/repos/andradepsa/dragonfly-{slug}/contents/article-inbox")
            fila = sum(1 for f in listing if f.get("type") == "file" and f["name"].lower().endswith(".json"))
        except Exception as e:  # pasta vazia/ausente conta 0; erro real nao inventa numero
            fila = 0  # erro numa disciplina nao congela o todo (TOP7)
            erro_fila = "" if "404" in str(e) else str(e)[:120]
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
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(json.dumps(totals))


if __name__ == "__main__":
    main()
