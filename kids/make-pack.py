#!/usr/bin/env python3
"""Photos, names and recordings in one private file for the computer version. usage: make-pack.py <private/www> <out.json>"""
import base64,json,pathlib,sys
d=pathlib.Path(sys.argv[1]);fs={str(p.relative_to(d)):base64.b64encode(p.read_bytes()).decode() for p in sorted(d.rglob('*')) if p.is_file()}
pathlib.Path(sys.argv[2]).write_text(json.dumps({'kind':'kids-family-pack','files':fs}));print(len(fs),'files')
