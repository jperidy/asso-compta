import json, re, subprocess, sys, tempfile, urllib.request
from pathlib import Path

BASE = 'https://www.anc.gouv.fr/files/anc/files/1_Normes_fran%C3%A7aises/'
PCG = BASE + 'recueil/2026/PCG--1er-janvier-2026.pdf'
NON_PROFIT = BASE + 'Plans%20comptables/2026/Recueil-non-lucratif-2026.pdf'


def text_of(url):
    with tempfile.TemporaryDirectory() as folder:
        pdf = Path(folder) / 'source.pdf'
        urllib.request.urlretrieve(url, pdf)
        return subprocess.run(['pdftotext', '-layout', str(pdf), '-'], check=True, capture_output=True, text=True).stdout


def section(text, start, end):
    lines = text.splitlines()
    first = next(i for i, line in enumerate(lines) if re.match(start, line))
    last = next(i for i, line in enumerate(lines) if i > first and re.match(end, line))
    return lines[first:last]


def parse(lines, pattern):
    accounts, previous = {}, None
    for line in lines:
        match = re.match(pattern, line)
        if match:
            previous = match[1]
            accounts[previous] = match[2].strip()
        elif previous and re.match(r'^\s+[a-zàéèêçœ(]', line):
            accounts[previous] += ' ' + line.strip()
        elif line.strip():
            previous = None
    return accounts


general = parse(section(text_of(PCG), r'^CLASSE 1 : COMPTES DE CAPITAUX', r'^a\. Classe 1'), r'^\s*(\d{2,6})\s+(\D.*)$')
specific = parse(section(text_of(NON_PROFIT), r'^Art\. 320-2', r'^(TITRE|Titre) III'), r'^\s*(\d{2,6})\s*[-–]\s*(.+)$')
merged = {**general, **specific}
target = Path(__file__).resolve().parent.parent / 'src/lib/server/chart/accounts.json'
target.write_text(json.dumps([[code, ' '.join(merged[code].split())] for code in sorted(merged)], ensure_ascii=False, indent=0) + '\n')
print(len(general), len(specific), len(merged), file=sys.stderr)
