"""Create and stop a fresh local PostgreSQL cluster; never reads connection settings."""
import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
tools = {name: shutil.which(name) for name in ('initdb', 'pg_ctl', 'node')}
if not all(tools.values()):
    raise SystemExit('PostgreSQL initdb/pg_ctl and Node must already be installed and on PATH; no existing database is used.')
base = ROOT / '.alio-pg-fixtures'
base.mkdir(exist_ok=True)
data = Path(tempfile.mkdtemp(prefix='cluster-', dir=base)).resolve()
with socket.socket() as probe:
    probe.bind(('127.0.0.1', 0))
    port = probe.getsockname()[1]
env = {'PATH': os.environ.get('PATH', ''), 'SystemRoot': os.environ.get('SystemRoot', ''), 'TEMP': str(data), 'TMP': str(data)}
def run(args):
    subprocess.run(args, cwd=ROOT, env=env, check=True, timeout=90)
run([tools['initdb'], '-D', str(data), '--auth=trust', '--username=alio_test', '--no-locale', '--encoding=UTF8'])
started = False
try:
    run([tools['pg_ctl'], '-D', str(data), '-l', str(data / 'server.log'), '-o', f'-h 127.0.0.1 -p {port}', '-w', 'start'])
    started = True
    env['ALIO_TEST_POSTGRES_URL'] = f'postgresql://alio_test@127.0.0.1:{port}/postgres'
    env['ALIO_TEST_CLUSTER'] = str(data)
    run([tools['node'], str(ROOT / 'tests' / 'postgres-isolated.mjs')])
finally:
    if started:
        run([tools['pg_ctl'], '-D', str(data), '-m', 'immediate', '-w', 'stop'])
