# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
"""Offline policy controls; no cryptographic or publication success is simulated."""
import copy
import hashlib
import io
import importlib.util
import json
import os
from pathlib import Path
import stat
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import yaml

SPEC = importlib.util.spec_from_file_location('binding', Path(__file__).with_name('release-binding.py'))
B = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(B)


class BindingTests(unittest.TestCase):
    def setUp(self):
        self.index = {'schemaVersion': 2, 'mediaType': B.INDEX_TYPE, 'manifests': [
            {'mediaType': B.MANIFEST_TYPE, 'digest': 'sha256:'+letter*64, 'size': 32306,
             'platform': {'architecture': arch, 'os': 'multi'}}
            for arch, letter in [('amd64', 'a'), ('arm64', 'b')]]}
        self.metadata = {'repository': B.REPO,
            'release': {'tag': 'v0.14.0', 'id': '123', 'applicationCommit': '1'*40},
            'workflow': {'commit': '2'*40, 'runID': '456', 'runAttempt': '1', 'ref': 'refs/heads/main'},
            'indexDigest': ''}
        self.bind()

    def bind(self):
        self.raw = json.dumps(self.index).encode()
        self.metadata['indexDigest'] = 'sha256:'+hashlib.sha256(self.raw).hexdigest()

    def output(self):
        w = self.metadata['workflow'];identity = B.WORKFLOW+'@'+w['ref']
        # Field names match the actual verified 0.13 recovery specimen.
        cert = {'issuer': 'https://token.actions.githubusercontent.com',
            'subjectAlternativeName': identity, 'buildSignerURI': identity,
            'buildSignerDigest': w['commit'], 'sourceRepositoryURI': B.REPOSITORY,
            'sourceRepositoryDigest': w['commit'], 'sourceRepositoryIdentifier': '1427088300',
            'sourceRepositoryOwnerIdentifier': '5193877',
            'runInvocationURI': B.REPOSITORY+'/actions/runs/'+w['runID']+'/attempts/'+w['runAttempt']}
        return [{'verificationResult': {'signature': {'certificate': cert},
            'verifiedTimestamps': [{'type': 'transparency-log'}], 'statement': {
                '_type': 'https://in-toto.io/Statement/v1', 'predicateType': B.PREDICATE,
                'subject': [{'name': B.SUBJECT, 'digest': {'sha256': self.metadata['indexDigest'][7:]}}],
                'predicate': B.predicate(self.metadata, self.raw)}}}]

    def test_recovery_distinguishes_application_from_certified_workflow(self):
        B.verify_verified_output(self.output(), self.metadata, self.raw)
        self.assertNotEqual(self.metadata['release']['applicationCommit'], self.metadata['workflow']['commit'])

    def test_ordinary_tag_caller_and_public_backfill_are_read_only(self):
        self.metadata['workflow']['commit'] = self.metadata['release']['applicationCommit']
        self.metadata['workflow']['ref'] = 'refs/tags/v0.14.0'
        B.verify_verified_output(self.output(), self.metadata, self.raw)
        # Draft/public state is checked upstream; neither policy path mutates it.
        self.assertNotIn('draft', B.predicate(self.metadata, self.raw)['release'])

    def test_partial_invalid_or_unknown_identity_rejected(self):
        for section, key, bad in [('release','id',''), ('release','tag','v1.2'),
                ('release','applicationCommit','x'*40), ('workflow','runAttempt','0'),
                ('workflow','ref','refs/heads/untrusted')]:
            changed = copy.deepcopy(self.metadata);changed[section][key] = bad
            with self.subTest(key=key), self.assertRaises(ValueError):B.predicate(changed,self.raw)
        changed = copy.deepcopy(self.metadata);changed['unchecked'] = True
        with self.assertRaises(ValueError):B.predicate(changed,self.raw)

    def test_changed_tag_source_release_id_and_arch_binding_rejected(self):
        output = self.output()
        for section,key,value in [('release','id','124'),('release','tag','v0.15.0'),
                ('release','applicationCommit','3'*40),('workflow','commit','4'*40),
                ('workflow','runAttempt','2')]:
            changed = copy.deepcopy(self.metadata);changed[section][key]=value
            with self.subTest(key=key),self.assertRaises(ValueError):B.verify_verified_output(output,changed,self.raw)
        self.index['manifests'][0]['digest']='sha256:'+'c'*64;self.bind()
        with self.assertRaises(ValueError):B.verify_verified_output(output,self.metadata,self.raw)

    def test_missing_duplicate_unknown_architecture_and_unknown_fields_rejected(self):
        original=copy.deepcopy(self.index)
        for manifests in [original['manifests'][:1], original['manifests']*2,
                original['manifests']+[{'unexpected':True}]]:
            self.index['manifests']=manifests;self.bind()
            with self.assertRaises(ValueError):B.predicate(self.metadata,self.raw)
        self.index=original;self.index['manifests'][1]['platform']['architecture']='riscv64';self.bind()
        with self.assertRaises(ValueError):B.predicate(self.metadata,self.raw)

    def test_only_explicit_typed_attestation_for_known_architecture_allowed(self):
        extra={'mediaType':B.MANIFEST_TYPE,'digest':'sha256:'+'c'*64,'size':123,
            'platform':{'architecture':'unknown','os':'unknown'},
            'annotations':{'vnd.docker.reference.type':'attestation-manifest',
                           'vnd.docker.reference.digest':'sha256:'+'a'*64}}
        self.index['manifests'].append(extra);self.bind()
        self.assertEqual(len(B.predicate(self.metadata,self.raw)['architectures']),2)
        for key,bad in [('vnd.docker.reference.type','other'),('vnd.docker.reference.digest','sha256:'+'d'*64)]:
            old=extra['annotations'][key];extra['annotations'][key]=bad;self.bind()
            with self.assertRaises(ValueError):B.predicate(self.metadata,self.raw)
            extra['annotations'][key]=old

    def test_exact_raw_index_digest_and_duplicate_json_keys(self):
        with self.assertRaises(ValueError):B.predicate(self.metadata,self.raw+b'\n')
        with self.assertRaises(ValueError):B.decode(b'{"id":1,"id":2}')
        with self.assertRaises(ValueError):B.decode(b' '* (B.LIMIT+1))

    def test_certificate_subject_schema_issuer_and_signer_controls(self):
        baseline=self.output()
        cert=baseline[0]['verificationResult']['signature']['certificate']
        for key in cert:
            changed=copy.deepcopy(baseline);changed[0]['verificationResult']['signature']['certificate'][key]='wrong'
            with self.subTest(key=key),self.assertRaises(ValueError):B.verify_verified_output(changed,self.metadata,self.raw)
        for key,value in [('predicateType','wrong'),('_type','wrong'),('subject',[]),('predicate',{})]:
            changed=copy.deepcopy(baseline);changed[0]['verificationResult']['statement'][key]=value
            with self.subTest(key=key),self.assertRaises(ValueError):B.verify_verified_output(changed,self.metadata,self.raw)
        changed=copy.deepcopy(baseline)
        changed[0]['verificationResult']['statement']['predicate']['schemaVersion']=True
        with self.assertRaises(ValueError):B.verify_verified_output(changed,self.metadata,self.raw)
        for output in [[],baseline*2]:
            with self.assertRaises(ValueError):B.verify_verified_output(output,self.metadata,self.raw)

    def test_api_application_source_must_not_be_replaced_by_certificate_source(self):
        env={'GITHUB_REPOSITORY':B.REPO,'WORKFLOW_SHA':'2'*40,'GITHUB_EVENT_NAME':'workflow_dispatch',
             'GITHUB_REF':'refs/heads/main','RELEASE_ID':'123','RELEASE_SOURCE_SHA':'1'*40,
             'CHECKED_SOURCE_SHA':'1'*40,'RELEASE_TAG':'v0.14.0','GITHUB_RUN_ID':'456','GITHUB_RUN_ATTEMPT':'1'}
        actual=['1'*40]
        def api(path, payload=None):
            self.assertIsNone(payload)
            if path.startswith('/git/ref/'):
                return {'ref':'refs/tags/v0.14.0','object':{'type':'commit','sha':actual[0]}}
            return {'id':123,'url':B.REPOSITORY.replace('https://github.com/', 'https://api.github.com/repos/')+'/releases/123',
                    'tag_name':'v0.14.0','prerelease':False,'draft':True}
        checked=B.trusted_metadata(self.metadata['indexDigest'],env,api,head='2'*40)
        self.assertEqual(checked,self.metadata)
        actual[0]='2'*40
        with self.assertRaises(ValueError):B.trusted_metadata(self.metadata['indexDigest'],env,api,head='2'*40)
        actual[0]='1'*40
        for key,value in [('RELEASE_ID','124'),('CHECKED_SOURCE_SHA','2'*40),('WORKFLOW_SHA','3'*40)]:
            changed=dict(env);changed[key]=value
            with self.subTest(key=key),self.assertRaises(ValueError):
                B.trusted_metadata(self.metadata['indexDigest'],changed,api,head='2'*40)

    def test_crypto_exit_status_is_mandatory_and_flags_bind_workflow_not_application(self):
        commands=[]
        def runner(command,**kwargs):
            commands.append(command)
            kwargs['stdout'].write(json.dumps(self.output()).encode())
            return subprocess.CompletedProcess(command,1)
        with self.assertRaises(ValueError):B.verify_live(self.metadata,self.raw,runner)
        command=commands[0]
        self.assertEqual(command[command.index('--source-digest')+1],'2'*40)
        self.assertEqual(command[command.index('--signer-digest')+1],'2'*40)
        self.assertEqual(command[command.index('--predicate-type')+1],B.PREDICATE)
        self.assertIn('--bundle-from-oci',command)
        def success(command,**kwargs):
            kwargs['stdout'].write(json.dumps(self.output()).encode())
            return subprocess.CompletedProcess(command,0)
        B.verify_live(self.metadata,self.raw,success)

    def test_registry_raw_bytes_are_digest_checked_and_hosts_are_fixed(self):
        requests=[]
        class Opener:
            def open(inner,request,timeout):
                requests.append((request.full_url,dict(request.header_items()),timeout))
                return io.BytesIO(b'{"token":"fixture-token"}' if len(requests)%2 else self.raw)
        with patch.object(B.urllib.request,'build_opener',return_value=Opener()):
            self.assertEqual(B.registry_index(self.metadata['indexDigest'],'v0.14.0'),self.raw)
        self.assertTrue(requests[0][0].startswith('https://ghcr.io/token?'))
        self.assertEqual(requests[1][0],'https://ghcr.io/v2/'+B.REPO+'/takserver/manifests/0.14.0-upstream')
        self.assertEqual(requests[1][1]['Authorization'],'Bearer fixture-token')
        with patch.object(B.urllib.request,'build_opener',return_value=Opener()),self.assertRaises(ValueError):
            B.registry_index('sha256:'+'0'*64)

    def test_workflow_preserves_slsa_then_binding_verification_before_promotion(self):
        root=Path(__file__).resolve().parents[2]
        job=yaml.load((root/'.github/workflows/release.yaml').read_text(),Loader=yaml.BaseLoader)['jobs']['provenance']
        steps=job['steps'];names=[step['name'] for step in steps]
        expected=['Attest build provenance','Verify the provenance','Prepare checked application release binding',
                  'Attest application release binding','Verify application release binding independently',
                  'Store verified supplementary binding bundle','Publish only the verified draft release']
        positions=[names.index(name) for name in expected]
        self.assertEqual(positions,sorted(positions))
        prepare=steps[names.index(expected[2])]
        self.assertEqual(prepare['env']['CHECKED_SOURCE_SHA'],'${{ needs.metadata.outputs.source-sha }}')
        signing=steps[names.index(expected[3])]
        self.assertEqual(signing['with']['predicate-type'],B.PREDICATE)
        self.assertEqual(signing['with']['subject-digest'],'${{ steps.index.outputs.digest }}')
        self.assertNotIn('predicate-type',steps[names.index(expected[0])]['with'])

    def test_slsa_step_reads_registry_bundle_and_keeps_verifier_failure_fatal(self):
        root=Path(__file__).resolve().parents[2]
        job=yaml.load((root/'.github/workflows/release.yaml').read_text(),Loader=yaml.BaseLoader)['jobs']['provenance']
        step=next(s for s in job['steps'] if s['name']=='Verify the provenance')
        subject='ghcr.io/'+B.REPO+'/takserver@sha256:'+'a'*64
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory);capture=path/'arguments.json'
            helper=path/'gh'
            helper.write_text('#!'+sys.executable+'\nimport json,os,sys\n'
                              'open(os.environ["CAPTURE"],"w").write(json.dumps(sys.argv[1:]))\n'
                              'sys.exit(int(os.environ["VERIFY_EXIT"]))\n')
            helper.chmod(0o755)
            for code in (0,7):
                env={**os.environ,'PATH':directory,'CAPTURE':str(capture),'VERIFY_EXIT':str(code),
                     'SUBJECT':subject,'GITHUB_REPOSITORY':B.REPO,'GITHUB_REPOSITORY_OWNER':'wrong-owner'}
                result=subprocess.run(['/bin/bash','-c',step['run']],env=env,capture_output=True,timeout=10)
                self.assertEqual(result.returncode,code)
                self.assertEqual(json.loads(capture.read_text()),[
                    'attestation','verify','oci://'+subject,'--bundle-from-oci','--repo',B.REPO,
                    '--signer-workflow',B.REPO+'/.github/workflows/release.yaml'])

    def test_rerun_selects_exact_authenticated_attempt_without_old_substitution(self):
        old=self.output()
        self.metadata['workflow']['runAttempt']='2'
        current=self.output()
        B.verify_verified_output(old+current,self.metadata,self.raw)
        B.verify_verified_output(current+old,self.metadata,self.raw)
        for output in [old,old+current+current]:
            with self.assertRaises(ValueError):B.verify_verified_output(output,self.metadata,self.raw)
        malformed=copy.deepcopy(current)
        malformed[0]['verificationResult']['statement']['predicate']['release']['id']='999'
        with self.assertRaises(ValueError):B.verify_verified_output(old+malformed,self.metadata,self.raw)
        conflict=copy.deepcopy(current)
        conflict[0]['verificationResult'].pop('statement')
        with self.assertRaises((KeyError,ValueError)):B.verify_verified_output(old+conflict,self.metadata,self.raw)
        # A different certified run is also harmless but cannot replace current.
        prior=copy.deepcopy(old)
        prior[0]['verificationResult']['signature']['certificate']['runInvocationURI']=B.REPOSITORY+'/actions/runs/455/attempts/1'
        B.verify_verified_output(prior+current,self.metadata,self.raw)
        with self.assertRaises(ValueError):B.verify_verified_output(prior,self.metadata,self.raw)
        prior[0]['verificationResult']['signature']['certificate']['sourceRepositoryIdentifier']='wrong'
        with self.assertRaises(ValueError):B.verify_verified_output(prior+current,self.metadata,self.raw)

    def test_prior_tag_and_main_records_coexist_but_current_ref_is_exact(self):
        for prior_ref,current_ref in [('refs/tags/v0.14.0','refs/heads/main'),
                                      ('refs/heads/main','refs/tags/v0.14.0')]:
            self.metadata['workflow']['runAttempt']='1'
            self.metadata['workflow']['ref']=prior_ref
            prior=self.output()
            self.metadata['workflow']['runAttempt']='2'
            self.metadata['workflow']['ref']=current_ref
            current=self.output()
            B.verify_verified_output(prior+current,self.metadata,self.raw)
            B.verify_verified_output(current+prior,self.metadata,self.raw)
            wrong=copy.deepcopy(current)
            certificate=wrong[0]['verificationResult']['signature']['certificate']
            certificate['subjectAlternativeName']=B.WORKFLOW+'@'+prior_ref
            certificate['buildSignerURI']=certificate['subjectAlternativeName']
            with self.assertRaises(ValueError):B.verify_verified_output(prior+wrong,self.metadata,self.raw)
            certificate['buildSignerURI']=B.WORKFLOW+'@'+current_ref
            with self.assertRaises(ValueError):B.verify_verified_output(prior+wrong,self.metadata,self.raw)
            # Another release tag is never an allowed prior identity.
            bad_prior=copy.deepcopy(prior)
            certificate=bad_prior[0]['verificationResult']['signature']['certificate']
            certificate['subjectAlternativeName']=B.WORKFLOW+'@refs/tags/v0.13.0'
            certificate['buildSignerURI']=certificate['subjectAlternativeName']
            with self.assertRaises(ValueError):B.verify_verified_output(bad_prior+current,self.metadata,self.raw)

    def test_hosted_unit_step_discovers_both_release_policy_suites(self):
        root=Path(__file__).resolve().parents[2]
        jobs=yaml.load((root/'.github/workflows/unit-tests.yaml').read_text(),Loader=yaml.BaseLoader)['jobs']
        steps=[step for job in jobs.values() for step in job.get('steps',[])]
        step=next(step for step in steps if step['name']=='Draft release readiness guards')
        self.assertIn("-p 'test_release_*.py'",step['run'])
        self.assertNotIn('if',step)
        matches={path.name for path in Path(__file__).parent.glob('test_release_*.py')}
        self.assertTrue({'test_release_binding.py','test_release_readiness.py'} <= matches)

    def test_cli_generate_and_safe_invalid_error(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);meta=root/'metadata.json';index=root/'index.json'
            meta.write_text(json.dumps(self.metadata));index.write_bytes(self.raw)
            command=[sys.executable,str(Path(B.__file__)),'generate','--metadata',str(meta),'--index',str(index)]
            result=subprocess.run(command,capture_output=True,text=True)
            self.assertEqual(result.returncode,0);self.assertEqual(json.loads(result.stdout),B.predicate(self.metadata,self.raw))
            meta.write_text('{"private-secret":true}')
            result=subprocess.run(command,capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0);self.assertNotIn('private-secret',result.stderr)

    def test_prepare_serializes_public_identity_without_environment_or_api_extras(self):
        sentinel = 'private-credential-sentinel-not-public'
        env = {'GITHUB_REPOSITORY': B.REPO, 'WORKFLOW_SHA': '2'*40,
               'GITHUB_EVENT_NAME': 'workflow_dispatch', 'GITHUB_REF': 'refs/heads/main',
               'RELEASE_ID': '123', 'RELEASE_SOURCE_SHA': '1'*40,
               'CHECKED_SOURCE_SHA': '1'*40, 'RELEASE_TAG': 'v0.14.0',
               'GITHUB_RUN_ID': '456', 'GITHUB_RUN_ATTEMPT': '1',
               'GH_TOKEN': sentinel, 'UNRELATED_PRIVATE_KEY': sentinel}
        def api(path, payload=None):
            self.assertIsNone(payload)
            if path.startswith('/git/ref/'):
                return {'ref': 'refs/tags/v0.14.0', 'object': {'type': 'commit', 'sha': '1'*40},
                        'private_field': sentinel}
            return {'id': 123, 'url': 'https://api.github.com/repos/'+B.REPO+'/releases/123',
                    'tag_name': 'v0.14.0', 'prerelease': False, 'draft': True,
                    'body': sentinel, 'author': {'credential': sentinel}}
        trusted_metadata = B.trusted_metadata
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory); meta = root/'metadata.json'; index = root/'index.json'
            # Replacement must retain the staging policy instead of inheriting
            # an existing permissive mode from a previous preparation attempt.
            meta.write_text('previous'); meta.chmod(0o644)
            args = ['binding', 'prepare', '--metadata', str(meta), '--index', str(index),
                    '--digest', self.metadata['indexDigest'],
                    '--predicate-output', str(root/'predicate.json')]
            with patch.dict(os.environ, env, clear=True), patch.object(sys, 'argv', args), \
                    patch.object(B, 'trusted_metadata', side_effect=lambda digest:
                                 trusted_metadata(digest, api=api, head='2'*40)), \
                    patch.object(B, 'registry_index', return_value=self.raw), \
                    patch.object(sys, 'stdout', new_callable=io.StringIO) as stdout, \
                    patch.object(sys, 'stderr', new_callable=io.StringIO) as stderr:
                self.assertEqual(B.main(), 0)
            self.assertEqual(json.loads(meta.read_bytes()), self.metadata)
            self.assertEqual(index.read_bytes(), self.raw)
            self.assertEqual(stdout.getvalue(), '')
            predicate = root/'predicate.json'
            self.assertEqual(json.loads(predicate.read_bytes()), B.predicate(self.metadata, self.raw))
            self.assertEqual(stat.S_IMODE(predicate.stat().st_mode), 0o600)
            self.assertEqual(stderr.getvalue(), '')
            for output in (meta.read_text(), index.read_text(), predicate.read_text(), stdout.getvalue(), stderr.getvalue()):
                self.assertNotIn(sentinel, output)
            self.assertEqual(stat.S_IMODE(meta.stat().st_mode), 0o600)
            self.assertEqual(stat.S_IMODE(index.stat().st_mode), 0o600)
            self.assertEqual({path.name for path in root.iterdir()}, {'metadata.json', 'index.json', 'predicate.json'})

    def test_prepare_refuses_extra_private_fields_and_oversized_identity_before_writes(self):
        for section in (None, 'release', 'workflow', 'oversized'):
            metadata = copy.deepcopy(self.metadata)
            sentinel = 'private-credential-sentinel-not-public'
            if section == 'oversized':
                metadata['workflow']['runID'] = '9' * B.LIMIT
            else:
                target = metadata if section is None else metadata[section]
                target['credential'] = sentinel
            with self.subTest(section=section), tempfile.TemporaryDirectory() as directory:
                root = Path(directory); meta = root/'metadata.json'; index = root/'index.json'
                args = ['binding', 'prepare', '--metadata', str(meta), '--index', str(index),
                        '--digest', self.metadata['indexDigest'],
                    '--predicate-output', str(root/'predicate.json')]
                with patch.object(sys, 'argv', args), \
                        patch.object(B, 'trusted_metadata', return_value=metadata), \
                        patch.object(B, 'registry_index', return_value=self.raw), \
                        patch.object(sys, 'stdout', new_callable=io.StringIO) as stdout, \
                        patch.object(sys, 'stderr', new_callable=io.StringIO) as stderr:
                    self.assertEqual(B.main(), 1)
                self.assertEqual(stdout.getvalue(), '')
                self.assertNotIn(sentinel, stderr.getvalue())
                self.assertEqual(list(root.iterdir()), [])


if __name__ == '__main__':unittest.main()
