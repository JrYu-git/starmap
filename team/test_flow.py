"""Exercise queue safety and conflicting merges in a throwaway repository."""
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import flow

class QueueTest(unittest.TestCase):
    def test_refuse_duplicates(self):
        with self.assertRaises(ValueError):
            flow.number('2/other')
        self.assertEqual(flow.number('005'),'5')
        self.assertIsNotNone(flow.current({'tasks':{'5':{'lane':'ds','status':'ready'}}},'ds'))
        self.assertIsNone(flow.current({'tasks':{'5':{'lane':'ds','status':'integrated'}}},'ds'))

    def test_changed_tip_is_not_accepted(self):
        with patch.object(flow,'branch',return_value='task/ds-5'),patch.object(flow,'clean'),patch.object(flow,'head',return_value='b'*40):
            with self.assertRaisesRegex(ValueError,'送验后'):
                flow.verify_tip({'paths':{'ds':'unused'}},{'lane':'ds','head':'a'*40,'branch':'task/ds-5'})

    def test_queue_snapshot(self):
        data={'tasks':{},'candidate':None,'events':[],'base':'a'*40,'paths':{}}
        self.assertIsNone(flow.snapshot(data)['last'])
        data['accepted']=[{'ids':['5','6']}]
        self.assertEqual(flow.snapshot(data)['last']['ids'],['5','6'])

    def test_stale_candidate(self):
        with self.assertRaisesRegex(ValueError,'候选'):
            flow.accept({'candidate':dict(sha='a'*40)},type('A',(),{'sha':'b'*12})())

    def test_collision_does_not_change_integration(self):
        with tempfile.TemporaryDirectory() as d, patch.dict(os.environ, {
                'GIT_CONFIG_NOSYSTEM':'1','GIT_CONFIG_GLOBAL':os.devnull,
                'GIT_AUTHOR_NAME':'Fixture','GIT_AUTHOR_EMAIL':'fixture@localhost',
                'GIT_COMMITTER_NAME':'Fixture','GIT_COMMITTER_EMAIL':'fixture@localhost'}):
            root=Path(d)
            def git(*args):
                return flow.git(root,*args)
            git('init','-b','team/integration')
            f=root/'network.html'
            f.write_text('original\n')
            git('add','network.html')
            git('commit','-m','base')
            base=flow.head(root)
            db={'paths':{'integration':d},'tasks':{}}
            for n in ('1','2'):
                git('switch','-c','task/test-'+n,base)
                f.write_text('change '+n+'\n')
                git('commit','-am',n)
                db['tasks'][n]=dict(title='test',head=flow.head(root),status='ready')
            git('switch','team/integration')
            with patch.object(flow,'verify_tip'),self.assertRaisesRegex(RuntimeError,'CONFLICT|conflict'):
                flow.candidate(db,type('Args',(),{'ids':['1','2']})())
            self.assertEqual(base,flow.head(root))
            self.assertEqual(f.read_text(),'original\n')
            self.assertEqual(git('status','--porcelain'),'')
            self.assertEqual(git('branch','--list','candidate/*'),'')

if __name__=='__main__':
    unittest.main()
