#!/usr/bin/env python3
"""Turn game/index.html into an Artifact page body (the host adds doctype/head/body)
and print the list of supporting files to publish (paths relative to game/)."""
import os, re, sys, json
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1]
html = open(os.path.join(root, 'index.html'), encoding='utf-8').read()
html = re.sub(r'<!doctype html>\s*', '', html, flags=re.I)
html = re.sub(r'</?(html|head|body)[^>]*>\s*', '', html, flags=re.I)
html = re.sub(r'\s*<meta (charset|name="viewport")[^>]*>', '', html, flags=re.I)
open(out, 'w', encoding='utf-8').write(html.strip() + '\n')
files = []
for d, _, fs in os.walk(root):
    rel = os.path.relpath(d, root)
    if rel.startswith('tools') or rel.startswith('relay-server'):
        continue
    for f in fs:
        if f.endswith(('.js', '.css')) or f == 'LICENSE':
            files.append(os.path.normpath(os.path.join(rel, f)))
print(json.dumps(sorted(files)))
