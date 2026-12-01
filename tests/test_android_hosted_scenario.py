# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
"""Explicit offline protocol/state fixtures; no device, server or TLS network use."""
import contextlib
import base64
import copy
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import socket
import ssl
import subprocess
import struct
import tempfile
import time
import types
import unittest
from unittest.mock import MagicMock, patch
import xml.etree.ElementTree as ET
import zlib

ROOT = Path(__file__).resolve().parents[1]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


peer = load('peer', 'atak/scenarios/observe-peer.py')
ui = load('ui', 'atak/scenarios/android-ui.py')
hosted = load('hosted', 'atak/ci/interoperability.py')
reverse = load('reverse', 'atak/ci/reverse-marker.py')
cleanup = load('cleanup', 'atak/ci/cleanup-scenario.py')
radial = load('radial', 'atak/scenarios/radial-details.py')


class CapturedRadialDetails(unittest.TestCase):
    """Replay captured pixels; altered images below are adversarial offline data."""
    @classmethod
    def setUpClass(cls):
        fixture = json.loads((ROOT/'atak/scenarios/fixtures/atak-marker-radial.json').read_text())
        cls.frame = zlib.decompress(base64.b64decode(fixture['raw_zlib_base64']))
        assert hashlib.sha256(cls.frame).hexdigest() == fixture['raw_sha256']
        cls.tree = ET.parse(ROOT/'atak/scenarios/fixtures/atak-marker-radial.xml').getroot()
        cls.viewport = tuple(map(int, ui.re.findall(r'\d+', ui.select(cls.tree, rid='map_view').get('bounds'))))
        cls.density = f"Physical density: {fixture['observed_density_dpi']}\n".encode()
        cls.callsign = 'SYNTHETIC-MISSION TEST'

    def blank_map(self):
        frame = bytearray(self.frame)
        width, _, _ = radial.raw_frame(frame)
        left, top, right, bottom = self.viewport
        for y in range(top, bottom):
            start = 16 + (y*width+left)*4
            frame[start:start+(right-left)*4] = bytes((0, 4, 8, 255))*(right-left)
        return frame

    def ambiguous_map(self):
        frame = self.blank_map()
        width, _, _ = radial.raw_frame(frame)
        # Two distinct copies of the observed icon, both inside the source wedge.
        # These edits are not device evidence and must never qualify a live run.
        for center_x, center_y in [(440, 386), (391, 421)]:
            for row in range(31):
                source = 16 + ((392+row)*width+404)*4
                target = 16 + ((center_y-15+row)*width+center_x-15)*4
                frame[target:target+31*4] = self.frame[source:source+31*4]
        return frame

    def test_actual_captured_radial_has_no_accessible_details_but_matches_official_icon(self):
        with self.assertRaises(LookupError): ui.select(self.tree, text='Details')
        with self.assertRaises(LookupError): ui.select(self.tree, rid='cotInfoNameEdit')
        match = radial.locate_details(self.frame, self.viewport, self.density)
        self.assertEqual((match['x'], match['y']), (419, 407))
        self.assertGreaterEqual(match['score'], .95)
        self.assertEqual(match['density_dpi'], 160)

    def test_missing_or_ambiguous_official_icon_fails_closed(self):
        with self.assertRaises(LookupError):
            radial.locate_details(self.blank_map(), self.viewport, self.density)
        with self.assertRaisesRegex(ValueError, 'ambiguous Details controls'):
            radial.locate_details(self.ambiguous_map(), self.viewport, self.density)

    def test_raw_frames_reject_truncation_wrong_format_and_bad_viewports(self):
        old_header = self.frame[:12]+self.frame[16:]
        self.assertEqual(radial.raw_frame(old_header)[:2], (720, 1280))
        for broken in [self.frame[:-1], self.frame+b'x', b'',
                       struct.pack('<IIII', 720, 1280, 3, 0)+self.frame[16:]]:
            with self.subTest(length=len(broken)), self.assertRaises(ValueError):
                radial.raw_frame(broken)
        for bounds in [(0, 24, 721, 628), (720, 24, 0, 628), (0, -1, 720, 628)]:
            with self.subTest(bounds=bounds), self.assertRaises(ValueError):
                radial.locate_details(self.frame, bounds, self.density)
        with self.assertRaises(LookupError):
            radial.locate_details(self.frame, (0, 24, 720, 1208), self.density)

    def test_density_is_live_validated_and_not_guessed(self):
        self.assertEqual(radial.live_density(b'Physical density: 160\nOverride density: 240\n'), 240)
        for density in [b'', b'Physical density: 0', b'Physical density: 999',
                        b'Override density: 160', b'Physical density: 160\nPhysical density: 160',
                        b'Physical density: 160\nunknown']:
            with self.subTest(density=density), self.assertRaises(ValueError):
                radial.live_density(density)
        with self.assertRaises(ValueError):
            radial.locate_details(self.frame, self.viewport, b'Physical density: 640')

    def test_changed_official_template_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'icon.json'
            path.write_bytes((ROOT/'atak/scenarios/details-icon.json').read_bytes()+b' ')
            with self.assertRaises(ValueError): radial.template_alpha(path)

    def test_ui_uses_live_matched_control_and_never_injects_a_broadcast(self):
        device = ui.AndroidUI('/unused')
        with patch.object(device, 'tree', return_value=self.tree), \
                patch.object(device, 'adb', side_effect=[self.density, self.frame, b'']) as adb:
            device.open_radial_details(self.callsign)
        self.assertEqual(adb.call_args_list, [
            unittest.mock.call('shell', 'wm', 'density'),
            unittest.mock.call('exec-out', 'screencap'),
            unittest.mock.call('shell', 'input', 'tap', '419', '407')])
        self.assertEqual(device.diagnostic()['action'], 'details-select-radial-editor')

    def test_missing_or_ambiguous_pixels_never_tap(self):
        for frame in [self.blank_map(), self.ambiguous_map()]:
            device = ui.AndroidUI('/unused')
            with patch.object(device, 'tree', return_value=self.tree), \
                    patch.object(device, 'adb', side_effect=[self.density, frame]) as adb, \
                    patch.object(ui.time, 'monotonic', side_effect=[0, 11]):
                with self.assertRaises((LookupError, ValueError)):
                    device.open_radial_details(self.callsign)
            self.assertFalse(any('tap' in call.args for call in adb.call_args_list))

    def test_failed_selector_diagnostics_exclude_arbitrary_ui_text(self):
        device = ui.AndroidUI('/unused')
        device.action = 'details-read-editor'
        with patch.object(device, 'tree', return_value=ET.Element('hierarchy')):
            with self.assertRaises(LookupError):
                device.find(seconds=0, rid='cotInfoNameEdit', text='PRIVATE arbitrary field contents')
        self.assertEqual(device.diagnostic(), {'action': 'details-read-editor',
                                              'selector': {'rid': 'cotInfoNameEdit', 'text': '<synthetic-text>'}})
        self.assertNotIn('PRIVATE', json.dumps(device.diagnostic()))


class TLSIdentity(unittest.TestCase):
    def test_pin_and_ca_required_before_any_application_stream(self):
        for pin, mode, allowed in ((None, ssl.CERT_REQUIRED, True), (hashlib.sha256(b'leaf').hexdigest(), ssl.CERT_REQUIRED, True), ('0'*64, ssl.CERT_REQUIRED, False), ('0'*64, ssl.CERT_NONE, False)):
            with self.subTest(pin=pin, mode=mode):
                context = MagicMock(verify_mode=mode, check_hostname=True)
                stream = context.wrap_socket.return_value.__enter__.return_value
                stream.getpeercert.return_value = b'leaf'
                args = types.SimpleNamespace(ca='private-ca', cert='private-cert', key='private-key', host='takserver-stream.uds.dev', connect_host='127.0.0.1', port=28443, server_leaf_sha256=pin)
                with patch.object(peer.ssl, 'create_default_context', return_value=context), patch.object(peer.socket, 'create_connection') as connect:
                    if allowed:
                        with peer.open_peer(args, time.monotonic()+1) as actual:
                            self.assertIs(actual, stream)
                    else:
                        with self.assertRaises(ValueError):
                            with peer.open_peer(args, time.monotonic()+1): self.fail('unverified stream escaped')
                stream.recv.assert_not_called()
                stream.sendall.assert_not_called()
                if mode == ssl.CERT_NONE: connect.assert_not_called()
                self.assertEqual(context.check_hostname, pin is None)

    def test_ca_or_hostname_failure_never_falls_back(self):
        context = MagicMock(verify_mode=ssl.CERT_REQUIRED, check_hostname=True)
        context.wrap_socket.side_effect = ssl.SSLCertVerificationError('PRIVATE certificate failure')
        args = types.SimpleNamespace(ca='ca', cert='cert', key='key', host='host', port=8089)
        with patch.object(peer.ssl, 'create_default_context', return_value=context), patch.object(peer.socket, 'create_connection'):
            with self.assertRaises(ssl.SSLCertVerificationError):
                with peer.open_peer(args, time.monotonic()+1): self.fail('fallback')
        context.wrap_socket.assert_called_once()
        self.assertTrue(context.check_hostname)


class FreshShareFence(unittest.TestCase):
    marker = {'uid': 'synthetic-test', 'type': 'a-f-G-U-C', 'lat': 0., 'lon': 0., 'callsign': 'TEST aabbccdd'}

    def event(self, timestamp):
        return f'<event uid="synthetic-test" type="a-f-G-U-C" time="{timestamp}"><point lat="0" lon="0"/><detail><contact callsign="TEST aabbccdd"/></detail></event>'.encode()

    def test_retained_challenge_is_not_fresh_share(self):
        stream = MagicMock()
        stream.recv.side_effect = [self.event('2026-01-01T00:00:00Z'), b'']
        cutoff = 1767225602
        with self.assertRaises(RuntimeError): peer.observe(stream, [self.marker], time.monotonic()+1, cutoff)
        stream.recv.side_effect = [self.event('2026-01-01T00:00:00Z'), self.event('2026-01-01T00:00:02Z')]
        receipt = peer.observe(stream, [self.marker], time.monotonic()+1, cutoff)
        self.assertEqual(receipt['android_not_before'], cutoff)
        self.assertEqual(receipt['fresh_event_time'], '2026-01-01T00:00:02Z')
        stream.sendall.assert_not_called()

    def test_ready_drain_arm_then_share_fence(self):
        with tempfile.TemporaryDirectory() as directory:
            control = Path(directory)
            clock = [0.]
            def now():
                clock[0] += .2
                return clock[0]
            stream = MagicMock()
            def receive(size):
                self.assertTrue((control/'ready.json').exists())
                if not (control/'prepare.json').exists():
                    (control/'prepare.json').write_text('{}')
                    return b'retained-before-share'
                if (control/'armed.json').exists():
                    (control/'share.json').write_text('{"android_not_before": 123}')
                raise socket.timeout()
            stream.recv.side_effect = receive
            with patch.object(peer.time, 'monotonic', side_effect=now):
                cutoff, discarded = peer.share_fence(stream, control, 10)
            self.assertEqual(cutoff, 123)
            self.assertGreater(discarded, 0)
            stream.sendall.assert_not_called()

    def test_absent_share_or_receive_overflow_never_ready_for_success(self):
        for overflow in (False, True):
            with tempfile.TemporaryDirectory() as directory:
                stream = MagicMock()
                stream.recv.side_effect = [b'x'*(peer.LIMIT+1)] if overflow else [b'']
                with self.assertRaises((ValueError, RuntimeError)):
                    peer.share_fence(stream, Path(directory), time.monotonic()+1)


class ActualUIStates(unittest.TestCase):
    def node(self, text='TEST', rid='cotInfoNameEdit', enabled='true'):
        return ET.fromstring(f'<hierarchy><node text="{text}" resource-id="com.atakmap.app.civ:id/{rid}" enabled="{enabled}" bounds="[0,0][100,100]"/></hierarchy>')

    def test_unique_enabled_nodes_only(self):
        tree = self.node()
        self.assertEqual(ui.select(tree, rid='cotInfoNameEdit').get('text'), 'TEST')
        tree.append(tree[0])
        with self.assertRaises(LookupError): ui.select(tree, rid='cotInfoNameEdit')
        with self.assertRaises(LookupError): ui.select(self.node(enabled='false'), text='TEST')

    def test_import_uses_actual_file_browser_and_broadcast_target(self):
        device = ui.AndroidUI('/unused')
        with patch.object(device, 'tree', side_effect=[ET.parse(ROOT/'atak/scenarios/fixtures/atak-import-type.xml').getroot(), self.import_strategy_tree()]), patch.object(device, 'tap_node') as tile_tap, patch.object(device, 'confirm_file_selected') as selection, patch.object(device, 'tool') as tool, patch.object(device, 'tap') as tap, patch.object(device, 'find', return_value=ET.Element('node', text='/sdcard')):
            device.import_package()
            device.share_dialog()
            device.broadcast()
        tool.assert_called_once_with('Import')
        selection.assert_called_once_with('atak-synthetic-scenario.dpk')
        self.assertEqual(tile_tap.call_args_list[0][0][0].get('bounds'), '[109,593][209,673]')
        self.assertIn(unittest.mock.call(rid='importManagerBrowserFileName', text='atak-synthetic-scenario.dpk'), tap.call_args_list)
        self.assertEqual(tap.call_args_list[-1], unittest.mock.call(rid='contact_list_button_send_to_all', text='Broadcast'))
        self.assertFalse(any('peer' in str(call) for call in tap.call_args_list))

    def test_installed_apk_must_match_existing_driver_artifact(self):
        device = ui.AndroidUI('/unused')
        for actual in ('a'*64, 'b'*64):
            with self.subTest(actual=actual), patch.object(device, 'adb', side_effect=[b'package:/data/app/base.apk', (actual+' /data/app/base.apk').encode()]), patch.object(ui.scenario, 'run_bounded', return_value=('a'*64+' /atak-civ.apk').encode()):
                if actual == 'a'*64:
                    self.assertEqual(device.apk_identity(), actual)
                else:
                    with self.assertRaises(ValueError): device.apk_identity()

    def test_wrong_file_selection_and_missing_tool_fail_closed(self):
        device = ui.AndroidUI('/unused')
        tree = ET.fromstring('<hierarchy><node><node text="atak-synthetic-scenario.dpk" resource-id="app:id/importManagerBrowserFileName" enabled="true" bounds="[0,0][100,100]"/><node resource-id="app:id/importManagerBrowserFileSelected" checked="false"/></node></hierarchy>')
        with patch.object(device, 'tree', return_value=tree):
            with self.assertRaises(ValueError): device.confirm_file_selected('atak-synthetic-scenario.dpk')
        native = ET.parse(ROOT/'atak/scenarios/fixtures/atak-tools-grid.xml').getroot()
        with patch.object(device, 'tree', return_value=native), patch.object(device, 'tap'), patch.object(device, 'find', return_value=ET.Element('node', bounds='[0,0][100,100]')), patch.object(device, 'adb') as adb:
            with self.assertRaises(LookupError): device.tool('Import')
        self.assertEqual(adb.call_count, 7)  # Settings action, then six bounded scans.
        self.assertEqual(adb.call_args_list[0], unittest.mock.call('shell', 'input', 'tap', '666', '650'))
        self.assertTrue(all('swipe' in call.args for call in adb.call_args_list[1:]))

    def test_real_tools_grid_routes_via_loadout_list_before_named_tool(self):
        # First state is a minimal projection of the actual hosted failure.
        # Later states model the pinned source contract, not device acceptance.
        native = ET.parse(ROOT/'atak/scenarios/fixtures/atak-tools-grid.xml').getroot()
        self.assertEqual(ui.loadout_list_button(native).get('bounds'), '[648,632][684,668]')
        with self.assertRaises(LookupError): ui.select(native, text='All tools & plugins')
        loadouts = ET.fromstring('<hierarchy><node resource-id="app:id/toolbar_title_item_text" text="All tools &amp; plugins" enabled="true" bounds="[0,0][100,40]"/></hierarchy>')
        all_tools = copy.deepcopy(native)
        listing = ui.select(all_tools, rid='tools_list')
        listing.append(ET.Element('node', {'resource-id':'app:id/tak_nav_item_text', 'text':'Import', 'enabled':'true', 'bounds':'[0,0][100,40]'}))
        device = ui.AndroidUI('/unused')
        states = [native, native, native, loadouts, all_tools, all_tools]
        with patch.object(device, 'tree', side_effect=states), patch.object(device, 'adb') as adb:
            device.tool('Import')
        self.assertEqual(adb.call_args_list, [
            unittest.mock.call('shell', 'input', 'tap', '696', '48'),
            unittest.mock.call('shell', 'input', 'tap', '666', '650'),
            unittest.mock.call('shell', 'input', 'tap', '50', '20'),
            unittest.mock.call('shell', 'input', 'tap', '50', '20')])

    def import_strategy_tree(self):
        # Synthetic source-contract state; not observed device acceptance.
        tree = ET.parse(ROOT/'atak/scenarios/fixtures/atak-import-type.xml').getroot()
        ui.select(tree, rid='alertTitle').set('text', 'Suggested Import Strategy')
        row = ui.select(tree, rid='container')[0]
        for child in list(row)[3:]: row.remove(child)
        return tree

    def test_copy_strategy_uses_first_source_ordered_tile(self):
        tree = self.import_strategy_tree()
        self.assertEqual(ui.first_import_tile(tree, 'Suggested Import Strategy', 3).get('bounds'), '[109,593][209,673]')
        with self.assertRaises(LookupError): ui.local_import_button(tree)

    def test_actual_import_tiles_select_local_sd_and_reject_invalid_layout(self):
        tree = ET.parse(ROOT/'atak/scenarios/fixtures/atak-import-type.xml').getroot()
        with self.assertRaises(LookupError): ui.select(tree, text='Local SD')
        self.assertEqual(ui.local_import_button(tree).get('bounds'), '[109,593][209,673]')
        for fault in ('disabled', 'extra', 'reordered', 'wrong-title'):
            broken = copy.deepcopy(tree)
            container = ui.select(broken, rid='container')
            row = list(container)[0]
            if fault == 'disabled': row[0].set('enabled', 'false')
            elif fault == 'extra': row.append(copy.deepcopy(row[0]))
            elif fault == 'reordered':
                first = row[0]
                row.remove(first)
                row.insert(1, first)
            else: ui.select(broken, rid='alertTitle').set('text', 'Unexpected')
            with self.assertRaises(LookupError): ui.local_import_button(broken)

    def test_unknown_disabled_or_ambiguous_tools_toolbar_fails_without_tap(self):
        native = ET.parse(ROOT/'atak/scenarios/fixtures/atak-tools-grid.xml').getroot()
        for fault in ('disabled', 'close-order', 'duplicate-toolbar', 'unexpected-child'):
            tree = copy.deepcopy(native)
            toolbar = ui.select(tree, rid='nav_stack_toolbar_buttons')
            if fault == 'disabled': toolbar[-2].set('enabled', 'false')
            elif fault == 'close-order': toolbar[-1].set('resource-id', '')
            elif fault == 'duplicate-toolbar': tree.append(copy.deepcopy(toolbar))
            else: toolbar.append(ET.Element('node'))
            with self.subTest(fault=fault), self.assertRaises(LookupError):
                ui.loadout_list_button(tree)

    def callsign_tree(self):
        return ET.parse(ROOT / 'atak/scenarios/fixtures/atak-callsign-dialog.xml').getroot()

    def test_captured_callsign_prompt_requires_done_to_commit(self):
        tree = self.callsign_tree()
        old = 'SYNTHETIC-MISSION TEST 00000000'
        editor = ui.callsign_input(tree, old)
        self.assertEqual(editor.get('class'), 'android.widget.EditText')
        self.assertEqual(editor.get('resource-id', ''), '')
        # The original marker field is absent while its modal prompt is open.
        with self.assertRaises(LookupError): ui.select(tree, rid='cotInfoNameEdit')
        device = ui.AndroidUI('/unused')
        current, renamed = ET.Element('node', text=old), ET.Element('node', text='TEST aabbccdd')
        taps, finds = [], []
        def find_marker(**selector):
            finds.append(selector)
            if len(finds) == 1:
                return current
            self.assertIn({'rid': 'button1', 'text': 'Done'}, taps)
            return renamed
        with patch.object(device, 'find', side_effect=find_marker), patch.object(device, 'tree', return_value=tree), patch.object(device, 'tap', side_effect=lambda **selector: taps.append(selector)) as tap, patch.object(device, 'tap_node') as focus, patch.object(device, 'hide_keyboard') as hide, patch.object(device, 'adb', return_value=b'123') as adb:
            self.assertEqual(device.rename('TEST aabbccdd'), 123)
        self.assertEqual(tap.call_args_list, [unittest.mock.call(rid='cotInfoNameEdit'), unittest.mock.call(rid='button1', text='Done')])
        focus.assert_called_once_with(editor)
        hide.assert_not_called()
        self.assertIn(unittest.mock.call('shell', 'input', 'text', 'TEST%saabbccdd'), adb.call_args_list)
        self.assertEqual(device.action, 'rename-verify-committed-callsign')

    def test_callsign_prompt_refuses_wrong_ambiguous_and_hidden_controls(self):
        old = 'SYNTHETIC-MISSION TEST 00000000'
        for change in ['wrong-title', 'wrong-done', 'disabled-input', 'hidden-input', 'duplicate-input', 'unexpected-input-id', 'wrong-current-value', 'outside-input']:
            with self.subTest(change=change):
                tree = self.callsign_tree()
                panel = ui.select(tree, rid='custom')
                editor = ui.callsign_input(tree, old)
                if change == 'wrong-title': ui.select(tree, rid='alertTitle').set('text', 'Other')
                elif change == 'wrong-done': ui.select(tree, rid='button1').set('text', 'Cancel')
                elif change == 'disabled-input': editor.set('enabled', 'false')
                elif change == 'hidden-input': editor.set('visible-to-user', 'false')
                elif change == 'duplicate-input': panel.append(copy.deepcopy(editor))
                elif change == 'unexpected-input-id': editor.set('resource-id', 'com.atakmap.app.civ:id/other')
                elif change == 'wrong-current-value': editor.set('text', 'OTHER SYNTHETIC')
                elif change == 'outside-input': panel.remove(editor); tree.append(editor)
                with self.assertRaises(LookupError): ui.callsign_input(tree, old)

    def test_return_search_replaces_retained_query_and_only_hides_active_ime(self):
        device = ui.AndroidUI('/unused')
        search = ET.Element('node', text='OLD')
        actual = ET.Element('node', text='TEST RETURN')
        with patch.object(device, 'tool'), patch.object(device, 'tree', return_value=self.node(rid='hierarchy_search')), patch.object(device, 'find', side_effect=[search, actual]), patch.object(device, 'tap') as tap, patch.object(device, 'open_radial_details') as details, patch.object(device, 'adb', return_value=b'mInputShown=true') as adb:
            device.details('TEST RETURN')
        details.assert_called_once_with('TEST RETURN')
        self.assertIn(unittest.mock.call('shell', 'input', 'keyevent', 'KEYCODE_DEL', 'KEYCODE_DEL', 'KEYCODE_DEL'), adb.call_args_list)
        self.assertIn(unittest.mock.call('shell', 'input', 'keyevent', 'KEYCODE_BACK'), adb.call_args_list)
        self.assertNotIn(unittest.mock.call(rid='hierarchy_search_btn'), tap.call_args_list)
        with patch.object(device, 'adb', return_value=b'mInputShown=false') as adb:
            device.hide_keyboard()
        self.assertEqual(adb.call_count, 1)

    def test_empty_screenshot_is_not_map_evidence(self):
        with tempfile.TemporaryDirectory() as directory:
            device = ui.AndroidUI(directory)
            with patch.object(device, 'adb', side_effect=[b'', b'<hierarchy/>', b'']):
                with self.assertRaises(ValueError): device.capture('map')
            self.assertFalse((Path(directory)/'map.png').exists())

    def test_verified_coordinate_dialog_uses_captured_cancel_button_before_pan(self):
        tree=ET.parse(ROOT/'atak/scenarios/fixtures/atak-coordinate-dialog.xml').getroot()
        device=ui.AndroidUI('/unused');closed=[]
        values=[ET.Element('node',text='TEST'),ui.select(tree,rid='coordDialogDDLatText'),
                ui.select(tree,rid='coordDialogDDLonText')]
        def tap(**selector):
            if selector.get('rid')=='button2':
                self.assertEqual(selector,{'rid':'button2','text':'Cancel'})
                ui.select(tree,**selector);closed.append(True)
            elif selector.get('rid')=='cotInfoPanButton':self.assertEqual(closed,[True])
        with patch.object(device,'find',side_effect=values),patch.object(device,'tap',side_effect=tap) as tapped, \
                patch.object(device,'capture') as capture,patch.object(device,'adb',side_effect=AssertionError('BACK must not dismiss non-cancelable dialog')):
            device.verify_point('TEST',0.,0.,'imported')
        self.assertEqual(tapped.call_args_list[-2:],[unittest.mock.call(rid='button2',text='Cancel'),
                                                   unittest.mock.call(rid='cotInfoPanButton')])
        self.assertEqual(capture.call_args_list,[unittest.mock.call('imported-coordinates'),unittest.mock.call('imported-map')])

    def test_ambiguous_coordinate_cancel_control_fails_before_pan(self):
        tree=ET.parse(ROOT/'atak/scenarios/fixtures/atak-coordinate-dialog.xml').getroot()
        cancel=ui.select(tree,rid='button2',text='Cancel');tree.append(copy.deepcopy(cancel))
        device=ui.AndroidUI('/unused')
        values=[ET.Element('node',text='TEST'),ui.select(tree,rid='coordDialogDDLatText'),
                ui.select(tree,rid='coordDialogDDLonText')]
        def tap(**selector):
            if selector.get('rid')=='button2':ui.select(tree,**selector)
            if selector.get('rid')=='cotInfoPanButton':self.fail('ambiguous modal must not pan')
        with patch.object(device,'find',side_effect=values),patch.object(device,'tap',side_effect=tap),patch.object(device,'capture') as capture:
            with self.assertRaises(LookupError):device.verify_point('TEST',0.,0.,'return')
        self.assertEqual(capture.call_args_list,[unittest.mock.call('return-coordinates')])

    def test_missing_coordinate_cancel_control_fails_before_pan(self):
        tree=ET.parse(ROOT/'atak/scenarios/fixtures/atak-coordinate-dialog.xml').getroot()
        for node in tree.iter('node'):
            if node.get('resource-id')=='android:id/button2':node.set('enabled','false')
        device=ui.AndroidUI('/unused')
        values=[ET.Element('node',text='TEST'),ui.select(tree,rid='coordDialogDDLatText'),
                ui.select(tree,rid='coordDialogDDLonText')]
        def tap(**selector):
            if selector.get('rid')=='button2':ui.select(tree,**selector)
            if selector.get('rid')=='cotInfoPanButton':self.fail('must not pan before modal dismissal')
        with patch.object(device,'find',side_effect=values),patch.object(device,'tap',side_effect=tap),patch.object(device,'capture') as capture:
            with self.assertRaises(LookupError):device.verify_point('TEST',0.,0.,'return')
        self.assertEqual(capture.call_args_list,[unittest.mock.call('return-coordinates')])

    def test_wrong_android_coordinates_fail_before_map_evidence(self):
        device = ui.AndroidUI('/unused')
        values = [ET.Element('node', text='TEST'), ET.Element('node', text='1'), ET.Element('node', text='0')]
        with patch.object(device, 'find', side_effect=values), patch.object(device, 'tap'), patch.object(device, 'capture') as capture:
            with self.assertRaises(ValueError): device.verify_point('TEST', 0., 0., 'imported')
        capture.assert_not_called()

    def test_captured_return_coordinates_are_observable_but_not_interactive(self):
        tree=ET.parse(ROOT/'atak/scenarios/fixtures/atak-return-coordinates.xml').getroot()
        device=ui.AndroidUI('/unused')
        for rid,value in [('coordDialogDDLatText','0.00100'),('coordDialogDDLonText','0.00200')]:
            with self.assertRaises(LookupError):ui.select(tree,rid=rid)
            node=ui.select(tree,rid=rid,require_enabled=False)
            self.assertEqual(node.get('text'),value)
            with patch.object(device,'adb') as adb:
                with self.assertRaises(LookupError):device.tap_node(node)
                adb.assert_not_called()
        def find(**selector):
            if selector.get('rid')=='cotInfoNameEdit':return ET.Element('node',text='RETURN')
            return ui.select(tree,**selector)
        with patch.object(device,'find',side_effect=find),patch.object(device,'tap') as tap,patch.object(device,'capture') as capture:
            device.verify_point('RETURN',.001,.002,'return')
        self.assertEqual(capture.call_args_list,[unittest.mock.call('return-coordinates'),unittest.mock.call('return-map')])
        self.assertEqual(tap.call_args_list[-2:],[unittest.mock.call(rid='button2',text='Cancel'),unittest.mock.call(rid='cotInfoPanButton')])

    def test_readonly_coordinate_observation_rejects_hidden_or_ambiguous_nodes(self):
        original=ET.parse(ROOT/'atak/scenarios/fixtures/atak-return-coordinates.xml').getroot()
        for fault in ('hidden','duplicate','empty-bounds','unknown-state'):
            with self.subTest(fault=fault):
                tree=copy.deepcopy(original);node=ui.select(tree,rid='coordDialogDDLatText',require_enabled=False)
                if fault=='hidden':node.set('visible-to-user','false')
                elif fault=='duplicate':tree.append(copy.deepcopy(node))
                elif fault=='empty-bounds':node.set('bounds','[0,0][0,0]')
                else:node.attrib.pop('enabled')
                with self.assertRaises(LookupError):ui.select(tree,rid='coordDialogDDLatText',require_enabled=False)
        with self.assertRaises(ValueError):ui.select(original,require_enabled='false')


class OrchestrationAndCleanup(unittest.TestCase):
    def test_failed_setup_removes_private_work_and_test_identity(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            uds = root/'uds'
            uds.write_text('#!/bin/sh\nprintf "%s\\n" "$*" >> "$CALL_LOG"\ncase "$*" in *" wait "*) exit 1;; esac\n')
            uds.chmod(0o755)
            env = dict(os.environ, DRIVER_IMAGE='test-driver:dev', DOMAIN='uds.dev', DEVICE_GROUP='Operators', PATH=str(root)+os.pathsep+os.environ['PATH'], RUNNER_TEMP=str(root), CALL_LOG=str(root/'calls'))
            result = subprocess.run(['bash', 'atak/ci/interoperability.sh', str(root/'out')], cwd=ROOT, env=env, capture_output=True, timeout=10)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(list(root.glob('atak-scenario.*')))
            self.assertIn('get takclient atak-peer-', (root/'calls').read_text())
            self.assertIn('get pod atak-scenario-', (root/'calls').read_text())
            self.assertNotIn('atak-demo-adb', (root/'calls').read_text())

    def test_cleanup_failure_cannot_leave_success_or_mask_first_failure(self):
        for original in ('failed', 'ui-import-broadcast-action-fresh-challenge-and-return-verified'):
            with self.subTest(original=original), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                output = root/'out'
                output.mkdir()
                (output/'receipt.json').write_text(json.dumps({'status':original, 'error_type':'FirstFailure'}))
                uds = root/'uds'
                uds.write_text('#!/bin/sh\ncase "$*" in *" wait "*) exit 1;; *" get takclient "*) printf "abc-def\\tforeign\\n";; esac\n')
                uds.chmod(0o755)
                env = dict(os.environ, DRIVER_IMAGE='test-driver:dev', DOMAIN='uds.dev', DEVICE_GROUP='Operators', PATH=str(root)+os.pathsep+os.environ['PATH'], RUNNER_TEMP=str(root))
                result = subprocess.run(['bash', 'atak/ci/interoperability.sh', str(output)], cwd=ROOT, env=env, capture_output=True, timeout=10)
                self.assertNotEqual(result.returncode, 0)
                self.assertFalse(json.loads((output/'cleanup.json').read_text())['cleanup_verified'])
                receipt = json.loads((output/'receipt.json').read_text())
                self.assertEqual(receipt['status'], 'failed' if original == 'failed' else 'failed-cleanup')
                self.assertEqual(receipt['error_type'], 'FirstFailure')
                self.assertFalse(list(root.glob('atak-scenario.*')))

    def test_observer_cleanup_kills_owned_process_group(self):
        process = MagicMock(pid=1234)
        process.poll.return_value = None
        with patch.object(hosted.os, 'killpg') as kill:
            hosted.stop_observer(process)
        kill.assert_called_once_with(1234, hosted.signal.SIGKILL)
        process.wait.assert_called_once_with(timeout=5)

    def test_reverse_is_an_explicit_changed_update_not_fixture_replay(self):
        marker = FreshShareFence.marker.copy()
        payload = reverse.update(marker, 'aabbccdd')
        event = ET.fromstring(payload)
        self.assertEqual(event.get('uid'), marker['uid'])
        self.assertEqual(event.find('point').get('lat'), '0.001')
        self.assertEqual(event.find('point').get('lon'), '0.002')
        self.assertTrue(event.find('detail/contact').get('callsign').endswith(' RETURN'))
        self.assertEqual(event.find('remarks'), None)
        with self.assertRaises(ValueError): reverse.update(marker, 'not-synthetic')

    def test_phase_exception_cannot_mark_phase_passed(self):
        receipt = {'passed_phases': []}
        with self.assertRaises(RuntimeError):
            with hosted.phase(receipt, 'failed-ui', 1): raise RuntimeError('fixture failure')
        self.assertEqual(receipt['passed_phases'], [])

    def test_controller_requires_every_actual_phase_and_cleans_owned_observer(self):
        builder = load('fixture_builder', 'takx/mission-package/build_fixture.py')
        for failure in ('import', 'observer', 'observer-identity', 'return-ui', None):
            with self.subTest(failure=failure), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                package = root/'fixture.dpk'
                builder.build(package)
                output = root/'out'
                actions = []
                class Device:
                    def __init__(self, path, pod=None): pass
                    def apk_identity(self): return 'a'*64
                    def import_package(self):
                        actions.append('import')
                        if failure == 'import': raise LookupError('mock import state absent')
                    def details(self, callsign): pass
                    def verify_point(self, callsign, lat, lon, name):
                        if name == 'returned' and failure == 'return-ui': raise ValueError('mock wrong return point')
                    def rename(self, callsign):
                        actions.append('rename')
                        return 100
                    def capture(self, name): pass
                    def diagnostic(self): return {'action': 'offline-controller-fixture', 'selector': {}}
                    def share_dialog(self): actions.append('share-dialog')
                    def adb(self, *command): return b'102'
                    def broadcast(self):
                        actions.append('broadcast')
                        fence = json.loads((output/'control/share.json').read_text())
                        observer = output/'observer'
                        observer.mkdir()
                        (observer/'receipt.json').write_text(json.dumps({'status':'peer-observed-matching-cot', 'android_not_before':fence['android_not_before'], 'package_sha256': '0'*64 if failure == 'observer-identity' else hashlib.sha256(package.read_bytes()).hexdigest(), 'received_matching_uids':['synthetic-android-mission-point'], 'sends_cot':False}))
                process = MagicMock(pid=123)
                process.poll.return_value = None
                process.wait.return_value = 1 if failure == 'observer' else 0
                def ready(path, process): actions.append(path.stem)
                argv = ['scenario', '--mission-package', str(package), '--output', str(output), '--host', 'example.invalid', '--ca', 'PRIVATE-ca', '--cert', 'PRIVATE-cert', '--key', 'PRIVATE-key', '--server-leaf-sha256', '0'*64]
                with patch.dict(os.environ, ATAK_ADB_OWNER='0123456789abcdef', ATAK_ADB_POD='atak-scenario-0123456789abcdef'), patch('sys.argv', argv), patch.object(hosted.ui_module, 'AndroidUI', Device), patch.object(hosted, 'run', side_effect=lambda command, **kwargs: b'9f6893dd657feacc35ec5de03dad721c2e44170e\n' if command[0] == 'git' else b'') as commands, patch.object(hosted.subprocess, 'Popen', return_value=process), patch.object(hosted, 'wait_file', side_effect=ready), patch.object(hosted, 'stop_observer') as stop, patch.object(hosted.secrets, 'token_hex', return_value='aabbccdd'):
                    if failure:
                        with self.assertRaises(SystemExit): hosted.main()
                    else:
                        hosted.main()
                receipt = json.loads((output/'receipt.json').read_text())
                self.assertNotIn('PRIVATE', json.dumps(receipt))
                if failure:
                    self.assertEqual(receipt['status'], 'failed')
                    self.assertEqual(receipt['ui']['action'], 'offline-controller-fixture')
                    self.assertLess(len(receipt['passed_phases']), 3)
                else:
                    self.assertEqual(len(receipt['passed_phases']), 3)
                    self.assertEqual(actions, ['import', 'ready', 'rename', 'share-dialog', 'armed', 'broadcast'])
                reverse_calls = [call for call in commands.call_args_list if any(str(arg).endswith('reverse-marker.py') for arg in call.args[0])]
                self.assertEqual(bool(reverse_calls), failure in (None, 'return-ui'))
                expected_process = None if failure == 'import' else process
                self.assertEqual(stop.call_count, 2 if failure else 1)
                stop.assert_called_with(expected_process)


class OwnedResourceCleanup(unittest.TestCase):
    owner = '0123456789abcdef'

    def test_delete_acceptance_is_not_absence(self):
        api = MagicMock()
        api.identity.return_value = ('abc-def', self.owner)
        with self.assertRaises(TimeoutError):
            cleanup.remove_owned(api, self.owner, time.monotonic()-1)
        self.assertEqual(api.delete.call_count, 2)

    def test_unowned_helper_is_never_deleted(self):
        api = MagicMock()
        api.identity.side_effect = [None, ('abc-def', 'another-owner')]
        with self.assertRaises(ValueError):
            cleanup.remove_owned(api, self.owner, time.monotonic()+1)
        api.delete.assert_not_called()
        self.assertTrue(all(call.args[2] != 'atak-demo-adb' for call in api.identity.call_args_list))

    def test_replacement_is_not_deleted_and_original_delete_has_uid_precondition(self):
        api = MagicMock()
        api.identity.side_effect = [('abc-def', self.owner), None, ('aaa-ccc', 'another-owner')]
        with self.assertRaises(ValueError):
            cleanup.remove_owned(api, self.owner, time.monotonic()+1)
        api.delete.assert_called_once()
        real_api = cleanup.Kubernetes()
        with patch.object(real_api, 'call') as call:
            real_api.delete('/owned/resource', 'abc-def')
        args, payload = call.call_args.args
        self.assertEqual(args, ['delete', '--raw', '/owned/resource', '-f', '-'])
        self.assertEqual(json.loads(payload)['preconditions'], {'uid':'abc-def'})
        self.assertEqual(json.loads(payload)['gracePeriodSeconds'], 0)

    def test_both_absent_resources_are_verified_without_deletion(self):
        api = MagicMock()
        api.identity.return_value = None
        cleanup.remove_owned(api, self.owner, time.monotonic()+1)
        api.delete.assert_not_called()
        self.assertEqual(api.identity.call_count, 2)

    def test_unique_helper_refuses_existing_name_and_defaults_keep_connected_pod(self):
        for owned in (True, False):
            with self.subTest(owned=owned), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                uds = root/'uds'
                uds.write_text('#!/bin/sh\nprintf "%s\\n" "$*" >> "$CALL_LOG"\ncase "$*" in *" get pod "*) echo pod/existing;; *get-state*) echo device;; esac\n')
                uds.chmod(0o755)
                env = dict(os.environ, PATH=str(root)+os.pathsep+os.environ['PATH'], CALL_LOG=str(root/'calls'))
                if owned:
                    env.update(ATAK_ADB_OWNER=self.owner, ATAK_ADB_POD='atak-scenario-'+self.owner)
                result = subprocess.run(['bash', 'demo/atak-adb.sh', 'start'], cwd=ROOT, env=env, capture_output=True, timeout=5)
                self.assertEqual(result.returncode, 2 if owned else 0)
                calls = (root/'calls').read_text()
                self.assertNotIn(' delete ', calls)
                self.assertNotIn(' apply ', calls)
                self.assertNotIn(' create ', calls)
                if owned: self.assertNotIn('atak-demo-adb', calls)
                else: self.assertIn('atak-demo-adb', calls)

    def test_peer_pin_is_the_leaf_the_streaming_port_serves(self):
        # The certificate job reissues takserver.jks with the gateway's host
        # name and leaves takserver.pem as first issued. Pinning takserver.pem
        # made the observer reject the server with "deployment leaf mismatch".
        source = (ROOT/'atak/ci/interoperability.sh').read_text()
        self.assertIn("jsonpath={.data.takserver\\.jks}", source)
        self.assertNotIn("jsonpath={.data.takserver\\.pem}", source)
        self.assertIn('-passin env:STORE_PASS', source)
        self.assertNotIn('-passin pass:', source)
        self.assertIn("""test "$(grep -c 'BEGIN CERTIFICATE' "${work}/server.pem")" = 1""", source)
        with tempfile.TemporaryDirectory() as directory:
            work = Path(directory)
            def run(*command, **env):
                return subprocess.run(command, cwd=work, env=dict(os.environ, **env), check=True, capture_output=True, text=True)
            for name in ('first', 'served'):
                run('openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=takserver',
                    '-addext', 'subjectAltName=DNS:' + name, '-keyout', name + '.key', '-out', name + '.pem')
            run('openssl', 'pkcs12', '-export', '-in', 'served.pem', '-inkey', 'served.key', '-certfile', 'first.pem',
                '-name', 'takserver', '-out', 'server.p12', '-passout', 'env:STORE_PASS', STORE_PASS='store-pass')
            # The same extraction the script runs.
            run('openssl', 'pkcs12', '-in', 'server.p12', '-clcerts', '-nokeys', '-passin', 'env:STORE_PASS',
                '-out', 'server.pem', STORE_PASS='store-pass')
            def pin(path):
                der = subprocess.run(['openssl', 'x509', '-in', path, '-outform', 'DER'],
                                     cwd=work, check=True, capture_output=True).stdout
                return hashlib.sha256(der).hexdigest()
            self.assertEqual((work/'server.pem').read_text().count('BEGIN CERTIFICATE'), 1)
            self.assertEqual(pin('server.pem'), pin('served.pem'))
            self.assertNotEqual(pin('server.pem'), pin('first.pem'))

    def test_environment_and_owned_identity_are_explicit_through_nested_driver(self):
        source = (ROOT/'atak/ci/interoperability.sh').read_text()
        self.assertIn('export DOMAIN="${domain}" DEVICE_GROUP="${DEVICE_GROUP:-Operators}"', source)
        self.assertIn('export DRIVER_IMAGE="${DRIVER_IMAGE:?', source)
        self.assertIn('export ATAK_ADB_OWNER="${owner}" ATAK_ADB_POD="atak-scenario-${owner}"', source)
        self.assertIn('export work name domain owner', source)
        controller = (ROOT/'atak/ci/interoperability.py').read_text()
        self.assertIn("AndroidUI(args.output / 'ui', pod=pod)", controller)
        hook = (ROOT/'atak/ci/e2e.sh').read_text()
        self.assertIn('DOMAIN="${DOMAIN}" DEVICE_GROUP="${DEVICE_GROUP}" DRIVER_IMAGE="${DRIVER_IMAGE}"', hook)

    def test_unique_helper_creation_carries_owned_label_and_explicit_image(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            uds = root/'uds'
            uds.write_text('#!/bin/sh\nprintf "%s\\n" "$*" >> "$CALL_LOG"\ncase "$*" in *" create -f -"*) cat > "$MANIFEST";; *get-state*) echo device;; esac\n')
            uds.chmod(0o755)
            env = dict(os.environ, PATH=str(root)+os.pathsep+os.environ['PATH'], CALL_LOG=str(root/'calls'), MANIFEST=str(root/'pod'), ATAK_ADB_OWNER=self.owner, ATAK_ADB_POD='atak-scenario-'+self.owner, DRIVER_IMAGE='test-driver:chosen')
            result = subprocess.run(['bash', 'demo/atak-adb.sh', 'start'], cwd=ROOT, env=env, capture_output=True, timeout=5)
            self.assertEqual(result.returncode, 0)
            manifest = (root/'pod').read_text()
            self.assertIn('name: atak-scenario-'+self.owner, manifest)
            self.assertIn('scenario-owner: "'+self.owner+'"', manifest)
            self.assertIn('image: test-driver:chosen', manifest)
            self.assertNotIn(' delete ', (root/'calls').read_text())
            self.assertNotIn(' apply ', (root/'calls').read_text())

    def test_owned_stop_or_default_name_collision_cannot_delete_recording_pod(self):
        for pod in ('atak-demo-adb', 'atak-scenario-'+self.owner, '../unrelated'):
            with self.subTest(pod=pod), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                uds = root/'uds'
                uds.write_text('#!/bin/sh\necho called >> "$CALL_LOG"\n')
                uds.chmod(0o755)
                env = dict(os.environ, PATH=str(root)+os.pathsep+os.environ['PATH'], CALL_LOG=str(root/'calls'), ATAK_ADB_OWNER=self.owner, ATAK_ADB_POD=pod)
                result = subprocess.run(['bash', 'demo/atak-adb.sh', 'stop'], cwd=ROOT, env=env, capture_output=True, timeout=5)
                self.assertEqual(result.returncode, 2)
                self.assertFalse((root/'calls').exists())

    def test_cleanup_receipt_requires_observed_absence_after_both_deletions(self):
        api = MagicMock()
        api.identity.side_effect = [('abc-def', self.owner), ('aaa-bbb', self.owner), None, None]
        with tempfile.TemporaryDirectory() as directory, patch('sys.argv', ['cleanup', '--owner', self.owner, '--output', directory]), patch.object(cleanup, 'Kubernetes', return_value=api):
            cleanup.main()
            receipt = json.loads((Path(directory)/'cleanup.json').read_text())
        self.assertTrue(receipt['cleanup_verified'])
        self.assertTrue(receipt['owned_resources_absent'])
        self.assertEqual(api.delete.call_count, 2)
        self.assertEqual(api.identity.call_count, 4)
