{{/*
Copyright 2026 uds-takserver authors
SPDX-License-Identifier: GPL-3.0-only
*/}}

{{- define "cloudtak.url" -}}
https://{{ .Values.host }}.{{ .Values.domain }}
{{- end }}

{{- define "cloudtak.svc" -}}
{{ .name }}.{{ .ns }}.svc.cluster.local
{{- end }}

{{/* Restricted pod security that UDS policies accept. */}}
{{- define "cloudtak.containerSecurity" -}}
allowPrivilegeEscalation: false
readOnlyRootFilesystem: true
capabilities:
  drop: ["ALL"]
{{- end }}

{{/* "true" or "false". Accepts a boolean or a string from a deploy variable. */}}
{{- define "cloudtak.basemap.enabled" -}}
{{- if eq (toString .Values.basemap.enabled) "true" }}true{{ else }}false{{ end }}
{{- end }}

{{/* Host of basemap.url, without the port. */}}
{{- define "cloudtak.basemap.host" -}}
{{- $u := urlParse (.Values.basemap.url | replace "{z}" "0" | replace "{x}" "0" | replace "{y}" "0") }}
{{- if not (has $u.scheme (list "https" "http")) }}{{ fail "basemap.url must be an http or https URL" }}{{ end }}
{{- (split ":" $u.host)._0 }}
{{- end }}

{{/* Egress port for basemap.url. */}}
{{- define "cloudtak.basemap.port" -}}
{{- $u := urlParse (.Values.basemap.url | replace "{z}" "0" | replace "{x}" "0" | replace "{y}" "0") }}
{{- $parts := split ":" $u.host }}
{{- if .Values.basemap.port }}{{ .Values.basemap.port }}
{{- else if $parts._1 }}{{ $parts._1 }}
{{- else if eq $u.scheme "https" }}443
{{- else }}80
{{- end }}
{{- end }}

{{- define "cloudtak.basemap.userAgent" -}}
{{- if .Values.basemap.userAgent }}{{ .Values.basemap.userAgent }}
{{- else -}}
CloudTAK/{{ .Values.image.tag | trimPrefix "v" }} (uds-takserver; +https://github.com/jonathanagustin/uds-takserver{{ with .Values.basemap.contact }}; contact: {{ . }}{{ end }})
{{- end }}
{{- end }}

{{/* Basemap settings for the cloudtak and bootstrap containers. */}}
{{- define "cloudtak.basemap.env" -}}
- name: BASEMAP_ENABLED
  value: {{ include "cloudtak.basemap.enabled" . | quote }}
{{- if eq (include "cloudtak.basemap.enabled" .) "true" }}
- name: BASEMAP_URL
  value: {{ .Values.basemap.url | quote }}
- name: BASEMAP_PUBLIC_URL
  value: {{ include "cloudtak.url" . | quote }}
- name: BASEMAP_NAME
  value: {{ .Values.basemap.name | quote }}
- name: BASEMAP_ATTRIBUTION
  value: {{ .Values.basemap.attribution | quote }}
- name: BASEMAP_MINZOOM
  value: {{ .Values.basemap.minzoom | quote }}
- name: BASEMAP_MAXZOOM
  value: {{ .Values.basemap.maxzoom | quote }}
- name: BASEMAP_DEFAULT
  value: {{ toString .Values.basemap.default | quote }}
- name: BASEMAP_USER_AGENT
  value: {{ include "cloudtak.basemap.userAgent" . | quote }}
- name: BASEMAP_CACHE_SIZE
  value: {{ .Values.basemap.cacheSize | quote }}
- name: BASEMAP_RATE
  value: {{ .Values.basemap.rate | quote }}
- name: BASEMAP_BURST
  value: {{ .Values.basemap.burst | quote }}
{{- end }}
{{- end }}

{{/* "true" or "false". Accepts a boolean or a string from a deploy variable. */}}
{{- define "cloudtak.fileStore.enabled" -}}
{{- if eq (toString .Values.fileStore.enabled) "true" }}true{{ else }}false{{ end }}
{{- end }}

{{/* "true" when CloudTAK uses an existing store, not the in-cluster Garage. */}}
{{- define "cloudtak.fileStore.external" -}}
{{- if .Values.fileStore.external.endpoint }}true{{ else }}false{{ end }}
{{- end }}

{{/* "true" when the in-cluster Garage is rendered. */}}
{{- define "cloudtak.fileStore.garage" -}}
{{- if and (eq (include "cloudtak.fileStore.enabled" .) "true") (eq (include "cloudtak.fileStore.external" .) "false") }}true{{ else }}false{{ end }}
{{- end }}

{{/* S3 endpoint CloudTAK calls. */}}
{{- define "cloudtak.fileStore.endpoint" -}}
{{- if eq (include "cloudtak.fileStore.external" .) "true" -}}
{{- $u := urlParse .Values.fileStore.external.endpoint }}
{{- if not (has $u.scheme (list "https" "http")) }}{{ fail "fileStore.external.endpoint must be an http or https URL" }}{{ end }}
{{- if not .Values.fileStore.external.secretName }}{{ fail "fileStore.external.secretName is required with fileStore.external.endpoint" }}{{ end }}
{{- .Values.fileStore.external.endpoint -}}
{{- else -}}
http://cloudtak-garage:3900
{{- end }}
{{- end }}

{{/* Host of the external endpoint, without the port. */}}
{{- define "cloudtak.fileStore.host" -}}
{{- (split ":" (urlParse .Values.fileStore.external.endpoint).host)._0 }}
{{- end }}

{{/* Egress port for the external endpoint. */}}
{{- define "cloudtak.fileStore.port" -}}
{{- $u := urlParse .Values.fileStore.external.endpoint }}
{{- $parts := split ":" $u.host }}
{{- if $parts._1 }}{{ $parts._1 }}
{{- else if eq $u.scheme "https" }}443
{{- else }}80
{{- end }}
{{- end }}

{{/* The settings upstream CloudTAK reads for a custom S3 endpoint. */}}
{{- define "cloudtak.fileStore.env" -}}
{{- if eq (include "cloudtak.fileStore.enabled" .) "true" }}
{{- $secret := ternary .Values.fileStore.external.secretName "cloudtak" (eq (include "cloudtak.fileStore.external" .) "true") }}
- name: ASSET_BUCKET
  value: {{ .Values.fileStore.bucket | quote }}
- name: AWS_REGION
  value: {{ .Values.fileStore.region | quote }}
- name: AWS_S3_Endpoint
  value: {{ include "cloudtak.fileStore.endpoint" . | quote }}
- name: AWS_S3_AccessKeyId
  valueFrom:
    secretKeyRef:
      name: {{ $secret | quote }}
      key: {{ ternary "accessKeyId" "FILE_STORE_ACCESS_KEY_ID" (eq (include "cloudtak.fileStore.external" .) "true") }}
- name: AWS_S3_SecretAccessKey
  valueFrom:
    secretKeyRef:
      name: {{ $secret | quote }}
      key: {{ ternary "secretAccessKey" "FILE_STORE_SECRET_ACCESS_KEY" (eq (include "cloudtak.fileStore.external" .) "true") }}
{{- end }}
{{- end }}
