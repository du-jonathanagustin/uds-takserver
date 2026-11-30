# Install the UDS CLI, k3d, and kubectl

Install pinned, checksum-verified copies of the tools that deploy and test the
Team Awareness Kit (TAK) Server package. You need the Unified Defense Stack (UDS)
command-line interface (CLI) to deploy to any cluster. You need k3d
and Docker only to create a local test cluster. kubectl is optional.

## What you'll accomplish

Install the UDS CLI, which includes Zarf, and
optionally k3d and kubectl, at the versions this repository tests with. Confirm
each tool runs.

## Prerequisites

- Linux or macOS, `curl`, `sudo`, and either `sha256sum` or `shasum`.
- For a local test cluster: [Docker](https://docs.docker.com/get-docker/) and
  at least 4 processor cores, 10 GiB of memory, and 40 GiB of disk for Docker, as
  the [UDS local demo requirements](https://docs.defenseunicorns.com/core/getting-started/local-demo/basic-requirements/) state.
- To run `uds run test-install`, which runs the checks under `tests/`, you also
  need `python3`. A deploy does not use it.

## Before you begin

The versions below match what this repository pins and tests with: UDS CLI
v0.42.0 (`mise.toml`), k3d v5.9.0, and kubectl v1.37.1 for the k3s v1.37.1
cluster that `k3d-core-slim-dev` creates. Each block downloads one release for
your operating system and architecture, checks its published SHA-256 checksum,
and installs it to `/usr/local/bin`.

Homebrew and your Linux package manager can install the tools too. See
[Other install routes](#other-install-routes). They install the current release,
which can be newer than the versions above.

## Steps

1. Set the platform variables once, in the shell you will use for the rest of
   these steps:

   ```bash title="Detect the platform and make a scratch directory"
   OS="$(uname -s)"                                   # Linux or Darwin
   os="$(echo "${OS}" | tr '[:upper:]' '[:lower:]')"  # linux or darwin
   ARCH="$(uname -m | sed 's/x86_64/amd64/; s/aarch64/arm64/')"
   if command -v sha256sum >/dev/null; then sha() { sha256sum -c -; }; else sha() { shasum -a 256 -c -; }; fi
   cd "$(mktemp -d)"
   ```

2. Install the UDS CLI:

   ```bash title="Install the UDS CLI"
   UDS_VERSION=v0.42.0
   f="uds-cli_${UDS_VERSION}_${OS}_${ARCH}"
   curl -fsSLO "https://github.com/defenseunicorns/uds-cli/releases/download/${UDS_VERSION}/${f}" &&
     curl -fsSL "https://github.com/defenseunicorns/uds-cli/releases/download/${UDS_VERSION}/checksums.txt" | grep " ${f}\$" | sha &&
     sudo install -m 0755 "${f}" /usr/local/bin/uds
   ```

3. Install k3d, if you will create a local test cluster:

   ```bash title="Install k3d"
   K3D_VERSION=v5.9.0
   f="k3d-${os}-${ARCH}"
   curl -fsSLO "https://github.com/k3d-io/k3d/releases/download/${K3D_VERSION}/${f}" &&
     curl -fsSL "https://github.com/k3d-io/k3d/releases/download/${K3D_VERSION}/checksums.txt" | grep "/${f}\$" | sed 's|_dist/||' | sha &&
     sudo install -m 0755 "${f}" /usr/local/bin/k3d
   ```

4. Install kubectl, if you want it. `uds zarf tools kubectl` does the same job:

   ```bash title="Install kubectl"
   KUBECTL_VERSION=v1.37.1
   curl -fsSLO "https://dl.k8s.io/release/${KUBECTL_VERSION}/bin/${os}/${ARCH}/kubectl" &&
     echo "$(curl -fsSL "https://dl.k8s.io/release/${KUBECTL_VERSION}/bin/${os}/${ARCH}/kubectl.sha256")  kubectl" | sha &&
     sudo install -m 0755 kubectl /usr/local/bin/kubectl
   ```

## Verification

Each command prints a version:

```bash title="Check the tools"
uds version
k3d version
kubectl version --client
```

A checksum mismatch stops the installation of that tool before `sudo install`
runs, so a tool that is not on your `PATH` was not installed.

## Other install routes

| Tool | Homebrew (macOS and Linux) | apt / dnf |
| --- | --- | --- |
| UDS CLI | `brew tap defenseunicorns/tap && brew install uds` | No repository. Each [release](https://github.com/defenseunicorns/uds-cli/releases/tag/v0.42.0) has `.deb` and `.rpm` files for `apt install ./<file>.deb` or `dnf install ./<file>.rpm` |
| k3d | `brew install k3d` | None |
| kubectl | `brew install kubernetes-cli` | The official [pkgs.k8s.io repository](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/#install-using-native-package-management) (`core:/stable:/v1.37`) |
| Docker | [Docker Desktop](https://docs.docker.com/desktop/) | Docker's official repositories for [Ubuntu](https://docs.docker.com/engine/install/ubuntu/), [Debian](https://docs.docker.com/engine/install/debian/), and [Fedora](https://docs.docker.com/engine/install/fedora/) |

Podman can build the images (`CONTAINER_RUNTIME=podman`), but only Docker is
tested.

## Troubleshooting

### A checksum check fails

**Problem:** The download does not match its published checksum.

**Symptom:** `sha256sum` or `shasum` prints `FAILED`, and `sudo install` does not
run.

**Solution:** Delete the downloaded file and run the block again. A repeated
failure means the download is corrupted or modified, so do not install it.

### A tool is installed but not found

**Problem:** The shell cannot find `uds`, `k3d`, or `kubectl`.

**Symptom:** `command not found` after a successful install.

**Solution:** Check that `/usr/local/bin` is on your `PATH`, then open a new
shell.

## Related documentation

- To work on this repository, [mise](https://mise.jdx.dev/) installs every
  pinned tool except Docker, including the linters and test tools in
  [`mise.toml`](../../mise.toml). Run `mise install`.
- For Linux shell and Python checks without installing them, `./dev/run` supplies
  them in a container. See [Development container](../development-container.md).
- [Tutorial: deploy on a local test cluster](../tutorial.md) uses these tools.
- [Deploy a release](deploy-a-release.md) uses the UDS CLI.
