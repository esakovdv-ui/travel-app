#!/usr/bin/env python3
"""Redirect www to the canonical host; run as root on the production VPS."""
from datetime import datetime, timezone
from pathlib import Path
import shutil
import subprocess

config = Path('/etc/nginx/sites-enabled/travel-app').resolve()
original = config.read_text()
anchor = '    server_name motrip.ru www.motrip.ru;'
rule = '    if ($host = www.motrip.ru) { return 301 https://motrip.ru$request_uri; }'
if original.count(anchor) != 2:
    raise SystemExit('Unexpected nginx configuration; no changes made')

updated = original.replace(anchor, anchor + '\n' + rule, 1)
updated = updated.replace(
    'if ($host = www.motrip.ru) { return 301 https://$host$request_uri; }',
    'if ($host = www.motrip.ru) { return 301 https://motrip.ru$request_uri; }',
)
if rule in original.split('server {', 2)[1]:
    raise SystemExit('Canonical redirect already configured')

backup_dir = Path('/var/backups/nginx')
backup_dir.mkdir(parents=True, exist_ok=True)
backup = backup_dir / ('travel-app.before-www-' + datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ'))
shutil.copy2(config, backup)
try:
    config.write_text(updated)
    subprocess.run(['nginx', '-t'], check=True)
    subprocess.run(['systemctl', 'reload', 'nginx'], check=True)
except BaseException:
    shutil.copy2(backup, config)
    subprocess.run(['nginx', '-t'], check=True)
    subprocess.run(['systemctl', 'reload', 'nginx'], check=True)
    raise
print('Configured www → motrip.ru (301); backup:', backup)
