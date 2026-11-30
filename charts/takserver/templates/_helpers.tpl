{{/*
Copyright 2026 uds-takserver authors
SPDX-License-Identifier: GPL-3.0-only
*/}}

{{/*
One openIdDiscoveryConfiguration. TAK picks an entry at random when more
than one is present, and authServer.issuer is a key file path, not a URL.
The secrets stay ${TAK_OIDC_CLIENT_SECRET} and ${TAK_KEYSTORE_PASS} so an
init container can envsubst them from Secrets takserver-sso and
takserver-keystore. envsubst does not treat the group regex as a variable.
groupprefix is stored lowercased (OAuthAuthenticator) and
LdapAuthenticator.applyGroupPrefixFilter lowercases the claim before
startsWith, so /tak/ matches /TAK/... The regex is compiled
CASE_INSENSITIVE, so ^/TAK/(.+)$ captures the original segment.
*/}}
{{- define "takserver.oauth" -}}
<oauth oauthUseGroupCache="false" useTakServerLoginPage="false" usernameClaim="preferred_username" groupsClaim="groups" groupprefix="/tak/" groupNameExtractorRegex="^/TAK/(.+)$" readGroupSuffix="_READ" writeGroupSuffix="_WRITE" adminTokenClaimName="groups" adminTokenClaimValue="{{ .Values.sso.adminGroup }}">
            <openIdDiscoveryConfiguration name="UDS SSO" clientId="{{ .Values.sso.clientId }}" secret="${TAK_OIDC_CLIENT_SECRET}" redirectUri="https://takserver.{{ .Values.domain }}/login/redirect" configurationUri="https://sso.{{ .Values.domain }}/realms/uds/.well-known/openid-configuration" trustAllCerts="false"/>
        </oauth>
{{- end -}}

{{- define "takserver.redirectUri" -}}
https://takserver.{{ .Values.domain }}/login/redirect
{{- end -}}

{{/*
The 8447 browser connector. With backendTLS it serves TLS from its own
keystore, issued at deploy time for the in-cluster Service name, and the
tenant gateway verifies it. TAK reports any tls="false" connector as a
non-secure port, so the plaintext form is only for backendTLS.enabled=false.
*/}}
{{- define "takserver.webConnector" -}}
{{- if .Values.api.web.backendTLS.enabled -}}
		<connector port="{{ .Values.api.web.port }}" clientAuth="false" keystore="JKS" keystoreFile="certs/files/{{ .Values.api.web.backendTLS.keystore }}" keystorePass="${TAK_KEYSTORE_PASS}" enableAdminUI="true" enableWebtak="true" enableNonAdminUI="true" _name="web_https"/>
{{- else -}}
		<connector port="{{ .Values.api.web.port }}" tls="false" clientAuth="false" enableAdminUI="true" enableWebtak="true" enableNonAdminUI="true" _name="web_http"/>
{{- end -}}
{{- end -}}

{{/*
remoteServiceAccount line for an Ingress rule from a TAK workload, looked up
by its app label in workloadServiceAccounts. Fails the render for a client
with no entry, so a new flow cannot drop the identity check.
Usage: include "takserver.remoteServiceAccount" (list $ "takserver-api")
*/}}
{{- define "takserver.remoteServiceAccount" -}}
{{- $root := index . 0 -}}
{{- $app := index . 1 -}}
{{- $sa := index $root.Values.workloadServiceAccounts $app | default "" -}}
{{- if not $sa -}}
{{- fail (printf "workloadServiceAccounts has no entry for %s" $app) -}}
{{- end -}}
{{- if and (ne (include "takserver.identityPhase" $root) "shared") (has $app (list "takserver-api" "takserver-messaging" "takserver-config" "takserver-plugins")) -}}
{{- $sa = $app -}}
{{- end -}}
remoteServiceAccount: {{ $sa | quote }}
{{- end -}}

{{/*
"true" when the tak-health client-port checks are on, else empty. A Zarf
package value set with --set-values can arrive as the string "false",
which Helm treats as true, so compare the text.
*/}}
{{- define "takserver.healthEnabled" -}}
{{- if eq (toString .Values.health.enabled) "true" }}true{{ end }}
{{- end -}}

{{- define "takserver.identityPhase" -}}
{{- $phase := .Values.workloadIdentityPhase -}}
{{- if not (has $phase (list "shared" "transition" "strict" "rollback")) -}}
{{- fail "workloadIdentityPhase must be shared, transition, strict or rollback" -}}
{{- end -}}
{{- $phase -}}
{{- end -}}

{{/*
CoreConfig sections rendered from .Values.coreConfig. prereqs.yaml puts each
one where files/config/CoreConfig.xml has the matching TAK_* marker. With the
default values every section renders the text the file used to carry, so the
ConfigMap is unchanged for an install that sets none of them.

Every value goes through `html`, which escapes the five characters XML
reserves, so a value cannot close its attribute or add an element.
*/}}
{{/*
A whole number at or above .min, or the render fails with the value's path.
Helm's own int conversion turns "abc" into 0 and 2.9 into 2 without a word,
which would deploy a pool of zero connections from a typing mistake.
*/}}
{{- define "takserver.coreConfig.int" -}}
{{- $value := .value -}}
{{- if not (or (kindIs "int" $value) (kindIs "int64" $value) (kindIs "float64" $value)) -}}
{{- fail (printf "coreConfig.%s must be a whole number, got %q" .path (toString $value)) -}}
{{- end -}}
{{- if ne (float64 $value) (floor (float64 $value)) -}}
{{- fail (printf "coreConfig.%s must be a whole number, got %v" .path $value) -}}
{{- end -}}
{{- if lt (float64 $value) (float64 .min) -}}
{{- fail (printf "coreConfig.%s must be at least %d, got %v" .path (int .min) $value) -}}
{{- end -}}
{{- if and (hasKey . "max") (gt (float64 $value) (float64 .max)) -}}
{{- fail (printf "coreConfig.%s must be at most %d, got %v" .path (int .max) $value) -}}
{{- end -}}
{{- int64 $value -}}
{{- end -}}

{{/* true or false, or the render fails with the value's path. */}}
{{- define "takserver.coreConfig.bool" -}}
{{- if not (kindIs "bool" .value) -}}
{{- fail (printf "coreConfig.%s must be true or false, got %q" .path (toString .value)) -}}
{{- end -}}
{{- .value -}}
{{- end -}}

{{- define "takserver.coreConfig.submission" -}}
{{- with .Values.coreConfig.submission -}}
{{ "\t" }}<submission ignoreStaleMessages="{{ include "takserver.coreConfig.bool" (dict "path" "submission.ignoreStaleMessages" "value" .ignoreStaleMessages) }}" validateXml="{{ include "takserver.coreConfig.bool" (dict "path" "submission.validateXml" "value" .validateXml) }}"/>
{{- end -}}
{{- end -}}

{{- define "takserver.coreConfig.subscription" -}}
{{ "\t" }}<subscription reloadPersistent="false">
{{- end -}}

{{- define "takserver.coreConfig.repository" -}}
{{- with .Values.coreConfig.repository -}}
{{ "\t" }}<repository enable="true" numDbConnections="{{ include "takserver.coreConfig.int" (dict "path" "repository.numDbConnections" "value" .numDbConnections "min" 1) }}" primaryKeyBatchSize="500" insertionBatchSize="{{ include "takserver.coreConfig.int" (dict "path" "repository.insertionBatchSize" "value" .insertionBatchSize "min" 1) }}">
{{- end -}}
{{- end -}}

{{/*
Some attributes in the file stay as fixed text and are not values, because
TAK Server 5.7-RELEASE-14 does nothing with them. They are kept so the
rendered file is unchanged.

  - <repeater> connectionPoolAutoSize and numDbConnections: the schema does
    not define them, so the loader drops them.
  - <repository> primaryKeyBatchSize, <subscription> reloadPersistent and
    <dissemination> smartRetry: the schema defines them and the loader keeps
    them, but no server code calls their getters.
*/}}
{{- define "takserver.coreConfig.repeater" -}}
{{- with .Values.coreConfig.repeater -}}
{{ "\t" }}<repeater connectionPoolAutoSize="false" enable="{{ include "takserver.coreConfig.bool" (dict "path" "repeater.enabled" "value" .enabled) }}" numDbConnections="400" periodMillis="{{ include "takserver.coreConfig.int" (dict "path" "repeater.periodMillis" "value" .periodMillis "min" 1) }}" staleDelayMillis="{{ include "takserver.coreConfig.int" (dict "path" "repeater.staleDelayMillis" "value" .staleDelayMillis "min" 1) }}">
{{- end -}}
{{- end -}}

{{- define "takserver.coreConfig.dissemination" -}}
{{- with .Values.coreConfig.dissemination -}}
{{ "\t" }}<dissemination smartRetry="false" enabled="{{ include "takserver.coreConfig.bool" (dict "path" "dissemination.enabled" "value" .enabled) }}"/>
{{- end -}}
{{- end -}}

{{- define "takserver.coreConfig.buffer" -}}
{{- with .Values.coreConfig.buffer -}}
{{ "\t\t" }}<latestSA enable="{{ include "takserver.coreConfig.bool" (dict "path" "buffer.latestSA" "value" .latestSA) }}" />
{{ "\t\t" }}<queue missionUidLimit="{{ include "takserver.coreConfig.int" (dict "path" "buffer.missionUidLimit" "value" .missionUidLimit "min" 1) }}" missionContentLimit="{{ include "takserver.coreConfig.int" (dict "path" "buffer.missionContentLimit" "value" .missionContentLimit "min" 1) }}" />
{{- end -}}
{{- end -}}

{{/*
Subject name entries the server stamps on certificates it signs at
enrollment. They must match the CA subject (certs.organization and
certs.organizationalUnit), so they default to the values this chart has
always written.
*/}}
{{- define "takserver.coreConfig.nameEntries" -}}
{{- range $index, $entry := .Values.coreConfig.certificateSigning.nameEntries -}}
{{- if $index }}{{ "\n" }}{{ end -}}
{{ "\t\t\t\t" }}<nameEntry name="{{ $entry.name | toString | html }}" value="{{ $entry.value | toString | html }}"/>
{{- end -}}
{{- end -}}

{{- define "takserver.coreConfig.validityDays" -}}
{{ "\t\t\t" }}validityDays="{{ include "takserver.coreConfig.int" (dict "path" "certificateSigning.validityDays" "value" .Values.coreConfig.certificateSigning.validityDays "min" 1) }}"
{{- end -}}

{{- define "takserver.coreConfig.federation" -}}
{{- with .Values.coreConfig.federation -}}
{{ "\t" }}<federation allowFederatedDelete="{{ include "takserver.coreConfig.bool" (dict "path" "federation.allowFederatedDelete" "value" .allowFederatedDelete) }}" allowMissionFederation="{{ include "takserver.coreConfig.bool" (dict "path" "federation.allowMissionFederation" "value" .allowMissionFederation) }}" enableFederation="{{ include "takserver.coreConfig.bool" (dict "path" "federation.enabled" "value" .enabled) }}">
{{- end -}}
{{- end -}}

{{/*
The listener ports stay 9000 and 9001: the Services and network policies name
them. Only whether each protocol is served is a value.
*/}}
{{- define "takserver.coreConfig.federationServer" -}}
{{- with .Values.coreConfig.federation -}}
{{ "\t" }}  <federation-server port="9000" v1enabled="{{ include "takserver.coreConfig.bool" (dict "path" "federation.v1Enabled" "value" .v1Enabled) }}" v2port="9001" v2enabled="{{ include "takserver.coreConfig.bool" (dict "path" "federation.v2Enabled" "value" .v2Enabled) }}">
{{- end -}}
{{- end -}}

{{/*
Outgoing connections and trusted federate CAs. CoreConfig.xsd orders the
children of <federation> as federation-server, federation-outgoing,
fileFilter, federateCA, so an empty fileFilter is written before the first
federateCA. A fingerprint is the CA certificate's SHA-256 in the form
`openssl x509 -fingerprint -sha256` prints.
*/}}
{{- define "takserver.coreConfig.federationPeers" -}}
{{- with .Values.coreConfig.federation -}}
{{- range .outgoing }}
{{- if not (and .name .address .port) }}{{ fail "coreConfig.federation.outgoing entries need name, address and port" }}{{ end }}
{{ "\t" }}  <federation-outgoing displayName="{{ .name | toString | html }}" address="{{ .address | toString | html }}" port="{{ include "takserver.coreConfig.int" (dict "path" "federation.outgoing[].port" "value" .port "min" 1 "max" 65535) }}" enabled="{{ if hasKey . "enabled" }}{{ include "takserver.coreConfig.bool" (dict "path" "federation.outgoing[].enabled" "value" .enabled) }}{{ else }}true{{ end }}" protocolVersion="{{ include "takserver.coreConfig.int" (dict "path" "federation.outgoing[].protocolVersion" "value" (default 2 .protocolVersion) "min" 1 "max" 2) }}" reconnectInterval="{{ include "takserver.coreConfig.int" (dict "path" "federation.outgoing[].reconnectInterval" "value" (default 30 .reconnectInterval) "min" 1) }}"/>
{{- end }}
{{- if .federateCAs }}
{{ "\t" }}  <fileFilter/>
{{- end }}
{{- range .federateCAs }}
{{- if not (regexMatch "^([0-9A-F]{2}:){31}[0-9A-F]{2}$" (toString .fingerprint)) }}{{ fail "coreConfig.federation.federateCAs fingerprint must be an upper-case, colon-separated SHA-256" }}{{ end }}
{{ "\t" }}  <federateCA fingerprint="{{ .fingerprint }}" maxHops="{{ include "takserver.coreConfig.int" (dict "path" "federation.federateCAs[].maxHops" "value" (default -1 .maxHops) "min" -1) }}">
{{- range .inboundGroups }}
{{ "\t" }}    <inboundGroup>{{ . | toString | html }}</inboundGroup>
{{- end }}
{{- range .outboundGroups }}
{{ "\t" }}    <outboundGroup>{{ . | toString | html }}</outboundGroup>
{{- end }}
{{ "\t" }}  </federateCA>
{{- end }}
{{- if or .outgoing .federateCAs }}{{ "\n" }}{{ end }}
{{- end -}}
{{- end -}}

{{/*
One CoreConfig element from a values map, for coreConfig.sections.

  .name    element name            .path    its path in coreconfig-schema.json
  .node    the values for it       .schema  that file, parsed
  .indent  leading whitespace

In the map, a key the schema lists as an attribute becomes an attribute, a
key it lists as a child element becomes that element (a list gives one per
item), and `_text` is the element's text. Any other key fails the render with
its path: TAK Server drops names its schema does not define, so a typing
mistake would otherwise install and do nothing. An attribute the schema
defines but no server code reads fails too. Attribute values are checked
against the schema's type and XML-escaped.
*/}}
{{- define "takserver.coreConfig.element" -}}
{{- $entry := index .schema.elements .path -}}
{{- if not $entry }}{{ fail (printf "coreConfig.sections: CoreConfig.xsd has no element %s" .path) }}{{ end -}}
{{- $where := printf "coreConfig.sections.%s" (replace "/" "." .path) -}}
{{- if not (kindIs "map" .node) -}}
{{- if or (kindIs "slice" .node) (not $entry.text) }}{{ fail (printf "%s must be a map of attributes and child elements" $where) }}{{ end -}}
{{ .indent }}<{{ .name }}>{{ .node | toString | html }}</{{ .name }}>
{{- else -}}
{{- $attributes := "" -}}
{{- $children := list -}}
{{- $text := "" -}}
{{- range $key := keys .node | sortAlpha -}}
{{- $value := index $.node $key -}}
{{- if eq $key "_text" -}}
{{- if not $entry.text }}{{ fail (printf "%s._text: this element carries no text" $where) }}{{ end -}}
{{- $text = $value | toString | html -}}
{{- else if hasKey $entry.attributes $key -}}
{{- if has $key $entry.unread }}{{ fail (printf "%s.%s: TAK Server loads this attribute and never reads it, so setting it does nothing" $where $key) }}{{ end -}}
{{- $type := index $entry.attributes $key -}}
{{- if or (kindIs "map" $value) (kindIs "slice" $value) (kindIs "invalid" $value) }}{{ fail (printf "%s.%s is an attribute and needs a single value" $where $key) }}{{ end -}}
{{- if eq $type "boolean" -}}
{{- if not (kindIs "bool" $value) }}{{ fail (printf "%s.%s must be true or false, got %q" $where $key (toString $value)) }}{{ end -}}
{{- else if or (eq $type "integer") (eq $type "number") -}}
{{- if not (or (kindIs "int" $value) (kindIs "int64" $value) (kindIs "float64" $value)) }}{{ fail (printf "%s.%s must be a number, got %q" $where $key (toString $value)) }}{{ end -}}
{{- if and (eq $type "integer") (ne (float64 $value) (floor (float64 $value))) }}{{ fail (printf "%s.%s must be a whole number, got %v" $where $key $value) }}{{ end -}}
{{- if eq $type "integer" }}{{ $value = int64 $value }}{{ end -}}
{{- end -}}
{{- $attributes = printf "%s %s=\"%s\"" $attributes $key ($value | toString | html) -}}
{{- else if hasKey $entry.children $key -}}
{{- $items := $value -}}
{{- if not (kindIs "slice" $value) }}{{ $items = list $value }}{{ end -}}
{{- if and (gt (len $items) 1) (not (index $entry.children $key)) }}{{ fail (printf "%s.%s may appear only once" $where $key) }}{{ end -}}
{{- range $item := $items -}}
{{- $children = append $children (include "takserver.coreConfig.element" (dict "name" $key "path" (printf "%s/%s" $.path $key) "node" $item "schema" $.schema "indent" (printf "%s\t" $.indent))) -}}
{{- end -}}
{{- else -}}
{{- fail (printf "%s.%s: CoreConfig.xsd defines no such attribute or element under <%s>" $where $key $.name) -}}
{{- end -}}
{{- end -}}
{{- range $name := $entry.required -}}
{{- if not (hasKey $.node $name) }}{{ fail (printf "%s.%s is required by CoreConfig.xsd" $where $name) }}{{ end -}}
{{- end -}}
{{- if and (not $children) (not $text) -}}
{{ .indent }}<{{ .name }}{{ $attributes }}/>
{{- else if not $children -}}
{{ .indent }}<{{ .name }}{{ $attributes }}>{{ $text }}</{{ .name }}>
{{- else -}}
{{ .indent }}<{{ .name }}{{ $attributes }}>{{ $text }}
{{ join "\n" $children }}
{{ .indent }}</{{ .name }}>
{{- end -}}
{{- end -}}
{{- end -}}

{{/*
The sections of CoreConfig this chart does not otherwise write, from
coreConfig.sections. A section the chart already writes is refused here: its
content is tied to the package's Services, keystores, database and message
bus, and has its own values.
*/}}
{{- define "takserver.coreConfig.sections" -}}
{{- $schema := .Files.Get "files/config/coreconfig-schema.json" | fromJson -}}
{{- $managed := list "network" "auth" "submission" "subscription" "repository" "repeater" "filter" "buffer" "dissemination" "certificateSigning" "security" "federation" "cluster" -}}
{{- $rendered := list -}}
{{- range $name := keys .Values.coreConfig.sections | sortAlpha -}}
{{- if has $name $managed }}{{ fail (printf "coreConfig.sections.%s: the chart writes <%s> itself; use its own values" $name $name) }}{{ end -}}
{{- if not (has $name $schema.sections) }}{{ fail (printf "coreConfig.sections.%s: CoreConfig.xsd has no <%s> section" $name $name) }}{{ end -}}
{{- $rendered = append $rendered (include "takserver.coreConfig.element" (dict "name" $name "path" $name "node" (index $.Values.coreConfig.sections $name) "schema" $schema "indent" "\t")) -}}
{{- end -}}
{{- if $rendered }}{{ join "\n" $rendered }}{{ "\n" }}{{ end -}}
{{- end -}}

{{/*
Extra streaming inputs from coreConfig.network.inputs, checked and returned
as a JSON list for the templates that need them: the CoreConfig lines, the
Service and the network rules.

Only the transports TAK Server treats as TLS are accepted (tls, cottls,
prototls and ssl: TransportCotEvent.isTls), and anonymous authentication is refused,
so an extra input cannot be a plaintext or unauthenticated way in. A port the
package already uses is refused.
*/}}
{{- define "takserver.inputs" -}}
{{- $reserved := list 8080 8089 8443 8444 8446 9000 9001 (int .Values.api.web.port) (int .Values.quic.port) -}}
{{- $names := dict -}}
{{- $ports := dict -}}
{{- $out := list -}}
{{- range $index, $input := .Values.coreConfig.network.inputs -}}
{{- $where := printf "coreConfig.network.inputs[%d]" $index -}}
{{- if not (kindIs "map" $input) }}{{ fail (printf "%s must be a map" $where) }}{{ end -}}
{{- range $key := keys $input -}}
{{- if not (has $key (list "name" "port" "protocol" "auth" "groups" "archive" "allowFrom")) }}{{ fail (printf "%s.%s is not a setting of an input" $where $key) }}{{ end -}}
{{- end -}}
{{- $name := toString (default "" $input.name) -}}
{{- if not (regexMatch "^[a-z]([a-z0-9-]{0,13}[a-z0-9])?$" $name) }}{{ fail (printf "%s.name must be 1 to 15 lower-case letters, digits or hyphens, starting with a letter; it also names the Service port" $where) }}{{ end -}}
{{- if hasKey $names $name }}{{ fail (printf "%s.name %q is used twice" $where $name) }}{{ end -}}
{{- $_ := set $names $name true -}}
{{- $port := include "takserver.coreConfig.int" (dict "path" (printf "network.inputs[%d].port" $index) "value" $input.port "min" 1024 "max" 65535) | int -}}
{{- if has $port $reserved }}{{ fail (printf "%s.port %d is already used by the package" $where $port) }}{{ end -}}
{{- if hasKey $ports (toString $port) }}{{ fail (printf "%s.port %d is used twice" $where $port) }}{{ end -}}
{{- $_ := set $ports (toString $port) true -}}
{{- $protocol := toString (default "tls" $input.protocol) -}}
{{- if not (has $protocol (list "tls" "cottls" "prototls" "ssl")) }}{{ fail (printf "%s.protocol must be tls, cottls, prototls or ssl; %q is not a TLS transport" $where $protocol) }}{{ end -}}
{{- $auth := toString (default "x509" $input.auth) -}}
{{- if not (has $auth (list "x509" "ldap" "file")) }}{{ fail (printf "%s.auth must be x509, ldap or file; %q is not allowed" $where $auth) }}{{ end -}}
{{- $groups := default (list) $input.groups -}}
{{- if not (kindIs "slice" $groups) }}{{ fail (printf "%s.groups must be a list of group names" $where) }}{{ end -}}
{{- $allowFrom := default (list) $input.allowFrom -}}
{{- if not (kindIs "slice" $allowFrom) }}{{ fail (printf "%s.allowFrom must be a list" $where) }}{{ end -}}
{{- range $allowFrom -}}
{{- if not (and (kindIs "map" .) (or .remoteNamespace .remoteSelector .remoteGenerated .remoteCidr)) }}{{ fail (printf "%s.allowFrom entries need remoteNamespace, remoteSelector, remoteGenerated or remoteCidr" $where) }}{{ end -}}
{{- /* A rule between pods has to name the client's ServiceAccount. In ambient
mode the mesh checks identity, not pod labels: without one the
AuthorizationPolicy admits the whole namespace and only the NetworkPolicy
looks at the labels. */ -}}
{{- if and (or .remoteNamespace .remoteSelector) (not .remoteServiceAccount) }}{{ fail (printf "%s.allowFrom entries that select pods need remoteServiceAccount, the ServiceAccount those pods run as" $where) }}{{ end -}}
{{- end -}}
{{- $node := dict "_name" $name "protocol" $protocol "port" $port "auth" $auth "coreVersion" 2 -}}
{{- if hasKey $input "archive" }}{{ $_ := set $node "archive" $input.archive }}{{ end -}}
{{- if $groups }}{{ $_ := set $node "filtergroup" $groups }}{{ end -}}
{{- $out = append $out (dict "name" $name "port" $port "node" $node "allowFrom" $allowFrom) -}}
{{- end -}}
{{- dict "inputs" $out | toJson -}}
{{- end -}}

{{- define "takserver.coreConfig.inputs" -}}
{{- $schema := .Files.Get "files/config/coreconfig-schema.json" | fromJson -}}
{{- range (include "takserver.inputs" . | fromJson).inputs }}
{{ include "takserver.coreConfig.element" (dict "name" "input" "path" "network/input" "node" .node "schema" $schema "indent" "\t\t") }}
{{- end -}}
{{- end -}}

{{/*
Extra web connectors from coreConfig.network.connectors, checked and returned
as JSON, like takserver.inputs. A connector is always TLS: `tls` is not a
setting, and the package's admission policy rejects a tls="false" connector
anyway. A port the package already uses is refused.
*/}}
{{- define "takserver.connectors" -}}
{{- $reserved := list 8080 8089 8443 8444 8446 9000 9001 (int .Values.api.web.port) (int .Values.quic.port) -}}
{{- range (include "takserver.inputs" . | fromJson).inputs }}{{ $reserved = append $reserved (int .port) }}{{ end -}}
{{- $names := dict -}}
{{- $ports := dict -}}
{{- $out := list -}}
{{- $flags := list "clientAuth" "enableAdminUI" "enableWebtak" "enableNonAdminUI" "useFederationTruststore" -}}
{{- range $index, $connector := .Values.coreConfig.network.connectors -}}
{{- $where := printf "coreConfig.network.connectors[%d]" $index -}}
{{- if not (kindIs "map" $connector) }}{{ fail (printf "%s must be a map" $where) }}{{ end -}}
{{- range $key := keys $connector -}}
{{- if not (has $key (concat (list "name" "port" "allowFrom") $flags)) }}{{ fail (printf "%s.%s is not a setting of a connector" $where $key) }}{{ end -}}
{{- end -}}
{{- $name := toString (default "" $connector.name) -}}
{{- if not (regexMatch "^[a-z]([a-z0-9-]{0,13}[a-z0-9])?$" $name) }}{{ fail (printf "%s.name must be 1 to 15 lower-case letters, digits or hyphens, starting with a letter; it also names the Service port" $where) }}{{ end -}}
{{- if hasKey $names $name }}{{ fail (printf "%s.name %q is used twice" $where $name) }}{{ end -}}
{{- $_ := set $names $name true -}}
{{- $port := include "takserver.coreConfig.int" (dict "path" (printf "network.connectors[%d].port" $index) "value" $connector.port "min" 1024 "max" 65535) | int -}}
{{- if has $port $reserved }}{{ fail (printf "%s.port %d is already used by the package or by an input" $where $port) }}{{ end -}}
{{- if hasKey $ports (toString $port) }}{{ fail (printf "%s.port %d is used twice" $where $port) }}{{ end -}}
{{- $_ := set $ports (toString $port) true -}}
{{- $node := dict "_name" $name "port" $port -}}
{{- range $flag := $flags -}}
{{- if hasKey $connector $flag -}}
{{- $_ := set $node $flag (include "takserver.coreConfig.bool" (dict "path" (printf "network.connectors[%d].%s" $index $flag) "value" (index $connector $flag)) | eq "true") -}}
{{- end -}}
{{- end -}}
{{- $allowFrom := default (list) $connector.allowFrom -}}
{{- if not (kindIs "slice" $allowFrom) }}{{ fail (printf "%s.allowFrom must be a list" $where) }}{{ end -}}
{{- range $allowFrom -}}
{{- if not (and (kindIs "map" .) (or .remoteNamespace .remoteSelector .remoteGenerated .remoteCidr)) }}{{ fail (printf "%s.allowFrom entries need remoteNamespace, remoteSelector, remoteGenerated or remoteCidr" $where) }}{{ end -}}
{{- if and (or .remoteNamespace .remoteSelector) (not .remoteServiceAccount) }}{{ fail (printf "%s.allowFrom entries that select pods need remoteServiceAccount, the ServiceAccount those pods run as" $where) }}{{ end -}}
{{- end -}}
{{- $out = append $out (dict "name" $name "port" $port "node" $node "allowFrom" $allowFrom) -}}
{{- end -}}
{{- dict "connectors" $out | toJson -}}
{{- end -}}

{{- define "takserver.coreConfig.connectors" -}}
{{- $schema := .Files.Get "files/config/coreconfig-schema.json" | fromJson -}}
{{- range (include "takserver.connectors" . | fromJson).connectors }}
{{ include "takserver.coreConfig.element" (dict "name" "connector" "path" "network/connector" "node" .node "schema" $schema "indent" "\t\t") }}
{{- end -}}
{{- end -}}

{{/*
The <auth> opening tag. `default`, x509tokenAuth and x509checkRevocation stay
as the package sets them: users sign in through Keycloak, enrollment depends
on token authentication, and revocation checking is what makes the CRL the
package maintains effective. The group settings for certificate logins are
values. LDAP is not offered: the package's sign-in is Keycloak, which can
federate an LDAP directory itself, and an LDAP bind password would need a
secret the pods are not given.
*/}}
{{- define "takserver.coreConfig.auth" -}}
{{- $auth := .Values.coreConfig.auth -}}
{{- $extra := "" -}}
{{- range $key := keys $auth | sortAlpha -}}
{{- if not (has $key (list "x509groups" "x509groupsDefaultRDN" "x509useGroupCache" "x509useGroupCacheDefaultActive" "x509useGroupCacheDefaultUpdatesActive" "x509useGroupCacheRequiresActiveGroup" "x509useGroupCacheRequiresExtKeyUsage" "x509assignAdminAllGroups")) }}{{ fail (printf "coreConfig.auth.%s is not a setting the chart offers" $key) }}{{ end -}}
{{- if ne $key "x509groups" -}}
{{- $extra = printf "%s %s=\"%s\"" $extra $key (include "takserver.coreConfig.bool" (dict "path" (printf "auth.%s" $key) "value" (index $auth $key))) -}}
{{- end -}}
{{- end -}}
<auth default="file" x509groups="{{ include "takserver.coreConfig.bool" (dict "path" "auth.x509groups" "value" $auth.x509groups) }}" x509tokenAuth="true" x509checkRevocation="true"{{ $extra }}>
{{- end -}}

{{/*
The start of the server's <tls> element: protocol, and optionally the cipher
list and OCSP. The keystores, truststore and CRL after it are the package's.
*/}}
{{- define "takserver.coreConfig.tls" -}}
{{- $tls := .Values.coreConfig.security.tls -}}
{{- range $key := keys $tls -}}
{{- if not (has $key (list "context" "ciphers" "enableOCSP" "responderUrl")) }}{{ fail (printf "coreConfig.security.tls.%s is not a setting the chart offers" $key) }}{{ end -}}
{{- end -}}
{{- if not (has (toString $tls.context) (list "TLSv1.3" "TLSv1.2")) }}{{ fail (printf "coreConfig.security.tls.context must be TLSv1.3 or TLSv1.2, got %q" (toString $tls.context)) }}{{ end -}}
<tls context="{{ $tls.context }}"
{{- with $tls.ciphers -}}
{{- if not (regexMatch "^[A-Z0-9_]+(,[A-Z0-9_]+)*$" (toString .)) }}{{ fail "coreConfig.security.tls.ciphers must be cipher suite names separated by commas, with no spaces" }}{{ end }} ciphers="{{ . }}"
{{- end -}}
{{- if hasKey $tls "enableOCSP" }} enableOCSP="{{ include "takserver.coreConfig.bool" (dict "path" "security.tls.enableOCSP" "value" $tls.enableOCSP) }}"{{ end -}}
{{- with $tls.responderUrl -}}
{{- if not (regexMatch "^https?://[^\\s\"<>]+$" (toString .)) }}{{ fail "coreConfig.security.tls.responderUrl must be an http or https URL" }}{{ end }} responderUrl="{{ . | toString | html }}"
{{- end -}}
{{- end -}}
