{{/*
Copyright 2026 uds-takserver authors
SPDX-License-Identifier: GPL-3.0-only
*/}}

{{/* A whole number at or above .min, or the render fails with the value's path. */}}
{{- define "fedhub.int" -}}
{{- $value := .value -}}
{{- if not (or (kindIs "int" $value) (kindIs "int64" $value) (kindIs "float64" $value)) -}}
{{- fail (printf "%s must be a whole number, got %q" .path (toString $value)) -}}
{{- end -}}
{{- if ne (float64 $value) (floor (float64 $value)) -}}
{{- fail (printf "%s must be a whole number, got %v" .path $value) -}}
{{- end -}}
{{- if lt (float64 $value) (float64 .min) -}}
{{- fail (printf "%s must be at least %d, got %v" .path (int .min) $value) -}}
{{- end -}}
{{- if and (hasKey . "max") (gt (float64 $value) (float64 .max)) -}}
{{- fail (printf "%s must be at most %d, got %v" .path (int .max) $value) -}}
{{- end -}}
{{- int64 $value -}}
{{- end -}}

{{/* true or false, or the render fails with the value's path. */}}
{{- define "fedhub.bool" -}}
{{- if not (kindIs "bool" .value) -}}
{{- fail (printf "%s must be true or false, got %q" .path (toString .value)) -}}
{{- end -}}
{{- .value -}}
{{- end -}}

{{/*
federation-hub-broker.yml. The keystore password stays ${FEDHUB_KEYSTORE_PASS}
here; the init container fills it in from the Secret. Mission federation
disruption is off, so the hub needs no MongoDB.
*/}}
{{- define "fedhub.brokerConfig" -}}
{{- if not (or .Values.federation.v1Enabled .Values.federation.v2Enabled) -}}
{{- fail "federation.v1Enabled and federation.v2Enabled cannot both be false" -}}
{{- end -}}
keystoreType: JKS
keystoreFile: /opt/tak/federation-hub/certs/files/takserver.jks
keystorePassword: "${FEDHUB_KEYSTORE_PASS}"
truststoreType: JKS
truststoreFile: /opt/tak/federation-hub/certs/files/fed-truststore.jks
truststorePassword: "${FEDHUB_KEYSTORE_PASS}"
keyManagerType: SunX509
caFile: /opt/tak/federation-hub/certs/files/ca.pem
v1Enabled: {{ include "fedhub.bool" (dict "path" "federation.v1Enabled" "value" .Values.federation.v1Enabled) }}
v1Port: 9101
useEpoll: true
context: TLSv1.2
allow128cipher: true
allowNonSuiteB: true
enableOCSP: false
tlsVersions:
  - TLSv1.2
  - TLSv1.3
v2Enabled: {{ include "fedhub.bool" (dict "path" "federation.v2Enabled" "value" .Values.federation.v2Enabled) }}
v2Port: 9102
maxMessageSizeBytes: {{ include "fedhub.int" (dict "path" "config.maxMessageSizeBytes" "value" .Values.config.maxMessageSizeBytes "min" 1024) }}
metricsLogIntervalSeconds: 5
clientTimeoutTime: {{ include "fedhub.int" (dict "path" "config.clientTimeoutSeconds" "value" .Values.config.clientTimeoutSeconds "min" 1) }}
clientRefreshTime: {{ include "fedhub.int" (dict "path" "config.clientRefreshSeconds" "value" .Values.config.clientRefreshSeconds "min" 1) }}
enableHealthCheck: true
useCaGroups: {{ include "fedhub.bool" (dict "path" "config.useCaGroups" "value" .Values.config.useCaGroups) }}
outgoingReconnectSeconds: {{ include "fedhub.int" (dict "path" "config.outgoingReconnectSeconds" "value" .Values.config.outgoingReconnectSeconds "min" 1) }}
{{- with .Values.config.serverName }}
serverName: {{ . | toString | quote }}
{{- end }}
missionFederationDisruptionEnabled: false
{{- end -}}

{{/* federation-hub-ui.yml. Certificate login only: allowOauth is false. */}}
{{- define "fedhub.uiConfig" -}}
keystoreType: JKS
keystoreFile: /opt/tak/federation-hub/certs/files/takserver.jks
keystorePassword: "${FEDHUB_KEYSTORE_PASS}"
truststoreType: JKS
truststoreFile: /opt/tak/federation-hub/certs/files/truststore-root.jks
truststorePassword: "${FEDHUB_KEYSTORE_PASS}"
keyAlias: takserver
authUsers: /opt/tak/federation-hub/authorized_users.yml
port: 9100
allowOauth: false
{{- end -}}
