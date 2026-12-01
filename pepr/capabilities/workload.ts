// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// The startup shape that patch-oidc-pods.py used to strategic-merge onto the
// TAK Deployments after Helm. The upstream chart has no values for these
// init containers, probes, or the Ignite SPI timeouts. Admission writes that
// shape onto the Deployments, the Ignite ConfigMap, and the Ignite
// StatefulSet before they are stored, so a cold install rolls each
// Deployment once. The scale-down remains for a stored Ignite config that
// was admitted without this webhook.

import { isDeepStrictEqual } from "node:util";
import type { Cluster, DeploymentDoc, JsonOp, StatefulSetDoc } from "../cluster.ts";
import { addRender, RELOAD_LABEL, RELOAD_VALUE, type PodLike } from "./oidc-render.ts";

export const TAK_DEPLOYS = [
  "takserver-config",
  "takserver-messaging",
  "takserver-api",
  "takserver-plugins",
] as const;

export type TakDeploy = (typeof TAK_DEPLOYS)[number];

const STOP_ORDER = ["takserver-plugins", "takserver-api", "takserver-messaging", "takserver-config"] as const;
const START_ORDER = ["takserver-config", "takserver-messaging", "takserver-api", "takserver-plugins"] as const;

export const IGNITE_CONFIGMAP = "takserver-ignite-configmap";
export const IGNITE_STATEFULSET = "takserver-ignite";
export const IGNITE_POD = "takserver-ignite-0";
export const CORE_CONFIGMAP = "core-config";
export const STARTUP_CONFIGMAP = "takserver-startup";
export const STARTUP_ANNOTATION = "uds.dev/tak-startup";
const STARTUP_VALUE = "complete";
const REPLICA_ANNOTATION = "uds.dev/tak-replicas";
const READY_TIMEOUT_MS = 1_200_000;
// The upstream chart's post-install hook runs SchemaManager. It exists only
// when the chart deploys its own Postgres (StatefulSet takserver-postgresql).
export const DB_SETUP_JOB = "takserver-db-setup";
export const POSTGRES_STATEFULSET = "takserver-postgresql";
const NO_DB_GRACE_MS = 30_000;
const SCHEMA_POLL_MS = 3_000;
// Four times the 30s failure detection that drops a stale client node.
const IGNITE_EMPTY_TIMEOUT_MS = 120_000;
const ISSUER_TRIES = 3;
const IGNITE_XML = "ignite-config.xml";
const SPI = '<bean class="org.apache.ignite.spi.discovery.tcp.TcpDiscoverySpi">';
const DISCOVERY = '<property name="discoverySpi">';
const TRUST_OPTS = "-Djavax.net.ssl.trustStore=/trust/cacerts -Djavax.net.ssl.trustStorePassword=changeit";

// Exclude Ignite communication (47100) and discovery (47500) from Linux
// ephemeral source port allocation (default 32768-60999). When an outbound
// socket in the pod network namespace occupies 47100 at startup, Ignite's
// TcpCommunicationSpi falls back to 47101, which the narrow Istio peer policy
// rejects (#778). net.ipv4.ip_local_port_range is a Kubernetes safe sysctl
// (RFC 6335 dynamic range start 49152).
export const IGNITE_EPHEMERAL_PORT_SYSCTL = {
  name: "net.ipv4.ip_local_port_range",
  value: "49152 60999",
} as const;

export interface SysctlDoc {
  name: string;
  value: string;
}

export interface PodSecurityContextDoc {
  sysctls?: SysctlDoc[];
  fsGroup?: number;
}

export interface ContainerDoc {
  name?: string;
  image?: string;
  imagePullPolicy?: string;
  command?: string[];
  env?: { name: string; value?: string }[];
  volumeMounts?: { name: string; mountPath: string; readOnly?: boolean }[];
  resources?: { requests?: { cpu?: string; memory?: string }; limits?: { cpu?: string; memory?: string } };
  startupProbe?: unknown;
  livenessProbe?: unknown;
  readinessProbe?: unknown;
}

export interface VolumeDoc {
  name: string;
  [key: string]: unknown;
}

export interface WorkloadPodSpec {
  nodeSelector?: Record<string, string>;
  tolerations?: unknown[];
  affinity?: Record<string, unknown>;
  topologySpreadConstraints?: unknown[];
  priorityClassName?: string;
  automountServiceAccountToken?: boolean;
  serviceAccountName?: string;
  hostAliases?: unknown;
  securityContext?: PodSecurityContextDoc;
  initContainers?: ContainerDoc[];
  containers?: ContainerDoc[];
  volumes?: VolumeDoc[];
}

export interface WorkloadDeploy {
  metadata?: { name?: string; namespace?: string; labels?: Record<string, string> };
  spec?: {
    progressDeadlineSeconds?: number;
    strategy?: { type?: string; rollingUpdate?: unknown };
    template?: {
      metadata?: { labels?: Record<string, string>; annotations?: Record<string, string> };
      spec?: WorkloadPodSpec;
    };
  };
}

export function isTakDeploy(name: string | undefined): name is TakDeploy {
  return name !== undefined && (TAK_DEPLOYS as readonly string[]).includes(name);
}

// The API waits for messaging, in the order START_ORDER already uses. At
// start it calls the Ignite service distributed-metrics-collector, which
// messaging deploys, once and with no retry. See wait-deps.sh.
const WAIT_MODE: Record<TakDeploy, string> = {
  "takserver-config": "ignite",
  "takserver-messaging": "config",
  "takserver-api": "messaging",
  "takserver-plugins": "services",
};

export function waitMode(app: TakDeploy): string {
  return WAIT_MODE[app];
}

export function issuerHost(xml: string): string {
  const match = xml.match(/configurationUri="https:\/\/([^"/]+)/);
  if (match === null) {
    throw new Error("CoreConfig has no openId configurationUri");
  }
  return match[1];
}

export function tuneIgniteXml(xml: string): string {
  let next = xml;
  if (!next.includes('name="networkTimeout"')) {
    if (!next.includes(SPI)) {
      throw new Error("Ignite server config has no TcpDiscoverySpi");
    }
    next = next.replace(SPI, `${SPI}\n                    <property name="networkTimeout" value="15000"/>`);
  }
  if (!next.includes('name="failureDetectionTimeout"')) {
    if (!next.includes(DISCOVERY)) {
      throw new Error("Ignite server config has no discoverySpi");
    }
    next = next.replace(
      DISCOVERY,
      `<property name="failureDetectionTimeout" value="30000"/>\n            ${DISCOVERY}`,
    );
  }
  if (next.includes('name="localAddress"') || next.includes('name="enabled"')) {
    throw new Error("Ignite server config has a property the 2.17 classes do not use");
  }
  return next;
}

export interface IgniteConfigMapDoc {
  data?: Record<string, string>;
}

// Admission writes the tuned XML. A ConfigMap with no ignite-config.xml is
// left alone; the reconcile waits until the key exists.
export function prepareIgniteConfigMap(configMap: IgniteConfigMapDoc): void {
  const data = configMap.data;
  const xml = data?.[IGNITE_XML];
  if (!data || xml === undefined) {
    return;
  }
  data[IGNITE_XML] = tuneIgniteXml(xml);
}

function ensureSysctl(spec: { securityContext?: PodSecurityContextDoc }, want: SysctlDoc): boolean {
  const securityContext = (spec.securityContext ??= {});
  const sysctls = (securityContext.sysctls ??= []);
  const existing = sysctls.find(entry => entry.name === want.name);
  if (!existing) {
    sysctls.push({ name: want.name, value: want.value });
    return true;
  }
  if (existing.value === want.value) {
    return false;
  }
  existing.value = want.value;
  return true;
}

function hasSysctl(spec: { securityContext?: PodSecurityContextDoc } | undefined, want: SysctlDoc): boolean {
  return spec?.securityContext?.sysctls?.some(entry => entry.name === want.name && entry.value === want.value) === true;
}

function sysctlOps(current: PodSecurityContextDoc | undefined, want: SysctlDoc): JsonOp[] {
  const value = { name: want.name, value: want.value };
  if (!current) {
    return [{ op: "add", path: "/spec/template/spec/securityContext", value: { sysctls: [value] } }];
  }
  if (!current.sysctls) {
    return [{ op: "add", path: "/spec/template/spec/securityContext/sysctls", value: [value] }];
  }
  const index = current.sysctls.findIndex(entry => entry.name === want.name);
  if (index === -1) {
    return [{ op: "add", path: "/spec/template/spec/securityContext/sysctls/-", value }];
  }
  if (current.sysctls[index].value === want.value) {
    return [];
  }
  return [{ op: "replace", path: `/spec/template/spec/securityContext/sysctls/${index}`, value }];
}

export function prepareIgniteStatefulSet(sts: { spec?: StatefulSetDoc["spec"] }): void {
  const spec = (sts.spec ??= {});
  const template = (spec.template ??= {});
  const pod = (template.spec ??= {});
  pod.automountServiceAccountToken = true;
  ensureSysctl(pod, IGNITE_EPHEMERAL_PORT_SYSCTL);
}

function covers(current: unknown, desired: unknown): boolean {
  if (typeof desired !== "object" || desired === null) {
    return current === desired;
  }
  if (typeof current !== "object" || current === null) {
    return false;
  }
  const got = current as Record<string, unknown>;
  for (const [key, value] of Object.entries(desired as Record<string, unknown>)) {
    if (!covers(got[key], value)) {
      return false;
    }
  }
  return true;
}

function resources(cpu: string, memory: string): ContainerDoc["resources"] {
  return { requests: { cpu, memory }, limits: { cpu, memory } };
}

function waitInit(image: string, mode: string): ContainerDoc {
  return {
    name: "wait-deps",
    image,
    imagePullPolicy: "IfNotPresent",
    command: ["bash", "/scripts/wait-deps.sh", mode],
    volumeMounts: [{ name: "oidc-script", mountPath: "/scripts", readOnly: true }],
    resources: resources("20m", "64Mi"),
  };
}

function importInit(image: string, host: string): ContainerDoc {
  return {
    name: "import-trust",
    image,
    imagePullPolicy: "IfNotPresent",
    command: ["bash", "/scripts/import-trust.sh"],
    env: [{ name: "ISSUER_HOST", value: host }],
    volumeMounts: [
      { name: "oidc-script", mountPath: "/scripts", readOnly: true },
      { name: "uds-trust", mountPath: "/bundle", readOnly: true },
      { name: "jvm-trust", mountPath: "/trust" },
    ],
    resources: {
      requests: { cpu: "20m", memory: "64Mi" },
      limits: { cpu: "200m", memory: "256Mi" },
    },
  };
}

function startupTcp(port: number): Record<string, unknown> {
  return { tcpSocket: { port }, periodSeconds: 10, timeoutSeconds: 5, failureThreshold: 80, successThreshold: 1 };
}

function livenessTcp(port: number): Record<string, unknown> {
  return { tcpSocket: { port }, periodSeconds: 10, timeoutSeconds: 5, failureThreshold: 6, successThreshold: 1 };
}

function execProbe(script: string, failureThreshold: number): Record<string, unknown> {
  return {
    exec: { command: [script] },
    periodSeconds: 10,
    timeoutSeconds: 10,
    failureThreshold,
    successThreshold: 1,
  };
}

function readinessExec(script: string): Record<string, unknown> {
  return { exec: { command: [script] }, timeoutSeconds: 10, periodSeconds: 10, successThreshold: 1 };
}

function scriptVolume(): VolumeDoc {
  return { name: "oidc-script", configMap: { name: "takserver-oidc-render" } };
}

function trustVolumes(): VolumeDoc[] {
  return [
    { name: "jvm-trust", emptyDir: {} },
    { name: "uds-trust", configMap: { name: "uds-trust-bundle", optional: true } },
  ];
}

function ensureVolume(volumes: VolumeDoc[], desired: VolumeDoc): boolean {
  const found = volumes.find(volume => volume.name === desired.name);
  if (!found) {
    volumes.push(desired);
    return true;
  }
  if (!covers(found, desired)) {
    Object.assign(found, desired);
    return true;
  }
  return false;
}

function ensureMount(container: ContainerDoc, mount: { name: string; mountPath: string; readOnly?: boolean }): boolean {
  const mounts = (container.volumeMounts ??= []);
  const found = mounts.find(item => item.name === mount.name);
  if (!found) {
    mounts.push(mount);
    return true;
  }
  if (!covers(found, mount)) {
    Object.assign(found, mount);
    return true;
  }
  return false;
}

function ensureEnv(container: ContainerDoc, name: string, value: string): boolean {
  const env = (container.env ??= []);
  const found = env.find(item => item.name === name);
  if (!found) {
    env.push({ name, value });
    return true;
  }
  if (found.value !== value) {
    found.value = value;
    return true;
  }
  return false;
}

function setProbe(container: ContainerDoc, field: "startupProbe" | "livenessProbe" | "readinessProbe", probe: unknown): boolean {
  if (covers(container[field], probe)) {
    return false;
  }
  container[field] = probe;
  return true;
}

export function workloadIdentityPhase(env: NodeJS.ProcessEnv): "shared" | "transition" | "strict" | "rollback" {
  const phase = env.TAK_WORKLOAD_IDENTITY_PHASE ?? "shared";
  if (phase !== "shared" && phase !== "transition" && phase !== "strict" && phase !== "rollback") {
    throw new Error("TAK_WORKLOAD_IDENTITY_PHASE must be shared, transition, strict or rollback");
  }
  return phase;
}

export interface StartupContext {
  manageIdentity?: boolean;
  identityPhase?: "shared" | "transition" | "strict" | "rollback";
  image: string;
  issuerHost?: string;
  ssoEnabled?: boolean;
  pluginsMemory?: PluginsMemory;
  scheduling?: Scheduling;
}

// Where the four TAK Deployments may run. The TAK chart has no value for any
// of these, so the module owns them: a field named here is written, and a
// field left out is removed. TAK_SCHEDULING is the tak.scheduling package
// value as JSON (values/pepr-values.yaml).
export interface Scheduling {
  nodeSelector?: Record<string, string>;
  tolerations?: unknown[];
  affinity?: Record<string, unknown>;
  topologySpreadConstraints?: unknown[];
  priorityClassName?: string;
}

export const SCHEDULING_FIELDS = [
  "nodeSelector",
  "tolerations",
  "affinity",
  "topologySpreadConstraints",
  "priorityClassName",
] as const;

function isMap(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMapList(value: unknown): value is Record<string, unknown>[] {
  return Array.isArray(value) && value.every(isMap);
}

export function scheduling(env: NodeJS.ProcessEnv): Scheduling {
  const raw = env.TAK_SCHEDULING?.trim();
  if (!raw) {
    return {};
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("TAK_SCHEDULING is not JSON");
  }
  if (parsed === null) {
    return {};
  }
  if (!isMap(parsed)) {
    throw new Error("TAK_SCHEDULING must be a map");
  }
  const known = new Set<string>(SCHEDULING_FIELDS);
  const extra = Object.keys(parsed).filter(key => !known.has(key));
  if (extra.length > 0) {
    throw new Error(`TAK_SCHEDULING has a field the module does not set: ${extra.join(", ")}`);
  }
  const out: Scheduling = {};
  const { nodeSelector, tolerations, affinity, topologySpreadConstraints, priorityClassName } = parsed;
  if (nodeSelector != null) {
    if (!isMap(nodeSelector) || Object.values(nodeSelector).some(value => typeof value !== "string")) {
      throw new Error("TAK_SCHEDULING nodeSelector must map label names to strings");
    }
    if (Object.keys(nodeSelector).length > 0) {
      out.nodeSelector = nodeSelector as Record<string, string>;
    }
  }
  if (tolerations != null) {
    if (!isMapList(tolerations)) {
      throw new Error("TAK_SCHEDULING tolerations must be a list of maps");
    }
    if (tolerations.length > 0) {
      out.tolerations = tolerations;
    }
  }
  if (affinity != null) {
    if (!isMap(affinity)) {
      throw new Error("TAK_SCHEDULING affinity must be a map");
    }
    if (Object.keys(affinity).length > 0) {
      out.affinity = affinity;
    }
  }
  if (topologySpreadConstraints != null) {
    if (!isMapList(topologySpreadConstraints)) {
      throw new Error("TAK_SCHEDULING topologySpreadConstraints must be a list of maps");
    }
    if (topologySpreadConstraints.length > 0) {
      out.topologySpreadConstraints = topologySpreadConstraints;
    }
  }
  if (priorityClassName != null) {
    if (typeof priorityClassName !== "string") {
      throw new Error("TAK_SCHEDULING priorityClassName must be a string");
    }
    if (priorityClassName !== "") {
      out.priorityClassName = priorityClassName;
    }
  }
  return out;
}

// Mutates spec. An absent ctx.scheduling leaves the fields alone, so a caller
// that shapes a pod for another reason does not strip them. The comparison is
// exact, not a subset: a toleration taken out of the list has to be removed.
function applyScheduling(spec: WorkloadPodSpec, want: Scheduling | undefined): boolean {
  if (want === undefined) {
    return false;
  }
  let changed = false;
  const fields = spec as Record<string, unknown>;
  for (const field of SCHEDULING_FIELDS) {
    const desired = want[field];
    if (desired === undefined) {
      if (fields[field] !== undefined) {
        delete fields[field];
        changed = true;
      }
    } else if (!isDeepStrictEqual(fields[field], desired)) {
      fields[field] = structuredClone(desired);
      changed = true;
    }
  }
  return changed;
}

export interface PluginsMemory {
  request: string;
  limit: string;
}

// The plugin heap is 128m. Steady working set on run 40174810574 was 263Mi
// amd64 and 260Mi arm64, so the default request is 320Mi and the limit is
// 512Mi. PLUGINS_MEMORY_REQUEST and PLUGINS_MEMORY_LIMIT come from the
// tak.plugins package values (values/pepr-values.yaml).
export const PLUGINS_MEMORY: PluginsMemory = { request: "320Mi", limit: "512Mi" };
const QUANTITY = /^([0-9]+)(\.[0-9]+)?(Ki|Mi|Gi|Ti|k|M|G|T)?$/;

function memoryValue(env: NodeJS.ProcessEnv, name: string, fallback: string): string {
  const value = env[name]?.trim();
  if (!value) {
    return fallback;
  }
  if (!QUANTITY.test(value)) {
    throw new Error(`${name} is not a memory quantity: ${value}`);
  }
  return value;
}

const UNITS: Record<string, number> = { "": 1, k: 1e3, M: 1e6, G: 1e9, T: 1e12, Ki: 2 ** 10, Mi: 2 ** 20, Gi: 2 ** 30, Ti: 2 ** 40 };

// The API server stores a quantity in canonical form, so 1.5Gi reads back as
// 1536Mi. Compare bytes, so a stored value in another form is not patched.
export function sameMemory(stored: string | undefined, want: string): boolean {
  const a = QUANTITY.exec(stored ?? "");
  const b = QUANTITY.exec(want);
  if (!a || !b) {
    return stored === want;
  }
  const bytes = (m: RegExpExecArray): number => Math.round(Number(`${m[1]}${m[2] ?? ""}`) * UNITS[m[3] ?? ""]!);
  return bytes(a) === bytes(b);
}

export function pluginsMemory(env: NodeJS.ProcessEnv): PluginsMemory {
  return {
    request: memoryValue(env, "PLUGINS_MEMORY_REQUEST", PLUGINS_MEMORY.request),
    limit: memoryValue(env, "PLUGINS_MEMORY_LIMIT", PLUGINS_MEMORY.limit),
  };
}

function desiredInits(app: TakDeploy, ctx: StartupContext): ContainerDoc[] {
  const inits = [waitInit(ctx.image, waitMode(app))];
  if ((app === "takserver-api" || app === "takserver-messaging") && ctx.ssoEnabled !== false) {
    if (!ctx.issuerHost) {
      throw new Error("CoreConfig has no openId configurationUri");
    }
    inits.push(importInit(ctx.image, ctx.issuerHost));
  }
  return inits;
}

function placeInits(current: ContainerDoc[], desired: ContainerDoc[]): { inits: ContainerDoc[]; changed: boolean } {
  const owned = new Set(desired.map(init => init.name));
  const extras = current.filter(init => !owned.has(init.name));
  let changed = false;
  const kept = desired.map(want => {
    const have = current.find(init => init.name === want.name);
    if (have && covers(have, want)) {
      return have;
    }
    changed = true;
    return want;
  });
  const next = [...kept, ...extras];
  if (current.length !== next.length || current.some((init, index) => init.name !== next[index]?.name)) {
    changed = true;
  }
  return { inits: changed ? next : current, changed };
}

// Mutates spec. Returns true when a field the script owned was wrong.
export function shapePodSpec(spec: WorkloadPodSpec, app: TakDeploy, ctx: StartupContext): boolean {
  let changed = false;
  const identity = ctx.identityPhase === "transition" || ctx.identityPhase === "strict" ? app :
    ctx.identityPhase === "rollback" ? "takserver-ignite" : undefined;
  if (identity !== undefined && ctx.manageIdentity !== false && spec.serviceAccountName !== identity) {
    spec.serviceAccountName = identity;
    changed = true;
  }
  if (spec.automountServiceAccountToken !== true) {
    spec.automountServiceAccountToken = true;
    changed = true;
  }
  if (ensureSysctl(spec, IGNITE_EPHEMERAL_PORT_SYSCTL)) {
    changed = true;
  }
  if (applyScheduling(spec, ctx.scheduling)) {
    changed = true;
  }
  if (app === "takserver-api" && spec.hostAliases !== undefined) {
    delete spec.hostAliases;
    changed = true;
  }
  const volumes = (spec.volumes ??= []);
  if (ensureVolume(volumes, scriptVolume())) {
    changed = true;
  }
  const needsTrust = (app === "takserver-api" || app === "takserver-messaging") && ctx.ssoEnabled !== false;
  if (needsTrust) {
    for (const volume of trustVolumes()) {
      if (ensureVolume(volumes, volume)) {
        changed = true;
      }
    }
  }
  const placed = placeInits(spec.initContainers ?? [], desiredInits(app, ctx));
  if (placed.changed) {
    spec.initContainers = placed.inits;
    changed = true;
  }
  const main = spec.containers?.[0];
  if (!main) {
    throw new Error(`${app} has no container`);
  }
  if (needsTrust) {
    if (ensureEnv(main, "JAVA_TOOL_OPTIONS", TRUST_OPTS)) {
      changed = true;
    }
    if (ensureMount(main, { name: "jvm-trust", mountPath: "/trust" })) {
      changed = true;
    }
  }
  if (app === "takserver-config") {
    if (setProbe(main, "startupProbe", execProbe("/config-readiness.sh", 80))) {
      changed = true;
    }
    if (setProbe(main, "readinessProbe", readinessExec("/config-readiness.sh"))) {
      changed = true;
    }
  } else if (app === "takserver-messaging") {
    if (setProbe(main, "startupProbe", startupTcp(8089))) {
      changed = true;
    }
    if (setProbe(main, "livenessProbe", livenessTcp(8089))) {
      changed = true;
    }
    if (setProbe(main, "readinessProbe", readinessExec("/messaging-readiness.sh"))) {
      changed = true;
    }
  } else if (app === "takserver-api") {
    if (setProbe(main, "startupProbe", startupTcp(8443))) {
      changed = true;
    }
    if (setProbe(main, "livenessProbe", livenessTcp(8443))) {
      changed = true;
    }
    if (setProbe(main, "readinessProbe", readinessExec("/api-readiness.sh"))) {
      changed = true;
    }
  } else if (app === "takserver-plugins") {
    const resources = (main.resources ??= {});
    const requests = (resources.requests ??= {});
    const limits = (resources.limits ??= {});
    // The chart template copies the API CPU limit and drops memory.
    const memory = ctx.pluginsMemory ?? PLUGINS_MEMORY;
    if (!sameMemory(requests.memory, memory.request)) {
      requests.memory = memory.request;
      changed = true;
    }
    if (!sameMemory(limits.memory, memory.limit)) {
      limits.memory = memory.limit;
      changed = true;
    }
  }
  return changed;
}

function strategyReady(strategy: { type?: string; rollingUpdate?: unknown } | undefined): boolean {
  return strategy?.type === "Recreate" && strategy.rollingUpdate == null;
}

export function shapeDeployment(deploy: WorkloadDeploy, ctx: StartupContext): { next: WorkloadDeploy; changed: boolean } {
  const app = deploy.metadata?.name;
  if (!isTakDeploy(app)) {
    return { next: deploy, changed: false };
  }
  if (!ctx.image) {
    throw new Error("RENDER_IMAGE is not set on the takserver-oidc module");
  }
  const next = structuredClone(deploy);
  let changed = false;
  const spec = (next.spec ??= {});
  if (spec.progressDeadlineSeconds !== 1200) {
    spec.progressDeadlineSeconds = 1200;
    changed = true;
  }
  if (!strategyReady(spec.strategy)) {
    spec.strategy = { type: "Recreate" };
    changed = true;
  }
  const template = (spec.template ??= {});
  const labels = ((template.metadata ??= {}).labels ??= {});
  if (labels[RELOAD_LABEL] !== RELOAD_VALUE) {
    labels[RELOAD_LABEL] = RELOAD_VALUE;
    changed = true;
  }
  const pod = (template.spec ??= {});
  if (shapePodSpec(pod, app, ctx)) {
    changed = true;
  }
  return { next, changed };
}

// Mutates the Deployment in place. The stored object is what the ReplicaSet
// is created from, so the first pods already have wait-deps and the probes.
export async function prepareDeployment(
  deploy: WorkloadDeploy,
  env: NodeJS.ProcessEnv,
  cluster: Cluster,
): Promise<void> {
  const name = deploy.metadata?.name;
  if (!isTakDeploy(name)) {
    return;
  }
  const sso = name === "takserver-config" || name === "takserver-plugins" ? { ssoEnabled: true } : await readSsoConfig(cluster);
  const { next } = shapeDeployment(deploy, {
    image: env.RENDER_IMAGE ?? "",
    issuerHost: sso.issuerHost,
    ssoEnabled: sso.ssoEnabled,
    pluginsMemory: pluginsMemory(env),
    scheduling: scheduling(env),
    identityPhase: workloadIdentityPhase(env),
  });
  deploy.spec = next.spec;
}

const OWNED_VOLUMES = new Set(["oidc-script", "jvm-trust", "uds-trust"]);
const OWNED_INITS = new Set(["wait-deps", "import-trust"]);
const PROBE_FIELDS = ["startupProbe", "livenessProbe", "readinessProbe"] as const;

function escapeJsonPointer(key: string): string {
  return key.replaceAll("~", "~0").replaceAll("/", "~1");
}

function pushValue(ops: JsonOp[], path: string, before: unknown, after: unknown): void {
  if (JSON.stringify(before) === JSON.stringify(after)) {
    return;
  }
  if (before === undefined) {
    ops.push({ op: "add", path, value: after });
    return;
  }
  if (after === undefined) {
    ops.push({ op: "remove", path });
    return;
  }
  ops.push({ op: "replace", path, value: after });
}

function labelOps(before: WorkloadDeploy["spec"], after: WorkloadDeploy["spec"]): JsonOp[] {
  const want = after?.template?.metadata?.labels?.[RELOAD_LABEL];
  if (want === undefined) {
    return [];
  }
  const metadata = before?.template?.metadata;
  const labels = metadata?.labels;
  if (!metadata) {
    return [{ op: "add", path: "/spec/template/metadata", value: { labels: { [RELOAD_LABEL]: want } } }];
  }
  if (!labels) {
    return [{ op: "add", path: "/spec/template/metadata/labels", value: { [RELOAD_LABEL]: want } }];
  }
  if (labels[RELOAD_LABEL] === want) {
    return [];
  }
  return [{
    op: labels[RELOAD_LABEL] === undefined ? "add" : "replace",
    path: `/spec/template/metadata/labels/${escapeJsonPointer(RELOAD_LABEL)}`,
    value: want,
  }];
}

function volumeOps(before: VolumeDoc[] | undefined, after: VolumeDoc[] | undefined): JsonOp[] {
  const owned = (after ?? []).filter(volume => OWNED_VOLUMES.has(volume.name));
  if (owned.length === 0) {
    return [];
  }
  if (!before) {
    return [{ op: "add", path: "/spec/template/spec/volumes", value: owned }];
  }
  const ops: JsonOp[] = [];
  for (const volume of owned) {
    const index = before.findIndex(item => item.name === volume.name);
    if (index < 0) {
      ops.push({ op: "add", path: "/spec/template/spec/volumes/-", value: volume });
    } else if (!covers(before[index], volume)) {
      ops.push({ op: "replace", path: `/spec/template/spec/volumes/${index}`, value: volume });
    }
  }
  return ops;
}

function initOps(before: ContainerDoc[] | undefined, after: ContainerDoc[] | undefined): JsonOp[] {
  const ownedAfter = (after ?? []).filter(init => init.name !== undefined && OWNED_INITS.has(init.name));
  if (ownedAfter.length === 0) {
    return [];
  }
  if (!before?.length) {
    return [{ op: "add", path: "/spec/template/spec/initContainers", value: ownedAfter }];
  }
  const prefixOk = ownedAfter.every((init, index) => before[index]?.name === init.name);
  if (prefixOk) {
    const ops: JsonOp[] = [];
    ownedAfter.forEach((init, index) => {
      if (!covers(before[index], init)) {
        ops.push({ op: "replace", path: `/spec/template/spec/initContainers/${index}`, value: init });
      }
    });
    return ops;
  }
  const extras = before.filter(init => init.name === undefined || !OWNED_INITS.has(init.name));
  return [{ op: "replace", path: "/spec/template/spec/initContainers", value: [...ownedAfter, ...extras] }];
}

function envOps(before: ContainerDoc | undefined, after: ContainerDoc | undefined): JsonOp[] {
  const want = after?.env?.find(item => item.name === "JAVA_TOOL_OPTIONS");
  if (!want) {
    return [];
  }
  const env = before?.env;
  if (!env) {
    return [{ op: "add", path: "/spec/template/spec/containers/0/env", value: [want] }];
  }
  const index = env.findIndex(item => item.name === "JAVA_TOOL_OPTIONS");
  if (index < 0) {
    return [{ op: "add", path: "/spec/template/spec/containers/0/env/-", value: want }];
  }
  if (env[index]?.value === want.value) {
    return [];
  }
  return [{ op: "replace", path: `/spec/template/spec/containers/0/env/${index}/value`, value: want.value }];
}

function mountOps(before: ContainerDoc | undefined, after: ContainerDoc | undefined): JsonOp[] {
  const want = after?.volumeMounts?.find(item => item.name === "jvm-trust");
  if (!want) {
    return [];
  }
  const mounts = before?.volumeMounts;
  if (!mounts) {
    return [{ op: "add", path: "/spec/template/spec/containers/0/volumeMounts", value: [want] }];
  }
  const index = mounts.findIndex(item => item.name === "jvm-trust");
  if (index < 0) {
    return [{ op: "add", path: "/spec/template/spec/containers/0/volumeMounts/-", value: want }];
  }
  if (covers(mounts[index], want)) {
    return [];
  }
  return [{ op: "replace", path: `/spec/template/spec/containers/0/volumeMounts/${index}`, value: want }];
}

function memoryOps(before: ContainerDoc | undefined, after: ContainerDoc | undefined): JsonOp[] {
  const wantRequests = after?.resources?.requests?.memory;
  const wantLimits = after?.resources?.limits?.memory;
  if (!wantRequests && !wantLimits) {
    return [];
  }
  const resources = before?.resources;
  if (!resources) {
    return [{ op: "add", path: "/spec/template/spec/containers/0/resources", value: after?.resources }];
  }
  const ops: JsonOp[] = [];
  if (wantRequests) {
    if (!resources.requests) {
      ops.push({ op: "add", path: "/spec/template/spec/containers/0/resources/requests", value: { memory: wantRequests } });
    } else if (resources.requests.memory !== wantRequests) {
      ops.push({
        op: resources.requests.memory === undefined ? "add" : "replace",
        path: "/spec/template/spec/containers/0/resources/requests/memory",
        value: wantRequests,
      });
    }
  }
  if (wantLimits) {
    if (!resources.limits) {
      ops.push({ op: "add", path: "/spec/template/spec/containers/0/resources/limits", value: { memory: wantLimits } });
    } else if (resources.limits.memory !== wantLimits) {
      ops.push({
        op: resources.limits.memory === undefined ? "add" : "replace",
        path: "/spec/template/spec/containers/0/resources/limits/memory",
        value: wantLimits,
      });
    }
  }
  return ops;
}

function containerOps(before: ContainerDoc[] | undefined, after: ContainerDoc[] | undefined): JsonOp[] {
  const next = after?.[0];
  if (!next) {
    return [];
  }
  if (!before?.length) {
    return [{ op: "add", path: "/spec/template/spec/containers", value: after }];
  }
  const current = before[0];
  const ops: JsonOp[] = [];
  ops.push(...envOps(current, next));
  ops.push(...mountOps(current, next));
  for (const field of PROBE_FIELDS) {
    if (next[field] !== undefined) {
      pushValue(ops, `/spec/template/spec/containers/0/${field}`, current?.[field], next[field]);
    }
  }
  ops.push(...memoryOps(current, next));
  return ops;
}

function specOps(before: WorkloadDeploy["spec"], after: WorkloadDeploy["spec"]): JsonOp[] {
  const next = after?.template?.spec;
  if (!next) {
    return [];
  }
  const current = before?.template?.spec;
  if (!current) {
    return [{ op: "add", path: "/spec/template/spec", value: next }];
  }
  const ops: JsonOp[] = [];
  pushValue(ops, "/spec/template/spec/serviceAccountName", current.serviceAccountName, next.serviceAccountName);
  pushValue(ops, "/spec/template/spec/automountServiceAccountToken", current.automountServiceAccountToken, next.automountServiceAccountToken);
  pushValue(ops, "/spec/template/spec/hostAliases", current.hostAliases, next.hostAliases);
  for (const field of SCHEDULING_FIELDS) {
    pushValue(ops, `/spec/template/spec/${field}`, current[field], next[field]);
  }
  if (hasSysctl(next, IGNITE_EPHEMERAL_PORT_SYSCTL)) {
    ops.push(...sysctlOps(current.securityContext, IGNITE_EPHEMERAL_PORT_SYSCTL));
  }
  ops.push(...volumeOps(current.volumes, next.volumes));
  ops.push(...initOps(current.initContainers, next.initContainers));
  ops.push(...containerOps(current.containers, next.containers));
  return ops;
}

// Patches the fields shapeDeployment owns. A Helm-owned Deployment keeps its
// container image, args, and every other field this watcher does not set.
export function deploymentOps(current: WorkloadDeploy, next: WorkloadDeploy): JsonOp[] {
  const ops: JsonOp[] = [];
  const before = current.spec;
  const after = next.spec;
  if (!after) {
    return ops;
  }
  if (before?.progressDeadlineSeconds !== after.progressDeadlineSeconds) {
    ops.push({
      op: before?.progressDeadlineSeconds === undefined ? "add" : "replace",
      path: "/spec/progressDeadlineSeconds",
      value: after.progressDeadlineSeconds,
    });
  }
  if (!strategyReady(before?.strategy)) {
    ops.push({
      op: before?.strategy === undefined ? "add" : "replace",
      path: "/spec/strategy",
      value: { type: "Recreate" },
    });
  }
  if (!after.template) {
    return ops;
  }
  if (!before?.template) {
    ops.push({ op: "add", path: "/spec/template", value: after.template });
    return ops;
  }
  ops.push(...labelOps(before, after));
  ops.push(...specOps(before, after));
  return ops;
}

function issuerFrom(xml: string | undefined): string {
  if (!xml) {
    throw new Error("CoreConfig has no openId configurationUri");
  }
  return issuerHost(xml);
}

function issuerMissing(err: unknown): boolean {
  return err instanceof Error && err.message.includes("configurationUri");
}

const SSO_ENABLED_ANNOTATION = "uds.dev/sso-enabled";

interface SsoConfig {
  ssoEnabled: boolean;
  issuerHost?: string;
}

// A missing CoreConfig is a real rejection. A thrown read is retried so one
// apiserver blip does not deny the pod; admission is not retried by itself.
async function readSsoConfig(cluster: Cluster): Promise<SsoConfig> {
  let last: unknown;
  for (let attempt = 0; attempt < ISSUER_TRIES; attempt++) {
    try {
      const configMap = await cluster.getConfigMap("takserver", CORE_CONFIGMAP);
      if (configMap?.metadata?.annotations?.[SSO_ENABLED_ANNOTATION] === "false") {
        return { ssoEnabled: false };
      }
      return {
        ssoEnabled: true,
        issuerHost: issuerFrom(configMap?.data?.["CoreConfig.xml"]),
      };
    } catch (err) {
      if (issuerMissing(err)) {
        throw err;
      }
      last = err;
      if (attempt + 1 < ISSUER_TRIES) {
        await cluster.sleep(250);
      }
    }
  }
  if (last instanceof Error) {
    throw last;
  }
  throw new Error("CoreConfig read failed");
}

export async function reconcileDeployment(
  deploy: WorkloadDeploy,
  phase: string,
  cluster: Cluster,
  env: NodeJS.ProcessEnv,
): Promise<void> {
  if (phase === "DELETED") {
    return;
  }
  const name = deploy.metadata?.name;
  if (!isTakDeploy(name)) {
    return;
  }
  const image = env.RENDER_IMAGE ?? "";
  const sso = name === "takserver-config" || name === "takserver-plugins" ? { ssoEnabled: true } : await readSsoConfig(cluster);
  const { next, changed } = shapeDeployment(deploy, {
    image,
    issuerHost: sso.issuerHost,
    ssoEnabled: sso.ssoEnabled,
    pluginsMemory: pluginsMemory(env),
    scheduling: scheduling(env),
    identityPhase: workloadIdentityPhase(env),
  });
  if (!changed) {
    return;
  }
  const namespace = deploy.metadata?.namespace ?? "takserver";
  await cluster.patchDeployment(namespace, name, deploymentOps(deploy, next));
}

export async function preparePod(pod: PodLike, env: NodeJS.ProcessEnv, cluster: Cluster): Promise<void> {
  const image = env.RENDER_IMAGE;
  if (!image) {
    throw new Error("RENDER_IMAGE is not set on the takserver-oidc module");
  }
  const app = pod.metadata?.labels?.app;
  if (!isTakDeploy(app)) {
    addRender(pod, image);
    return;
  }
  const sso = app === "takserver-config" || app === "takserver-plugins" ? { ssoEnabled: true } : await readSsoConfig(cluster);
  const spec = (pod.spec ??= {}) as WorkloadPodSpec;
  // Pod labels are not proof of controller ownership; preserve standalone negative controls.
  shapePodSpec(spec, app, {
    image,
    issuerHost: sso.issuerHost,
    ssoEnabled: sso.ssoEnabled,
    pluginsMemory: pluginsMemory(env),
    identityPhase: workloadIdentityPhase(env),
    manageIdentity: false,
  });
  addRender(pod, image);
}

export async function waitGone(cluster: Cluster, app: string, timeoutMs = 180_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const pods = (await cluster.listPods("takserver", app)).filter(
      item => !item.metadata?.deletionTimestamp && item.status?.phase !== "Succeeded",
    );
    if (pods.length === 0) {
      return;
    }
    if (Date.now() >= deadline) {
      throw new Error(`${app} pods did not terminate within ${timeoutMs / 1000}s`);
    }
    await cluster.sleep(3_000);
  }
}

export function desiredReplicas(deploy: DeploymentDoc): number {
  const spec = deploy.spec?.replicas;
  if (spec === undefined) {
    return 1;
  }
  if (spec > 0) {
    return spec;
  }
  const saved = Number(deploy.metadata?.annotations?.[REPLICA_ANNOTATION]);
  if (Number.isInteger(saved) && saved > 0) {
    return saved;
  }
  return 0;
}

function rememberReplicaOps(deploy: DeploymentDoc, count: number): JsonOp[] {
  const value = String(count);
  const annotations = deploy.metadata?.annotations;
  if (annotations?.[REPLICA_ANNOTATION] === value) {
    return [];
  }
  if (!annotations) {
    return [{ op: "add", path: "/metadata/annotations", value: { [REPLICA_ANNOTATION]: value } }];
  }
  return [{
    op: annotations[REPLICA_ANNOTATION] === undefined ? "add" : "replace",
    path: `/metadata/annotations/${escapeJsonPointer(REPLICA_ANNOTATION)}`,
    value,
  }];
}

export async function waitReady(cluster: Cluster, timeoutMs = READY_TIMEOUT_MS): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const pending: string[] = [];
    for (const name of START_ORDER) {
      const deploy = await cluster.getDeployment("takserver", name);
      const want = deploy?.spec?.replicas ?? 1;
      const available = deploy?.status?.availableReplicas ?? 0;
      const updated = deploy?.status?.updatedReplicas ?? 0;
      if (!deploy || available < want || updated < want) {
        pending.push(name);
      }
    }
    if (pending.length === 0) {
      return;
    }
    if (Date.now() >= deadline) {
      throw new Error(`TAK deployments not Available within ${timeoutMs / 1000}s: ${pending.join(", ")}`);
    }
    await cluster.sleep(3_000);
  }
}

async function stopConsumers(cluster: Cluster): Promise<Map<string, number>> {
  const desired = new Map<string, number>();
  for (const name of STOP_ORDER) {
    const deploy = await cluster.getDeployment("takserver", name);
    if (!deploy) {
      continue;
    }
    const count = desiredReplicas(deploy);
    desired.set(name, count);
    if ((deploy.spec?.replicas ?? 1) === 0) {
      continue;
    }
    const ops = rememberReplicaOps(deploy, count);
    if (ops.length > 0) {
      await cluster.patchDeployment("takserver", name, ops);
    }
    await cluster.scaleDeployment("takserver", name, 0);
    await waitGone(cluster, name);
  }
  return desired;
}

async function startConsumers(cluster: Cluster, desired: Map<string, number>): Promise<void> {
  for (const name of START_ORDER) {
    const count = desired.get(name);
    if (count === undefined || count === 0) {
      continue;
    }
    await cluster.scaleDeployment("takserver", name, count);
  }
}

// A previous pass can die after the scale-down. spec.replicas is then 0, and
// the annotation written before the scale-down is the count to restore.
async function resumeReplicas(cluster: Cluster): Promise<void> {
  for (const name of START_ORDER) {
    const deploy = await cluster.getDeployment("takserver", name);
    if (!deploy) {
      continue;
    }
    const count = desiredReplicas(deploy);
    const current = deploy.spec?.replicas ?? 1;
    if (count > 0 && current !== count) {
      await cluster.scaleDeployment("takserver", name, count);
    }
  }
}

async function stampStartup(cluster: Cluster): Promise<void> {
  const current = await cluster.getConfigMap("takserver", STARTUP_CONFIGMAP);
  if (current?.metadata?.annotations?.[STARTUP_ANNOTATION] === STARTUP_VALUE) {
    return;
  }
  await cluster.applyConfigMap(
    "takserver",
    STARTUP_CONFIGMAP,
    { [STARTUP_ANNOTATION]: STARTUP_VALUE },
    { ready: "true" },
  );
}

function ignitePodOps(sts: StatefulSetDoc): JsonOp[] {
  const ops: JsonOp[] = [];
  const pod = sts.spec?.template?.spec;
  if (pod?.automountServiceAccountToken !== true) {
    ops.push({
      op: pod?.automountServiceAccountToken === undefined ? "add" : "replace",
      path: "/spec/template/spec/automountServiceAccountToken",
      value: true,
    });
  }
  ops.push(...sysctlOps(pod?.securityContext, IGNITE_EPHEMERAL_PORT_SYSCTL));
  return ops;
}

// Resolves with the db-setup Job's completion time once SchemaManager has
// run, or undefined when this release has no in-chart Postgres (no Job and no
// StatefulSet after a short grace, since Helm creates both after the Ignite
// ConfigMap). A TAK consumer that starts before the schema exists keeps a
// broken OAuth token store: /oauth/token works but every bearer token is
// rejected, so CloudTAK's PATCH /api/server fails in CredentialCommands.
export async function waitSchema(cluster: Cluster, timeoutMs = READY_TIMEOUT_MS): Promise<number | undefined> {
  // Time is counted in polls, so a test's instant sleep ends the grace too.
  let waited = 0;
  for (;;) {
    const job = await cluster.getJob("takserver", DB_SETUP_JOB);
    if ((job?.status?.succeeded ?? 0) > 0) {
      const done = Date.parse(job?.status?.completionTime ?? "");
      return Number.isNaN(done) ? 0 : done;
    }
    if (!job && waited >= NO_DB_GRACE_MS && !(await cluster.getStatefulSet("takserver", POSTGRES_STATEFULSET))) {
      return undefined;
    }
    if (waited >= timeoutMs) {
      throw new Error(`Job ${DB_SETUP_JOB} did not complete within ${timeoutMs / 1000}s`);
    }
    await cluster.sleep(SCHEMA_POLL_MS);
    waited += SCHEMA_POLL_MS;
  }
}

// The Ignite server prints a "Topology snapshot [ver=N, ..., clients=M, ...]"
// line on every join and leave. Returns M from the highest ver, or undefined
// when the log has no snapshot line yet.
export function igniteClientCount(lines: string[]): number | undefined {
  let ver = -1;
  let clients: number | undefined;
  for (const line of lines) {
    const match = line.match(/Topology snapshot \[ver=(\d+),.*?\bclients=(\d+)/);
    if (match !== null && Number(match[1]) > ver) {
      ver = Number(match[1]);
      clients = Number(match[2]);
    }
  }
  return clients;
}

// Waits until the Ignite server lists no client nodes. A stopped consumer can
// stay in the topology after its pod is gone. The server drops it only when
// failure detection (30s) runs out. TAK's config service deploys
// distributed-configuration with deployNodeSingleton. A new config node that
// joins while the old one is still listed does not get the service. When the
// old node is dropped, the service goes with it, and messaging and the API
// fail with "Failed to find deployed service" (#296). Resolves true once the topology
// is empty. On timeout or an unreadable log it resolves false, and the start
// goes ahead as before.
export async function waitIgniteEmpty(cluster: Cluster, timeoutMs = IGNITE_EMPTY_TIMEOUT_MS): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    let clients: number | undefined;
    try {
      clients = igniteClientCount(await cluster.podLogs("takserver", IGNITE_POD));
    } catch {
      clients = undefined;
    }
    if (clients === 0) {
      return true;
    }
    if (Date.now() >= deadline) {
      return false;
    }
    await cluster.sleep(3_000);
  }
}

// True when a running TAK consumer pod was created before the schema existed.
async function startedBeforeSchema(cluster: Cluster, schemaAt: number): Promise<boolean> {
  for (const name of START_ORDER) {
    for (const pod of await cluster.listPods("takserver", name)) {
      if (pod.metadata?.deletionTimestamp || pod.status?.phase === "Succeeded") {
        continue;
      }
      const created = Date.parse(pod.metadata?.creationTimestamp ?? "");
      if (!Number.isNaN(created) && created < schemaAt) {
        return true;
      }
    }
  }
  return false;
}

export async function reconcileIgnite(phase: string, cluster: Cluster, readyTimeoutMs = READY_TIMEOUT_MS): Promise<void> {
  if (phase === "DELETED") {
    return;
  }
  const configMap = await cluster.getConfigMap("takserver", IGNITE_CONFIGMAP);
  const xml = configMap?.data?.[IGNITE_XML];
  if (!xml) {
    return;
  }
  const tuned = tuneIgniteXml(xml);
  const sts = await cluster.getStatefulSet("takserver", IGNITE_STATEFULSET);
  if (!sts) {
    return;
  }
  const podOps = ignitePodOps(sts);
  if (tuned !== xml || podOps.length > 0) {
    // Drop the marker before the restart so a Zarf wait cannot succeed on the
    // previous run's ConfigMap while these Deployments are scaled down.
    await cluster.deleteConfigMap("takserver", STARTUP_CONFIGMAP);
    const desired = await stopConsumers(cluster);
    if (tuned !== xml) {
      await cluster.patchConfigMapKey("takserver", IGNITE_CONFIGMAP, IGNITE_XML, tuned, true);
    }
    if (podOps.length > 0) {
      await cluster.patchStatefulSet("takserver", IGNITE_STATEFULSET, podOps);
    }
    const hasAnnotations = sts.spec?.template?.metadata?.annotations !== undefined;
    await cluster.restartStatefulSet("takserver", IGNITE_STATEFULSET, hasAnnotations);
    // On a fresh install the consumers come back only after SchemaManager.
    await waitSchema(cluster, readyTimeoutMs);
    await startConsumers(cluster, desired);
  } else {
    const schemaAt = await waitSchema(cluster, readyTimeoutMs);
    if (schemaAt !== undefined && (await startedBeforeSchema(cluster, schemaAt))) {
      await cluster.deleteConfigMap("takserver", STARTUP_CONFIGMAP);
      const desired = await stopConsumers(cluster);
      // Ignite keeps running here, so its topology can still hold the old
      // config node. The other branch restarts Ignite, which clears it.
      await waitIgniteEmpty(cluster);
      await startConsumers(cluster, desired);
    }
  }
  await resumeReplicas(cluster);
  await waitReady(cluster, readyTimeoutMs);
  await stampStartup(cluster);
}

let igniteTail: Promise<void> = Promise.resolve();

export function enqueueIgnite(work: () => Promise<void>): Promise<void> {
  const run = igniteTail.then(work, work);
  igniteTail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function resetIgniteQueue(): void {
  igniteTail = Promise.resolve();
}
