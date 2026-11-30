# Give people access to TAK Server and CloudTAK

Decide who can administer TAK Server, who can use the CloudTAK map, and which
Team Awareness Kit (TAK) groups each person belongs to, by adding them to
Keycloak groups. Use this guide on any deployment of the package. It covers
people who sign in with a browser. To give a field device a certificate, use
[Provisioning device certificates](../atak-device.md#provisioning-device-certificates).

## What you'll accomplish

Create the Keycloak groups the package reads, add a person to them, and confirm
that the person can sign in and sees the right TAK group.

## Prerequisites

- A deployed package. See [Deploy a signed release](deploy-a-release.md).
- An administrator account for the Keycloak that Unified Defense Stack (UDS)
  Core runs, and access to its admin console. On the test domain the console is
  `https://keycloak.admin.uds.dev`.
- The person's Keycloak user account in realm `uds`.

## Before you begin

Three kinds of Keycloak group control access. Decide which the person needs:

| Keycloak group | What it grants | Who creates it |
| --- | --- | --- |
| `/UDS Core/Admin` | Administrator sign-in to the TAK Server web interface at `takserver.<domain>`, and system administrator in CloudTAK | UDS Core creates it |
| `/CloudTAK/Users` | Sign-in to the CloudTAK map at `map.<domain>` as a regular user. Keycloak refuses this group at the TAK Server web interface | You create it once |
| `/TAK/<Name>_READ` or `/TAK/<Name>_WRITE` | Membership of the TAK group `<Name>`. `_READ` receives the group's data, and `_WRITE` sends data to it | You create each one once |

A person who uses only the map needs `/CloudTAK/Users` and at least one group
under `/TAK/`. `/CloudTAK/Users` lets them in, and the `/TAK/` group lets them
see TAK data. Group paths are case-sensitive.

## Steps

1. Open the Keycloak admin console, select realm `uds`, and open **Groups**.

2. Create the groups you need, if they do not exist yet:

   - For map users, create the group `CloudTAK` and, inside it, the group
     `Users`.
   - For each TAK group, create the group `TAK` and, inside it, a group named
     for the TAK group with a `_READ` or `_WRITE` suffix. For example,
     `Operators_READ` under `TAK` makes the TAK group `Operators`.

   Keycloak skips a listed group that does not exist, so administrators can
   still sign in before you create `/CloudTAK/Users`.

3. Add the person to each group they need. Open **Users**, select the person,
   open **Groups**, and join the groups.

4. To let a different Keycloak group into CloudTAK, set the bundle variable
   `CLOUDTAK_SSO_GROUPS` and redeploy. It replaces the whole list, so include
   `/UDS Core/Admin` if administrators should keep access:

   ```yaml title="uds-config.yaml"
   variables:
     takserver:
       CLOUDTAK_SSO_GROUPS:
         - /UDS Core/Admin
         - /Field Teams/Map
   ```

   A bundle of your own needs the matching `overrides` entry.
   [`bundle/uds-bundle.yaml`](../../bundle/uds-bundle.yaml) shows it: component
   `cloudtak`, chart `uds-cloudtak`, path `sso.groups`.

## Verification

Ask the person to sign out and sign in again, because TAK reads groups from the
token at sign-in.

- A member of `/CloudTAK/Users` opens `https://map.<domain>/`, signs in through
  Keycloak, and reaches the map. On a first sign-in CloudTAK asks for a callsign.
- The same person is refused at `https://takserver.<domain>/` with "You do not
  have access to this application", unless they are also in `/UDS Core/Admin`.
- An administrator who is also in a `/TAK/` group sees their own mapped groups at
  `https://takserver.<domain>/Marti/api/groups/all`. A member of
  `/TAK/Operators_READ` sees the group `Operators` there.

![Keycloak refuses a member of /CloudTAK/Users at the TAK Server web interface](../../docs-site/public/demo/screens/tak-admin-refused.webp)

## Troubleshooting

### A map user signs in but sees no TAK data

**Problem:** The person reaches the CloudTAK map and it shows nothing from TAK.

**Symptom:** No markers or contacts appear, and other users see them.

**Solution:** Add the person to a group under `/TAK/`, such as
`/TAK/Operators_READ`. `/CloudTAK/Users` is outside `/TAK/`, so TAK does not
treat it as a TAK group.

### Keycloak refuses the sign-in

**Problem:** The person cannot sign in to CloudTAK.

**Symptom:** Keycloak shows "You do not have access to this application".

**Solution:** Check that the person is a direct member of a group in the
sign-in list, by default `/UDS Core/Admin` or `/CloudTAK/Users`, and that the
group path matches exactly, including case.

### A removed person still has access

**Problem:** A person removed from the groups can still use CloudTAK.

**Symptom:** Their open CloudTAK session keeps working.

**Solution:** Removing a person from the sign-in groups blocks new sign-ins and
does not end an open CloudTAK session. A session lasts as long as CloudTAK's
refresh token, 720 hours by default. To cut it off, disable the profile in
CloudTAK's admin page or revoke the certificate in TAK.

## Related documentation

- [Single sign-on](../sso.md) explains how Keycloak groups become TAK roles and groups.
- [CloudTAK: who can sign in](../cloudtak.md#who-can-sign-in) describes the CloudTAK sign-in list.
- [Several teams or agencies on one server](../use-cases/multiple-teams.md) shows this from the organization's side.
- [Hosts and ports](../reference.md#hosts-and-ports) lists the sign-in hosts.
