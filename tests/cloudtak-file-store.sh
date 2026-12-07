#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Checks CloudTAK's file store from inside the cluster. It stores, reads back
# and deletes one object from the CloudTAK container, with the AWS SDK that
# ships in that image and the same settings CloudTAK reads. That covers the
# Secret, the Service, and the NetworkPolicy between the two pods.
#
# Skips when the store is not deployed (fileStore.enabled is false).
set -euo pipefail

k() { uds zarf tools kubectl "$@"; }

if ! k get statefulset cloudtak-garage -n cloudtak >/dev/null 2>&1; then
  echo "The CloudTAK file store is not deployed. Skipping."
  exit 0
fi

dump() {
  k get pods,svc,pvc -n cloudtak -o wide || true
  k logs -n cloudtak statefulset/cloudtak-garage --tail 40 || true
}
trap dump ERR

k rollout status statefulset/cloudtak-garage -n cloudtak --timeout=300s
k rollout status deployment/cloudtak -n cloudtak --timeout=600s

uid="$(k get pods -n cloudtak -l app=cloudtak-garage -o jsonpath='{.items[0].spec.securityContext.runAsUser}')"
if [[ "${uid}" == "0" || -z "${uid}" ]]; then
  echo "The file store pod must not run as root (runAsUser=${uid})" >&2
  exit 1
fi

# The module is resolved from /home/etl/api, where CloudTAK's own
# dependencies are installed. The key is unique so a rerun cannot collide.
script='
import * as S3 from "@aws-sdk/client-s3";
const env = process.env;
for (const name of ["ASSET_BUCKET", "AWS_S3_Endpoint", "AWS_S3_AccessKeyId", "AWS_S3_SecretAccessKey"]) {
  if (!env[name]) throw new Error(name + " is not set in the cloudtak container");
}
const client = new S3.S3Client({
  region: env.AWS_REGION, endpoint: env.AWS_S3_Endpoint, forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED",
  credentials: { accessKeyId: env.AWS_S3_AccessKeyId, secretAccessKey: env.AWS_S3_SecretAccessKey },
});
const Bucket = env.ASSET_BUCKET;
const Key = "uds-takserver-test/" + Date.now() + "-" + Math.random().toString(16).slice(2);
const want = "file store check " + Key;
await client.send(new S3.PutObjectCommand({ Bucket, Key, Body: want }));
const got = await (await client.send(new S3.GetObjectCommand({ Bucket, Key }))).Body.transformToString();
await client.send(new S3.DeleteObjectCommand({ Bucket, Key }));
if (got !== want) throw new Error("the object read back does not match what was stored");
console.log("file store: stored, read and deleted an object in bucket " + Bucket);
'
# $1 is expanded by the shell inside the container, not by this one.
# shellcheck disable=SC2016
k exec -n cloudtak deploy/cloudtak -c cloudtak -- \
  sh -c 'cd /home/etl/api && node --input-type=module -e "$1"' sh "${script}"
