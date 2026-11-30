# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""coreConfig values reach CoreConfig.xml, and the defaults change nothing.

A value the template does not read is worse than no value: the install
succeeds and the setting is silently ignored. Every leaf under coreConfig is
changed in turn here and must change the rendered file.
"""

from pathlib import Path
import re
import shutil
import subprocess
import unittest
import xml.etree.ElementTree as ET

import yaml


ROOT = Path(__file__).resolve().parents[1]
CHART = ROOT / "charts" / "takserver"
NS = "{http://bbn.com/marti/xml/config}"
FINGERPRINT = ":".join(["AB"] * 32)


def render(values=None):
    result = subprocess.run(
        ["helm", "template", "t", str(CHART), "-f", "-"],
        input=yaml.safe_dump(values or {}), capture_output=True, text=True, timeout=120,
    )
    if result.returncode:
        raise RuntimeError(result.stderr)
    for doc in yaml.safe_load_all(result.stdout):
        if doc and doc.get("kind") == "ConfigMap" and doc["metadata"]["name"] == "core-config":
            return doc["data"]["CoreConfig.xml"]
    raise AssertionError("no core-config ConfigMap rendered")


def leaves(node, path=()):
    for key, value in node.items():
        if isinstance(value, dict):
            yield from leaves(value, path + (key,))
        else:
            yield path + (key,), value


def nested(path, value):
    for key in reversed(path):
        value = {key: value}
    return value


@unittest.skipUnless(shutil.which("helm"), "helm CLI is not installed")
class CoreConfigValuesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.defaults = yaml.safe_load((CHART / "values.yaml").read_text(encoding="utf-8"))["coreConfig"]
        cls.default_xml = render()

    def test_the_defaults_render_the_settings_the_package_has_always_deployed(self):
        for line in (
            '\t<submission ignoreStaleMessages="false" validateXml="false"/>',
            '\t<subscription reloadPersistent="false">',
            '\t<repository enable="true" numDbConnections="100" primaryKeyBatchSize="500" insertionBatchSize="500">',
            '\t<repeater connectionPoolAutoSize="false" enable="true" numDbConnections="400" periodMillis="3000" staleDelayMillis="15000">',
            '\t<dissemination smartRetry="false" enabled="true"/>',
            '\t\t<latestSA enable="true" />',
            '\t\t<queue missionUidLimit="2048" missionContentLimit="2048" />',
            '\t\t\t\t<nameEntry name="O" value="TAK"/>',
            '\t\t\t\t<nameEntry name="OU" value="UDS"/>',
            '\t\t\tvalidityDays="30"',
            '\t<federation allowFederatedDelete="false" allowMissionFederation="true" enableFederation="true">',
            '\t  <federation-server port="9000" v1enabled="true" v2port="9001" v2enabled="true">',
        ):
            with self.subTest(line=line.strip()):
                self.assertIn("\n" + line + "\n", self.default_xml)
        self.assertNotIn("federation-outgoing", self.default_xml)
        self.assertNotIn("federateCA", self.default_xml)
        self.assertNotIn("<!-- TAK_", self.default_xml)
        ET.fromstring(self.default_xml)

    def test_every_value_changes_the_rendered_file(self):
        samples = {
            list: {
                ("certificateSigning", "nameEntries"): [{"name": "O", "value": "Other"}],
                ("federation", "outgoing"): [{"name": "hub", "address": "hub.example.com", "port": 9102}],
                ("federation", "federateCAs"): [{"fingerprint": FINGERPRINT, "inboundGroups": ["__ANON__"]}],
            },
        }
        for path, value in leaves(self.defaults):
            if path in (("sections",), ("network", "inputs"), ("network", "connectors"), ("security", "tls", "context")):
                continue  # covered by their own tests below
            with self.subTest(value=".".join(path)):
                if isinstance(value, bool):
                    changed = not value
                elif isinstance(value, int):
                    changed = value + 1
                else:
                    changed = samples[list][path]
                self.assertNotEqual(render({"coreConfig": nested(path, changed)}), self.default_xml)

    def test_federation_peers_render_in_schema_order(self):
        xml = render({"coreConfig": {"federation": {
            "outgoing": [
                {"name": "hub", "address": "hub.example.com", "port": 9102},
                {"name": "old", "address": "10.0.0.9", "port": 9000, "protocolVersion": 1,
                 "enabled": False, "reconnectInterval": 5},
            ],
            "federateCAs": [{"fingerprint": FINGERPRINT, "inboundGroups": ["__ANON__", "Blue"],
                             "outboundGroups": ["__ANON__"], "maxHops": 2}],
        }}})
        federation = ET.fromstring(xml).find(f"{NS}federation")
        self.assertEqual(
            [child.tag.removeprefix(NS) for child in federation],
            ["federation-server", "federation-outgoing", "federation-outgoing", "fileFilter", "federateCA"],
        )
        hub, old = federation.findall(f"{NS}federation-outgoing")
        self.assertEqual(hub.attrib, {"displayName": "hub", "address": "hub.example.com", "port": "9102",
                                      "enabled": "true", "protocolVersion": "2", "reconnectInterval": "30"})
        self.assertEqual((old.get("enabled"), old.get("protocolVersion"), old.get("reconnectInterval")),
                         ("false", "1", "5"))
        ca = federation.find(f"{NS}federateCA")
        self.assertEqual((ca.get("fingerprint"), ca.get("maxHops")), (FINGERPRINT, "2"))
        self.assertEqual([g.text for g in ca.findall(f"{NS}inboundGroup")], ["__ANON__", "Blue"])
        self.assertEqual([g.text for g in ca.findall(f"{NS}outboundGroup")], ["__ANON__"])

    def test_a_value_cannot_break_out_of_its_attribute(self):
        hostile = 'x"/><connector port="1" tls="false"/><y a="'
        xml = render({"coreConfig": {
            "certificateSigning": {"nameEntries": [{"name": "O", "value": hostile}]},
            "federation": {"outgoing": [{"name": hostile, "address": hostile, "port": 9102}]},
        }})
        root = ET.fromstring(xml)
        self.assertEqual(root.find(f".//{NS}nameEntry").get("value"), hostile)
        self.assertEqual(root.find(f".//{NS}federation-outgoing").get("address"), hostile)
        self.assertEqual(len(root.findall(f".//{NS}connector")), len(ET.fromstring(self.default_xml).findall(f".//{NS}connector")))

    def test_incomplete_or_malformed_peers_are_refused(self):
        cases = {
            "an outgoing connection with no address": {"outgoing": [{"name": "hub", "port": 9102}]},
            "a lower-case fingerprint": {"federateCAs": [{"fingerprint": FINGERPRINT.lower()}]},
            "a fingerprint without colons": {"federateCAs": [{"fingerprint": "AB" * 32}]},
        }
        for name, federation in cases.items():
            with self.subTest(case=name):
                with self.assertRaises(RuntimeError):
                    render({"coreConfig": {"federation": federation}})

    def test_a_malformed_number_or_switch_fails_the_render_with_its_path(self):
        # Helm's int conversion would turn "abc" into 0 and 2.9 into 2.
        cases = [
            (("repository", "numDbConnections"), "abc", "coreConfig.repository.numDbConnections must be a whole number"),
            (("repository", "numDbConnections"), "64", "coreConfig.repository.numDbConnections must be a whole number"),
            (("repository", "insertionBatchSize"), 2.9, "coreConfig.repository.insertionBatchSize must be a whole number"),
            (("repository", "numDbConnections"), 0, "coreConfig.repository.numDbConnections must be at least 1"),
            (("repeater", "periodMillis"), -5, "coreConfig.repeater.periodMillis must be at least 1"),
            (("buffer", "missionUidLimit"), None, "coreConfig.buffer.missionUidLimit must be a whole number"),
            (("certificateSigning", "validityDays"), "30d", "coreConfig.certificateSigning.validityDays must be a whole number"),
            (("buffer", "latestSA"), "yes", "coreConfig.buffer.latestSA must be true or false"),
            (("federation", "enabled"), 1, "coreConfig.federation.enabled must be true or false"),
        ]
        for path, value, message in cases:
            with self.subTest(value=".".join(path), given=repr(value)):
                with self.assertRaises(RuntimeError) as raised:
                    render({"coreConfig": nested(path, value)})
                self.assertIn(message, str(raised.exception))

    def test_a_malformed_peer_number_fails_the_render_with_its_path(self):
        peer = {"name": "hub", "address": "hub.example.com", "port": 9102}
        cases = [
            ({**peer, "port": 70000}, "coreConfig.federation.outgoing[].port must be at most 65535"),
            ({**peer, "port": "9102"}, "coreConfig.federation.outgoing[].port must be a whole number"),
            ({**peer, "protocolVersion": 3}, "coreConfig.federation.outgoing[].protocolVersion must be at most 2"),
            ({**peer, "reconnectInterval": 0.5}, "coreConfig.federation.outgoing[].reconnectInterval must be a whole number"),
            ({**peer, "enabled": "false"}, "coreConfig.federation.outgoing[].enabled must be true or false"),
        ]
        for outgoing, message in cases:
            with self.subTest(message=message):
                with self.assertRaises(RuntimeError) as raised:
                    render({"coreConfig": {"federation": {"outgoing": [outgoing]}}})
                self.assertIn(message, str(raised.exception))
        with self.assertRaises(RuntimeError) as raised:
            render({"coreConfig": {"federation": {"federateCAs": [{"fingerprint": FINGERPRINT, "maxHops": -2}]}}})
        self.assertIn("coreConfig.federation.federateCAs[].maxHops must be at least -1", str(raised.exception))

    def test_whole_numbers_are_accepted_however_helm_parsed_them(self):
        # A values file gives float64, --set gives int64. Both are whole numbers.
        xml = render({"coreConfig": {"repository": {"numDbConnections": 64.0}}})
        self.assertIn('numDbConnections="64"', xml)
        result = subprocess.run(
            ["helm", "template", "t", str(CHART), "--set", "coreConfig.repository.numDbConnections=64"],
            capture_output=True, text=True, timeout=120,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('<repository enable="true" numDbConnections="64"', result.stdout)

    def test_attributes_tak_server_ignores_are_not_offered_as_values(self):
        # Found by loading the rendered file with TAK Server 5.7-RELEASE-14's
        # own loader: it drops these, so a value for them would do nothing.
        self.assertNotIn("numDbConnections", self.defaults["repeater"])
        self.assertNotIn("qos", self.defaults)
        # Defined by the schema and kept by the loader, but no server code
        # calls the getter (coreconfig-schema.json, "unread").
        self.assertNotIn("primaryKeyBatchSize", self.defaults["repository"])
        self.assertNotIn("subscription", self.defaults)
        self.assertNotIn("smartRetry", self.defaults["dissemination"])
        xsd = ROOT / "upstream/takserver/src/takserver-common/src/main/xsd/CoreConfig.xsd"
        if xsd.is_file():
            schema = ET.parse(xsd).getroot()
            xs = "{http://www.w3.org/2001/XMLSchema}"
            repeater = next(e for e in schema.iter(f"{xs}element") if e.get("name") == "repeater")
            declared = {a.get("name") for a in repeater.iter(f"{xs}attribute")}
            for key in self.defaults["repeater"]:
                with self.subTest(value=f"repeater.{key}"):
                    self.assertIn({"enabled": "enable"}.get(key, key), declared)

    def test_the_install_test_reads_back_what_the_test_bundle_sets(self):
        # The bundle sets non-default values; coreconfig-values.sh greps the
        # deployed file for the exact text they render to. Render the same
        # values here so the two cannot drift apart.
        bundle = yaml.safe_load((ROOT / "bundle/uds-bundle.yaml").read_text(encoding="utf-8"))
        overrides = next(p for p in bundle["packages"] if p["name"] == "takserver")["overrides"]
        values = {}
        for item in overrides["takserver"]["uds-takserver-config"]["values"]:
            if not item["path"].startswith("coreConfig."):
                continue
            node = values
            *parents, leaf = item["path"].split(".")
            for key in parents:
                node = node.setdefault(key, {})
            node[leaf] = item["value"]
        self.assertIn("coreConfig", values, "the test bundle sets no coreConfig value")
        xml = render(values)
        script = (ROOT / "tests/coreconfig-values.sh").read_text(encoding="utf-8")
        import re
        expected = re.findall(r"^(?:outgoing|queue)='(.+)'$", script, flags=re.M)
        self.assertEqual(len(expected), 2)
        for text in expected:
            with self.subTest(text=text[:40]):
                self.assertIn(text, xml)
                self.assertNotIn(text, self.default_xml, "the readback must look for a non-default value")
        tasks = (ROOT / "tasks/test.yaml").read_text(encoding="utf-8")
        all_task = tasks.split("- name: all", 1)[1].split("\n  - name:", 1)[0]
        self.assertIn("- task: coreconfig-values", all_task)

    def test_every_bundle_that_runs_the_install_tests_sets_the_same_values(self):
        # test:all runs on the slim and the full bundle. A bundle without the
        # values fails the readback on the cluster, twenty minutes in.
        def core_config(path):
            bundle = yaml.safe_load((ROOT / path).read_text(encoding="utf-8"))
            overrides = next(p for p in bundle["packages"] if p["name"] == "takserver")["overrides"]
            return [v for v in overrides["takserver"]["uds-takserver-config"]["values"]
                    if v["path"].startswith("coreConfig.")]
        slim = core_config("bundle/uds-bundle.yaml")
        self.assertTrue(slim)
        self.assertEqual(core_config("bundle/full/uds-bundle.yaml"), slim)

    def test_the_schema_file_is_what_the_upstream_xsd_gives(self):
        xsd = ROOT / "upstream/takserver/src/takserver-common/src/main/xsd/CoreConfig.xsd"
        if not xsd.is_file():
            self.skipTest("the upstream/takserver submodule is not checked out")
        result = subprocess.run(
            ["python3", str(ROOT / ".github/scripts/coreconfig-schema.py"), "--check"],
            capture_output=True, text=True, timeout=60,
        )
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_any_other_section_can_be_written_from_values(self):
        xml = render({"coreConfig": {"sections": {
            "vbm": {"enabled": True, "disableChatSharing": True, "ismReadTimeoutSeconds": 12},
            "locate": {"enabled": True, "group": "Blue", "cot-type": "a-f-G"},
            "webContent": {"accessFilter": [{"group": ["Blue", "Red"]}, {"folder": "maps", "group": "Green"}]},
        }}})
        root = ET.fromstring(xml)
        self.assertEqual(root.find(f"{NS}vbm").attrib,
                         {"disableChatSharing": "true", "enabled": "true", "ismReadTimeoutSeconds": "12"})
        self.assertEqual(root.find(f"{NS}locate").get("cot-type"), "a-f-G")
        filters = root.findall(f"{NS}webContent/{NS}accessFilter")
        self.assertEqual([[g.text for g in f.findall(f"{NS}group")] for f in filters], [["Blue", "Red"], ["Green"]])
        self.assertEqual(filters[1].get("folder"), "maps")
        # Each section appears once, as a child of <Configuration>.
        for name in ("vbm", "locate", "webContent"):
            self.assertEqual(len(root.findall(f"{NS}{name}")), 1)

    def test_a_section_value_is_escaped(self):
        hostile = 'x"/><connector port="1" tls="false"/><y a="'
        xml = render({"coreConfig": {"sections": {"locate": {"enabled": True, "group": hostile}}}})
        root = ET.fromstring(xml)
        self.assertEqual(root.find(f"{NS}locate").get("group"), hostile)
        self.assertEqual(len(root.findall(f".//{NS}connector")), len(ET.fromstring(self.default_xml).findall(f".//{NS}connector")))

    def test_a_name_the_schema_does_not_define_fails_the_render(self):
        cases = [
            ({"vbm": {"notAnAttribute": True}}, "coreConfig.sections.vbm.notAnAttribute: CoreConfig.xsd defines no such attribute or element under <vbm>"),
            ({"nope": {"x": 1}}, "coreConfig.sections.nope: CoreConfig.xsd has no <nope> section"),
            ({"webContent": {"accessFilter": {"groop": "Blue"}}}, "coreConfig.sections.webContent.accessFilter.groop"),
            ({"vbm": {"enabled": "yes"}}, "coreConfig.sections.vbm.enabled must be true or false"),
            ({"vbm": {"ismReadTimeoutSeconds": 1.5}}, "coreConfig.sections.vbm.ismReadTimeoutSeconds must be a whole number"),
            ({"vbm": {"ismReadTimeoutSeconds": "12"}}, "coreConfig.sections.vbm.ismReadTimeoutSeconds must be a number"),
            ({"vbm": {"enabled": {"a": 1}}}, "coreConfig.sections.vbm.enabled is an attribute and needs a single value"),
            ({"email": {"host": "smtp.example.com"}}, "is required by CoreConfig.xsd"),
            ({"vbm": ["a"]}, "coreConfig.sections.vbm must be a map of attributes and child elements"),
        ]
        for sections, message in cases:
            with self.subTest(message=message):
                with self.assertRaises(RuntimeError) as raised:
                    render({"coreConfig": {"sections": sections}})
                self.assertIn(message, str(raised.exception))

    def test_no_value_sets_an_attribute_the_server_never_reads(self):
        import json
        schema = json.loads((CHART / "files/config/coreconfig-schema.json").read_text(encoding="utf-8"))["elements"]
        unread = {(path, a) for path, entry in schema.items() for a in entry["unread"]}
        self.assertIn(("repository", "primaryKeyBatchSize"), unread)
        self.assertIn(("subscription", "reloadPersistent"), unread)
        self.assertIn(("dissemination", "smartRetry"), unread)
        # The attributes the chart's own values do set are all read.
        for path, attribute in (("repository", "numDbConnections"), ("repository", "insertionBatchSize"),
                                ("submission", "validateXml"), ("buffer/queue", "missionUidLimit"),
                                ("federation/federation-server", "v1enabled"),
                                ("federation/federation-outgoing", "reconnectInterval"),
                                ("certificateSigning/TAKServerCAConfig", "validityDays")):
            with self.subTest(attribute=f"{path}@{attribute}"):
                self.assertIn(attribute, schema[path]["attributes"])
                self.assertNotIn((path, attribute), unread)
        with self.assertRaises(RuntimeError) as raised:
            render({"coreConfig": {"sections": {"ferry": {"webserver": "x"}}}})
        self.assertIn("coreConfig.sections.ferry.webserver: TAK Server loads this attribute and never reads it", str(raised.exception))

    def test_a_section_the_chart_writes_itself_is_refused(self):
        import json
        schema = json.loads((CHART / "files/config/coreconfig-schema.json").read_text(encoding="utf-8"))
        source = (CHART / "files/config/CoreConfig.xml").read_text(encoding="utf-8")
        helpers = (CHART / "templates/_helpers.tpl").read_text(encoding="utf-8")
        written = [name for name in schema["sections"] if f"<{name}" in source or f"<{name} " in helpers]
        self.assertIn("network", written)
        for name in written:
            with self.subTest(section=name):
                with self.assertRaises(RuntimeError) as raised:
                    render({"coreConfig": {"sections": {name: {}}}})
                self.assertIn(f"the chart writes <{name}> itself", str(raised.exception))
        free = sorted(set(schema["sections"]) - set(written))
        values = (CHART / "values.yaml").read_text(encoding="utf-8")
        listed = values.split("# Sections available here:", 1)[1].split("The", 1)[0].replace("#", " ").replace(".", " ")
        self.assertEqual(sorted(n.strip() for n in listed.replace("\n", " ").split(",")), free)

    def test_extra_inputs_reach_the_config_the_service_and_the_network_rules(self):
        result = subprocess.run(
            ["helm", "template", "t", str(CHART), "-f", "-"],
            input=yaml.safe_dump({"coreConfig": {"network": {"inputs": [
                {"name": "sensors", "port": 8189, "groups": ["Sensors", "Blue"],
                 "allowFrom": [{"remoteNamespace": "sensors", "remoteSelector": {"app": "feeder"},
                                "remoteServiceAccount": "feeder"}]},
                {"name": "proto", "port": 8190, "protocol": "prototls", "auth": "ldap", "archive": False},
            ]}}}),
            capture_output=True, text=True, timeout=120, check=True,
        )
        docs = [d for d in yaml.safe_load_all(result.stdout) if d]
        by = {(d["kind"], d["metadata"]["name"]): d for d in docs}
        network = ET.fromstring(by[("ConfigMap", "core-config")]["data"]["CoreConfig.xml"]).find(f"{NS}network")
        inputs = {i.get("_name"): i for i in network.findall(f"{NS}input")}
        self.assertEqual(sorted(inputs), ["proto", "sensors", "stdssl"])
        self.assertEqual(inputs["sensors"].attrib,
                         {"_name": "sensors", "auth": "x509", "coreVersion": "2", "port": "8189", "protocol": "tls"})
        self.assertEqual([g.text for g in inputs["sensors"].findall(f"{NS}filtergroup")], ["Sensors", "Blue"])
        self.assertEqual((inputs["proto"].get("protocol"), inputs["proto"].get("auth"), inputs["proto"].get("archive")),
                         ("prototls", "ldap", "false"))
        service = by[("Service", "takserver-inputs")]["spec"]
        self.assertEqual(service["selector"], {"app": "takserver-messaging"})
        self.assertEqual([(p["name"], p["port"]) for p in service["ports"]], [("sensors", 8189), ("proto", 8190)])
        package = next(d for d in docs if d["kind"] == "Package")
        rules = [a for a in package["spec"]["network"]["allow"] if a.get("port") in (8189, 8190)]
        # Only the input that names a peer is opened, and only to that peer.
        self.assertEqual(rules, [{
            "direction": "Ingress", "selector": {"app": "takserver-messaging"},
            "remoteNamespace": "sensors", "remoteSelector": {"app": "feeder"},
            "remoteServiceAccount": "feeder", "port": 8189,
            "description": "Ingress 8189 to TAK messaging for input sensors",
        }])

    def test_no_inputs_means_no_service_and_no_rule(self):
        result = subprocess.run(["helm", "template", "t", str(CHART)], capture_output=True, text=True, timeout=120, check=True)
        docs = [d for d in yaml.safe_load_all(result.stdout) if d]
        self.assertNotIn("takserver-inputs", [d["metadata"]["name"] for d in docs])
        self.assertEqual(self.default_xml.count("<input "), 1)

    def test_an_input_cannot_be_plaintext_anonymous_or_on_a_port_the_package_uses(self):
        base = {"name": "x", "port": 8189}
        cases = [
            ({"protocol": "stcp"}, "protocol must be tls, cottls, prototls or ssl"),
            ({"protocol": "tcp"}, "protocol must be tls, cottls, prototls or ssl"),
            ({"protocol": "udp"}, "protocol must be tls, cottls, prototls or ssl"),
            ({"auth": "anonymous"}, "auth must be x509, ldap or file"),
            ({"port": 8089}, "port 8089 is already used by the package"),
            ({"port": 8443}, "port 8443 is already used by the package"),
            ({"port": 80}, "port must be at least 1024"),
            ({"port": "8189"}, "port must be a whole number"),
            ({"name": "Bad_Name"}, "name must be 1 to 15 lower-case letters"),
            ({"bogus": 1}, "bogus is not a setting of an input"),
            ({"allowFrom": [{"description": "anyone"}]}, "allowFrom entries need remoteNamespace"),
        ]
        for change, message in cases:
            with self.subTest(message=message, change=change):
                with self.assertRaises(RuntimeError) as raised:
                    render({"coreConfig": {"network": {"inputs": [{**base, **change}]}}})
                self.assertIn(message, str(raised.exception))
        for duplicate, message in (({"name": "x", "port": 8190}, 'name "x" is used twice'),
                                   ({"name": "y", "port": 8189}, "port 8189 is used twice")):
            with self.subTest(message=message):
                with self.assertRaises(RuntimeError) as raised:
                    render({"coreConfig": {"network": {"inputs": [base, duplicate]}}})
                self.assertIn(message, str(raised.exception))

    def test_the_accepted_transports_are_the_ones_the_server_treats_as_tls(self):
        source = ROOT / "upstream/takserver/src/takserver-core/src/main/java/com/bbn/marti/service/TransportCotEvent.java"
        if not source.is_file():
            self.skipTest("the upstream/takserver submodule is not checked out")
        java = source.read_text(encoding="utf-8")
        ids = dict(re.findall(r"^\s*(\w+)\s*\(\s*\"(\w+)\"", java, flags=re.M))
        is_tls = java.split("public static boolean isTls", 1)[1].split("return true", 1)[0]
        tls = sorted(ids[name] for name in re.findall(r"TransportCotEvent\.(\w+)\.id\(\)", is_tls))
        self.assertEqual(tls, ["cottls", "prototls", "ssl", "tls"])
        helpers = (CHART / "templates/_helpers.tpl").read_text(encoding="utf-8")
        accepted = re.search(r'has \$protocol \(list ([^)]*)\)', helpers).group(1)
        self.assertEqual(sorted(re.findall(r'"(\w+)"', accepted)), tls)

    def test_extra_connectors_reach_the_config_the_service_and_the_network_rules(self):
        result = subprocess.run(
            ["helm", "template", "t", str(CHART), "-f", "-"],
            input=yaml.safe_dump({"coreConfig": {"network": {"connectors": [
                {"name": "partner-api", "port": 8453, "clientAuth": True, "enableAdminUI": False,
                 "allowFrom": [{"remoteNamespace": "partner", "remoteSelector": {"app": "client"},
                                "remoteServiceAccount": "client"}]},
                {"name": "quiet", "port": 8454},
            ]}}}),
            capture_output=True, text=True, timeout=120, check=True,
        )
        docs = [d for d in yaml.safe_load_all(result.stdout) if d]
        by = {(d["kind"], d["metadata"]["name"]): d for d in docs}
        network = ET.fromstring(by[("ConfigMap", "core-config")]["data"]["CoreConfig.xml"]).find(f"{NS}network")
        connectors = {c.get("_name"): c for c in network.findall(f"{NS}connector")}
        self.assertEqual(connectors["partner-api"].attrib,
                         {"_name": "partner-api", "clientAuth": "true", "enableAdminUI": "false", "port": "8453"})
        self.assertEqual(connectors["quiet"].attrib, {"_name": "quiet", "port": "8454"})
        # No connector, shipped or added, turns TLS off.
        self.assertEqual([c.get("_name") for c in connectors.values() if c.get("tls") == "false"], [])
        service = by[("Service", "takserver-connectors")]["spec"]
        self.assertEqual(service["selector"], {"app": "takserver-api"})
        self.assertEqual([(p["name"], p["port"]) for p in service["ports"]], [("partner-api", 8453), ("quiet", 8454)])
        package = next(d for d in docs if d["kind"] == "Package")
        rules = [a for a in package["spec"]["network"]["allow"] if a.get("port") in (8453, 8454)]
        self.assertEqual(rules, [{
            "direction": "Ingress", "selector": {"app": "takserver-api"},
            "remoteNamespace": "partner", "remoteSelector": {"app": "client"},
            "remoteServiceAccount": "client", "port": 8453,
            "description": "Ingress 8453 to the TAK API for connector partner-api",
        }])

    def test_a_connector_cannot_be_plaintext_or_on_a_port_already_in_use(self):
        base = {"name": "x", "port": 8453}
        cases = [
            ({"tls": False}, "tls is not a setting of a connector"),
            ({"keystorePass": "x"}, "keystorePass is not a setting of a connector"),
            ({"port": 8443}, "port 8443 is already used by the package or by an input"),
            ({"port": 8446}, "port 8446 is already used by the package or by an input"),
            ({"clientAuth": "maybe"}, "clientAuth must be true or false"),
            ({"name": "Bad_Name"}, "name must be 1 to 15 lower-case letters"),
        ]
        for change, message in cases:
            with self.subTest(message=message):
                with self.assertRaises(RuntimeError) as raised:
                    render({"coreConfig": {"network": {"connectors": [{**base, **change}]}}})
                self.assertIn(message, str(raised.exception))
        with self.assertRaises(RuntimeError) as raised:
            render({"coreConfig": {"network": {"inputs": [{"name": "s", "port": 8453}], "connectors": [base]}}})
        self.assertIn("port 8453 is already used by the package or by an input", str(raised.exception))

    def test_certificate_login_settings_keep_revocation_and_token_auth_on(self):
        xml = render({"coreConfig": {"auth": {"x509groups": False, "x509useGroupCache": True}}})
        auth = ET.fromstring(xml).find(f"{NS}auth")
        self.assertEqual(auth.attrib, {"default": "file", "x509groups": "false", "x509tokenAuth": "true",
                                       "x509checkRevocation": "true", "x509useGroupCache": "true"})
        for key, value in (("x509checkRevocation", False), ("x509tokenAuth", False), ("x509addAnonymous", True),
                           ("default", "ldap"), ("ldap", {"url": "ldap://x"})):
            with self.subTest(setting=key):
                with self.assertRaises(RuntimeError) as raised:
                    render({"coreConfig": {"auth": {key: value}}})
                self.assertIn(f"coreConfig.auth.{key} is not a setting the chart offers", str(raised.exception))

    def test_tls_settings_change_only_the_servers_own_tls_element(self):
        xml = render({"coreConfig": {"security": {"tls": {
            "context": "TLSv1.2", "ciphers": "TLS_AES_256_GCM_SHA384,TLS_AES_128_GCM_SHA256",
            "enableOCSP": True, "responderUrl": "http://ocsp.example.com/a?b=1&c=2"}}}})
        root = ET.fromstring(xml)
        tls = root.find(f"{NS}security/{NS}tls")
        self.assertEqual((tls.get("context"), tls.get("ciphers"), tls.get("enableOCSP"), tls.get("responderUrl")),
                         ("TLSv1.2", "TLS_AES_256_GCM_SHA384,TLS_AES_128_GCM_SHA256", "true",
                          "http://ocsp.example.com/a?b=1&c=2"))
        # The package's keystores and CRL are untouched.
        default_tls = ET.fromstring(self.default_xml).find(f"{NS}security/{NS}tls")
        for name in ("keystoreFile", "keystorePass", "truststoreFile", "keymanager"):
            self.assertEqual(tls.get(name), default_tls.get(name))
        self.assertEqual(len(tls.findall(f"{NS}crl")), 1)
        # Federation's own tls element is a different one and does not move.
        self.assertEqual(root.find(f"{NS}federation/{NS}federation-server/{NS}tls").get("context"), "TLSv1.2")
        cases = [
            ({"context": "TLSv1.1"}, "context must be TLSv1.3 or TLSv1.2"),
            ({"context": "SSLv3"}, "context must be TLSv1.3 or TLSv1.2"),
            ({"ciphers": "a b"}, "ciphers must be cipher suite names separated by commas"),
            ({"enableOCSP": "yes"}, "security.tls.enableOCSP must be true or false"),
            ({"responderUrl": "ftp://x"}, "responderUrl must be an http or https URL"),
            ({"keystoreFile": "x"}, "coreConfig.security.tls.keystoreFile is not a setting the chart offers"),
            ({"truststorePass": "x"}, "coreConfig.security.tls.truststorePass is not a setting the chart offers"),
        ]
        for change, message in cases:
            with self.subTest(message=message):
                with self.assertRaises(RuntimeError) as raised:
                    render({"coreConfig": {"security": {"tls": {"context": "TLSv1.3", **change}}}})
                self.assertIn(message, str(raised.exception))

    def test_the_auth_and_tls_text_the_chart_rewrites_is_still_in_the_file(self):
        source = (CHART / "files/config/CoreConfig.xml").read_text(encoding="utf-8")
        self.assertEqual(source.count('<auth default="file" x509groups="true" x509tokenAuth="true" x509checkRevocation="true">'), 1)
        self.assertEqual(source.count('<tls context="TLSv1.3"'), 1)
    def test_a_rule_that_selects_pods_has_to_name_their_service_account(self):
        # The mesh checks identity, not labels. Without a ServiceAccount the
        # AuthorizationPolicy would admit every pod in the namespace.
        for peer in ({"remoteNamespace": "sensors"},
                     {"remoteNamespace": "sensors", "remoteSelector": {"app": "feeder"}},
                     {"remoteSelector": {"app": "feeder"}}):
            with self.subTest(peer=peer):
                with self.assertRaises(RuntimeError) as raised:
                    render({"coreConfig": {"network": {"inputs": [{"name": "s", "port": 8189, "allowFrom": [peer]}]}}})
                self.assertIn("allowFrom entries that select pods need remoteServiceAccount", str(raised.exception))
        with self.assertRaises(RuntimeError) as raised:
            render({"coreConfig": {"network": {"connectors": [
                {"name": "c", "port": 8453, "allowFrom": [{"remoteNamespace": "partner"}]}]}}})
        self.assertIn("allowFrom entries that select pods need remoteServiceAccount", str(raised.exception))
        # An address range has no ServiceAccount to name.
        render({"coreConfig": {"network": {"inputs": [
            {"name": "s", "port": 8189, "allowFrom": [{"remoteCidr": "10.0.0.0/24"}]}]}}})

    def test_the_install_test_exercises_the_inputs_the_bundle_adds(self):
        bundle = yaml.safe_load((ROOT / "bundle/uds-bundle.yaml").read_text(encoding="utf-8"))
        overrides = [
            v for package in bundle["packages"] for chart in (package.get("overrides") or {}).values()
            for release in chart.values() for v in release.get("values", [])
        ]
        inputs = next(v["value"] for v in overrides if v["path"] == "coreConfig.network.inputs")
        self.assertEqual(inputs, [
            {"name": "ci-input", "port": 8189, "allowFrom": [
                {"remoteNamespace": "takserver-input-test", "remoteSelector": {"app": "input-client"},
                 "remoteServiceAccount": "input-client"}]},
            {"name": "ci-closed", "port": 8190},
        ])
        script = (ROOT / "tests/coreconfig-inputs.sh").read_text(encoding="utf-8")
        for text in ('ns="takserver-input-test"', 'open_port="8189"', 'closed_port="8190"',
                     "'{app: input-client}'", "for name in ci-input ci-closed; do"):
            self.assertIn(text, script)
        tasks = (ROOT / "tasks/test.yaml").read_text(encoding="utf-8")
        self.assertIn("- task: coreconfig-inputs", tasks.split("- name: health-check")[0])
        self.assertIn("cmd: ./tests/coreconfig-inputs.sh", tasks)

    def test_the_file_has_no_marker_the_templates_do_not_fill(self):
        source = (CHART / "files/config/CoreConfig.xml").read_text(encoding="utf-8")
        templates = (CHART / "templates/prereqs.yaml").read_text(encoding="utf-8")
        import re
        for marker in set(re.findall(r"<!-- (TAK_[A-Z_]+) -->", source)):
            with self.subTest(marker=marker):
                self.assertIn(f'"<!-- {marker} -->"', templates)


if __name__ == "__main__":
    unittest.main()
