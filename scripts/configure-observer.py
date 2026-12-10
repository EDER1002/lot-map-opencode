#!/usr/bin/env python3
"""Create or replace only the private Lot Map observer policy; no host settings."""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import sys
import tempfile


def main():
    p = argparse.ArgumentParser(description='Local personal SQLite only. Each listed project is explicitly authorized.')
    p.add_argument('--db', default=str(Path.home()/'.local/share/ai-memory/db/memory.sqlite'))
    p.add_argument('--workspace', default='default')
    p.add_argument('--project', action='append', default=[])
    p.add_argument('--apply', action='store_true', help='Write the private policy; default is dry run')
    p.add_argument('--replace', action='store_true', help='Explicitly replace an existing policy')
    p.add_argument('--disable', action='store_true', help='Disable observer by removing its own policy (requires --apply)')
    args=p.parse_args()
    dest=Path(os.environ.get('XDG_CONFIG_HOME') or Path.home()/'.config')/'opencode'/'lot-map-memory.json'
    if args.disable:
        if args.project or args.replace: p.error('--disable cannot be combined with project or replace')
        if dest.is_symlink() or (dest.exists() and not dest.is_file()): p.error('Policy is not a regular file')
        if args.apply: dest.unlink(missing_ok=True)
        print('Observer disabled on next OpenCode launch.' if args.apply else 'Dry run: observer policy would be removed.')
        return
    if not 1<=len(args.project)<=32 or not args.workspace.strip() or len(args.workspace)>256: p.error('Specify 1–32 explicit projects and a workspace')
    db=Path(args.db).resolve(strict=True)
    if not db.is_file(): p.error('Database is not a file')
    spec=importlib.util.spec_from_file_location('snapshot',Path(__file__).resolve().parents[1]/'src/observer/ai_memory_snapshot.py')
    helper=importlib.util.module_from_spec(spec);spec.loader.exec_module(helper)
    projects=[]
    for i,project in enumerate(args.project,1):
        path=Path(project).resolve(strict=True)
        if not path.is_dir() or path==Path('/') or str(path) in projects: p.error('Invalid or duplicate project')
        result=helper.snapshot(str(db),args.workspace,str(path),exact=True)
        if result['state']!='ok': p.error(f'Project {i}: {result["state"]}; no policy written')
        projects.append(str(path))
    if dest.is_symlink() or (dest.exists() and not dest.is_file()): p.error('Policy is not a regular file')
    if dest.exists() and not args.replace: p.error('Policy already exists; use --replace only after reviewing the project list')
    if not args.apply:
        print(f'Dry run: {len(projects)} project(s) verified. No files changed.');return
    dest.parent.mkdir(parents=True,exist_ok=True)
    fd,temp=tempfile.mkstemp(prefix='.lot-map-memory.',dir=dest.parent)
    try:
        with os.fdopen(fd,'w') as f:
            json.dump(dict(version=1,enabled=True,database=str(db),workspace=args.workspace,projects=projects),f);f.write('\n')
        if args.replace: os.replace(temp,dest)
        else: os.link(temp,dest)  # no-clobber, even if a policy appeared after validation
    finally:
        Path(temp).unlink(missing_ok=True)
    print(f'Private policy configured: {len(projects)} project(s). Restart idle OpenCode instances; launch normally.')

if __name__=='__main__':
    try: main()
    except (OSError,ValueError):
        print('Policy operation failed; inspect local paths/permissions.',file=sys.stderr);sys.exit(1)
