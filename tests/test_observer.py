import hashlib
import importlib.util
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
HELPER=ROOT/'src/observer/ai_memory_snapshot.py'
spec=importlib.util.spec_from_file_location('observer',HELPER)
observer=importlib.util.module_from_spec(spec)
spec.loader.exec_module(observer)
SCHEMA=json.loads((ROOT/'development-metadata/ai-memory-schema.json').read_text())['tables']
TABLES=('projects','workspaces','sessions','observations','query_page_signals','auto_improve_runs','auto_improve_scheduler_claims','auto_improve_proposals','auto_improve_scheduler_state','page_embed_failures','pages')

class ObserverTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name);self.project=self.root/'project';self.project.mkdir()
        self.other=self.root/'other';self.other.mkdir();self.db=self.root/'memory.sqlite'
        self.c=sqlite3.connect(self.db);self.addCleanup(self.c.close)
        for name in TABLES:
            cols=SCHEMA[name]['columns']
            self.c.execute('CREATE TABLE '+name+' ('+', '.join('"'+col['name']+'" '+col['type'] for col in cols)+')')
        self.add('workspaces',id=b'w',name='default');self.add('workspaces',id=b'x',name='other')
        self.add('projects',id=b'p',workspace_id=b'w',repo_path=str(self.project));self.add('projects',id=b'q',workspace_id=b'w',repo_path=str(self.other));self.add('projects',id=b'p',workspace_id=b'x',repo_path=str(self.project))
        for w,p in [(b'w',b'p'),(b'w',b'q'),(b'x',b'p')]:
            scope=dict(workspace_id=w,project_id=p)
            self.add('sessions',**scope,id=b's',ended_at=None);self.add('sessions',**scope,id=b't',ended_at=10,summary_page_id=b'page')
            self.add('observations',**scope,body='SECRET_PRIVATE');self.add('query_page_signals',**scope,query_text='SECRET_QUERY',signal_count=4)
            self.add('auto_improve_runs',**scope,summary='SECRET_SUMMARY');self.add('auto_improve_scheduler_claims',**scope,last_failed_at=10,last_error='SECRET_ERROR')
            self.add('auto_improve_scheduler_state',**scope,initialized_at=15,last_experience_run_at=20)
            self.add('auto_improve_proposals',**scope,body_markdown='SECRET_BODY',decided_at=None);self.add('auto_improve_proposals',**scope,decided_at=20,applied_page_id=b'page')
            self.add('pages',**scope,id=w+p,body='SECRET_PAGE');self.add('page_embed_failures',page_id=w+p,detail='SECRET_DETAIL')
        self.c.commit()
    def add(self,table,**cols):
        self.c.execute(f'INSERT INTO {table} ({",".join(cols)}) VALUES ({",".join("?" for _ in cols)})',tuple(cols.values()))
    def snap(self,workspace='default',project=None):
        return observer.snapshot(str(self.db),workspace,str(project or self.project))
    def test_scoped_aggregates(self):
        self.assertEqual(self.snap(),dict(state='ok',sessions=2,openSessions=1,observations=1,summarizedSessions=1,querySignals=4,learningRuns=1,learningClaims=1,failedClaims=1,parkedClaims=0,schedulerInitialized=1,proposals=2,undecidedProposals=1,decidedProposals=1,appliedProposals=1,experienceRecorded=1,embeddingFailures=1))
    def test_no_content_or_mutation(self):
        before=hashlib.sha256(self.db.read_bytes()).hexdigest();result=self.snap();self.assertNotIn('SECRET',json.dumps(result));self.assertEqual(before,hashlib.sha256(self.db.read_bytes()).hexdigest())
    def test_scope_missing(self): self.assertEqual(self.snap('missing'),{'state':'scope_missing'})
    def test_scope_ambiguous(self):
        self.add('projects',id=b'z',workspace_id=b'w',repo_path=str(self.project));self.c.commit();self.assertEqual(self.snap(),{'state':'scope_ambiguous'})
    def test_missing_database_no_creation(self):
        missing=self.root/'missing.sqlite';self.assertEqual(observer.snapshot(str(missing),'default',str(self.project)),{'state':'unavailable'});self.assertFalse(missing.exists())
    def test_missing_schema(self):
        self.c.execute('DROP TABLE observations');self.c.commit();self.assertEqual(self.snap(),{'state':'incompatible'})
    def test_wal_committed_changes_visible(self):
        self.c.execute('PRAGMA journal_mode=WAL');self.add('observations',workspace_id=b'w',project_id=b'p');self.c.commit();self.assertEqual(self.snap()['observations'],2)
        self.add('observations',workspace_id=b'w',project_id=b'p');self.assertEqual(self.snap()['observations'],2);self.c.rollback()
    def test_cli_subprocess(self):
        env={'LOT_MAP_MEMORY_DB':str(self.db),'LOT_MAP_MEMORY_WORKSPACE':'default','LOT_MAP_MEMORY_PROJECT':str(self.project)}
        p=subprocess.run([sys.executable,'-I','-B',str(HELPER)],env=env,capture_output=True,text=True,timeout=3,check=True);self.assertEqual(json.loads(p.stdout),self.snap());self.assertEqual(p.stderr,'')
    def test_invalid_configuration(self): self.assertEqual(observer.snapshot('relative','default',str(self.project)),{'state':'invalid_config'})
    def test_query_lock(self):
        self.c.execute('BEGIN EXCLUSIVE');self.assertEqual(self.snap(),{'state':'busy'});self.c.rollback()
    def test_parked_claim_exact_match(self):
        parked='parked by the abandoned-session sweep; no scheduled review was run'
        self.add('auto_improve_scheduler_claims',workspace_id=b'w',project_id=b'p',last_failed_at=11,last_error=parked)
        self.add('auto_improve_scheduler_claims',workspace_id=b'w',project_id=b'p',last_error=parked)
        self.add('auto_improve_scheduler_claims',workspace_id=b'w',project_id=b'q',last_failed_at=11,last_error=parked)
        self.c.commit();r=self.snap();self.assertEqual((r['learningClaims'],r['failedClaims'],r['parkedClaims']),(3,2,1))
        self.assertNotIn(parked,json.dumps(r))
    def test_scheduler_initialized_without_experience(self):
        self.c.execute('UPDATE auto_improve_scheduler_state SET last_experience_run_at=NULL');self.c.commit()
        r=self.snap();self.assertEqual((r['schedulerInitialized'],r['experienceRecorded']),(1,0))
    def test_auto_root_nested_git(self):
        (self.project/'.git').mkdir();sub=self.project/'src';sub.mkdir()
        self.assertEqual(observer.auto_project_root(str(sub)),str(self.project))
        (sub/'.git').write_text('gitdir: elsewhere')
        self.assertEqual(observer.auto_project_root(str(sub)),str(sub))
        self.assertEqual(self.snap(project=observer.auto_project_root(str(sub))),{'state':'scope_missing'})
    def test_auto_root_non_git(self):
        self.assertEqual(observer.auto_project_root(str(self.project)),str(self.project))
        with self.assertRaises(ValueError): observer.auto_project_root('relative')
    def test_cli_auto_opt_in_and_explicit_priority(self):
        env={'LOT_MAP_MEMORY_DB':str(self.db),'LOT_MAP_MEMORY_WORKSPACE':'default','LOT_MAP_MEMORY_AUTO_ROOT':str(self.project)}
        def run():
            p=subprocess.run([sys.executable,'-I','-B',str(HELPER)],env=env,capture_output=True,text=True,timeout=3,check=True)
            return json.loads(p.stdout)
        self.assertEqual(run(),{'state':'invalid_config'})
        env['LOT_MAP_MEMORY_AUTO']='1';self.assertEqual(run(),self.snap())
        env['LOT_MAP_MEMORY_PROJECT']=str(self.root);self.assertEqual(run(),{'state':'scope_missing'})
    def test_repeated_snapshots_no_accumulation(self): self.assertEqual(self.snap(),self.snap())
    def test_exact_scope_rejects_symlink_replacement(self):
        alias=self.root/'alias';alias.symlink_to(self.project,target_is_directory=True)
        self.assertEqual(observer.snapshot(str(self.db),'default',str(alias),exact=True),{'state':'invalid_config'})
        db_alias=self.root/'alias.sqlite';db_alias.symlink_to(self.db)
        self.assertEqual(observer.snapshot(str(db_alias),'default',str(self.project),exact=True),{'state':'invalid_config'})
        self.assertEqual(observer.snapshot(str(self.db),'default',str(self.project),exact=True),self.snap())
    def config(self,*args):
        env=dict(os.environ,XDG_CONFIG_HOME=str(self.root/'config'))
        return subprocess.run([sys.executable,'-I','-B',str(ROOT/'scripts/configure-observer.py'),'--db',str(self.db),*args],env=env,capture_output=True,text=True,timeout=5)
    def test_policy_dry_run_apply_permissions_and_disable(self):
        path=self.root/'config/opencode/lot-map-memory.json'
        r=self.config('--project',str(self.project),'--project',str(self.other));self.assertEqual(r.returncode,0,r.stderr);self.assertFalse(path.exists())
        r=self.config('--project',str(self.project),'--project',str(self.other),'--apply');self.assertEqual(r.returncode,0,r.stderr)
        self.assertEqual(path.stat().st_mode&0o777,0o600);self.assertEqual(json.loads(path.read_text())['projects'],[str(self.project),str(self.other)])
        before=path.read_bytes();r=self.config('--project',str(self.other),'--apply');self.assertNotEqual(r.returncode,0);self.assertEqual(path.read_bytes(),before)
        r=self.config('--project',str(self.other),'--apply','--replace');self.assertEqual(r.returncode,0,r.stderr);self.assertEqual(json.loads(path.read_text())['projects'],[str(self.other)])
        r=self.config('--disable');self.assertEqual(r.returncode,0);self.assertTrue(path.exists())
        r=self.config('--disable','--apply');self.assertEqual(r.returncode,0);self.assertFalse(path.exists())
    def test_policy_rejects_unregistered_project_and_symlink(self):
        path=self.root/'config/opencode/lot-map-memory.json'
        r=self.config('--project',str(self.root),'--apply');self.assertNotEqual(r.returncode,0);self.assertFalse(path.exists())
        path.parent.mkdir(parents=True);victim=self.root/'victim';victim.write_text('preserve');path.symlink_to(victim)
        r=self.config('--project',str(self.project),'--apply','--replace');self.assertNotEqual(r.returncode,0);self.assertEqual(victim.read_text(),'preserve')
        r=self.config('--disable','--apply');self.assertNotEqual(r.returncode,0);self.assertTrue(path.is_symlink())


if __name__=='__main__':unittest.main()
