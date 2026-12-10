#!/usr/bin/env python3
"""Opt-in, project-scoped read-only SQLite metadata snapshot. No text payloads."""
import json
import os
from pathlib import Path
import sqlite3
import sys
import time

FIELDS = {
    'sessions': 'SELECT count(*) FROM sessions WHERE workspace_id=? AND project_id=?',
    'openSessions': 'SELECT count(*) FROM sessions WHERE workspace_id=? AND project_id=? AND ended_at IS NULL',
    'observations': 'SELECT count(*) FROM observations WHERE workspace_id=? AND project_id=?',
    'summarizedSessions': 'SELECT count(*) FROM sessions WHERE workspace_id=? AND project_id=? AND summary_page_id IS NOT NULL',
    'querySignals': 'SELECT coalesce(sum(signal_count),0) FROM query_page_signals WHERE workspace_id=? AND project_id=?',
    'learningRuns': 'SELECT count(*) FROM auto_improve_runs WHERE workspace_id=? AND project_id=?',
    'learningClaims': 'SELECT count(*) FROM auto_improve_scheduler_claims WHERE workspace_id=? AND project_id=?',
    'failedClaims': 'SELECT count(*) FROM auto_improve_scheduler_claims WHERE workspace_id=? AND project_id=? AND last_failed_at IS NOT NULL',
    'parkedClaims': "SELECT count(*) FROM auto_improve_scheduler_claims WHERE workspace_id=? AND project_id=? AND last_failed_at IS NOT NULL AND last_error='parked by the abandoned-session sweep; no scheduled review was run'",
    'schedulerInitialized': 'SELECT count(*) FROM auto_improve_scheduler_state WHERE workspace_id=? AND project_id=? AND initialized_at IS NOT NULL',
    'proposals': 'SELECT count(*) FROM auto_improve_proposals WHERE workspace_id=? AND project_id=?',
    'undecidedProposals': 'SELECT count(*) FROM auto_improve_proposals WHERE workspace_id=? AND project_id=? AND decided_at IS NULL',
    'decidedProposals': 'SELECT count(*) FROM auto_improve_proposals WHERE workspace_id=? AND project_id=? AND decided_at IS NOT NULL',
    'appliedProposals': 'SELECT count(*) FROM auto_improve_proposals WHERE workspace_id=? AND project_id=? AND applied_page_id IS NOT NULL',
    'experienceRecorded': 'SELECT count(*) FROM auto_improve_scheduler_state WHERE workspace_id=? AND project_id=? AND last_experience_run_at IS NOT NULL',
    'embeddingFailures': 'SELECT count(*) FROM page_embed_failures AS f JOIN pages AS p ON p.id=f.page_id WHERE p.workspace_id=? AND p.project_id=?',
}


def auto_project_root(launch_root):
    """Nearest Git boundary, otherwise exact launch directory; no DB-wide enumeration."""
    start = Path(launch_root)
    if not start.is_absolute() or len(launch_root) > 4096:
        raise ValueError('invalid launch root')
    start = start.resolve(strict=True)
    if not start.is_dir():
        raise ValueError('not a directory')
    for candidate in (start, *start.parents):
        marker = candidate / '.git'
        if marker.exists() or marker.is_symlink():
            return str(candidate)
    return str(start)


def snapshot(db, workspace, project_root, exact=False):
    if not Path(db).is_absolute() or not Path(project_root).is_absolute() or not workspace:
        return {'state': 'invalid_config'}
    if len(workspace) > 256 or len(project_root) > 4096 or len(db) > 4096:
        return {'state': 'invalid_config'}
    try:
        path = Path(db).resolve(strict=True)
        root = str(Path(project_root).resolve(strict=True))
        if exact and (str(path) != db or root != project_root):
            return {'state': 'invalid_config'}
        if not path.is_file() or not Path(root).is_dir():
            return {'state': 'invalid_config'}
    except OSError:
        return {'state': 'unavailable'}
    conn = None
    try:
        # Never use immutable=1: it can ignore a live WAL. No write operations.
        conn = sqlite3.connect(path.as_uri() + '?mode=ro', uri=True, timeout=0.15)
        conn.execute('PRAGMA query_only=ON')
        conn.execute('PRAGMA trusted_schema=OFF')
        deadline = time.monotonic() + 0.8
        conn.set_progress_handler(lambda: int(time.monotonic() > deadline), 1000)
        conn.execute('BEGIN')
        scopes = conn.execute('''SELECT p.workspace_id,p.id FROM projects p
            JOIN workspaces w ON w.id=p.workspace_id
            WHERE w.name=? AND p.repo_path=? LIMIT 2''', (workspace, root)).fetchall()
        if len(scopes) != 1:
            return {'state': 'scope_missing' if not scopes else 'scope_ambiguous'}
        result = {'state': 'ok'}
        for name, sql in FIELDS.items():
            value = conn.execute(sql, scopes[0]).fetchone()[0]
            if type(value) is not int or not 0 <= value <= 9007199254740991:
                return {'state': 'incompatible'}
            result[name] = value
        if result['parkedClaims'] > result['failedClaims'] or result['failedClaims'] > result['learningClaims']:
            return {'state': 'incompatible'}
        return result
    except sqlite3.Error as error:
        # Never expose SQLite exception details, SQL parameters or paths.
        code = getattr(error, 'sqlite_errorcode', 0) or 0
        return {'state': 'busy' if code & 255 in (5, 6, 9) else 'incompatible'}
    except (OSError, ValueError, OverflowError):
        return {'state': 'unavailable'}
    finally:
        if conn is not None:
            conn.close()


if __name__ == '__main__':
    try:
        project = os.environ.get('LOT_MAP_MEMORY_PROJECT', '')
        if not project and os.environ.get('LOT_MAP_MEMORY_AUTO') == '1':
            project = auto_project_root(os.environ.get('LOT_MAP_MEMORY_AUTO_ROOT') or os.getcwd())
        result = snapshot(os.environ.get('LOT_MAP_MEMORY_DB', ''), os.environ.get('LOT_MAP_MEMORY_WORKSPACE', ''), project, exact=os.environ.get('LOT_MAP_MEMORY_EXACT') == '1')
    except Exception:
        result = {'state': 'unavailable'}
    print(json.dumps(result, separators=(',', ':')))
