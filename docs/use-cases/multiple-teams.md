<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Use case: several teams or agencies on one server

A multi-agency event, or one organization with separate teams, needs each team
to see its own data, with some people able to use only the map and a few able to
administer the server. This page explains how TAK Server on Unified Defense
Stack (UDS) supports that, what to set up, and where its limits are. The
situation is an illustration. The package is checked by its automated tests on
test clusters, and it has not been validated in a field exercise.

## How the package supports it

Access comes from Keycloak groups, so the identity provider you already run with
UDS Core decides who gets in and which Team Awareness Kit (TAK) groups each
person belongs to. Nobody shares an account.

| Keycloak group | What it grants |
| --- | --- |
| `/UDS Core/Admin` | Sign-in to the TAK Server web interface as an administrator, and to CloudTAK as a system administrator |
| `/CloudTAK/Users` | Sign-in to the CloudTAK map as a regular user. Keycloak refuses this group at the TAK Server web interface |
| `/TAK/<Team>_READ` | Membership of the TAK group `<Team>`, receiving its data |
| `/TAK/<Team>_WRITE` | Membership of the TAK group `<Team>`, sending data to it |

```mermaid
%%{init: {"htmlLabels": false}}%%
flowchart LR
  subgraph kc["Keycloak groups"]
    admin["/UDS Core/Admin"]
    users["/CloudTAK/Users"]
    engine["/TAK/Engine_READ"]
    medic["/TAK/Medic_WRITE"]
  end
  admin --> takadmin["TAK Server administrator"]
  admin --> ctadmin["CloudTAK system administrator"]
  users --> map["CloudTAK map user"]
  engine --> g1["TAK group Engine: receives"]
  medic --> g2["TAK group Medic: sends"]
```

The group names `Engine` and `Medic` are examples. You choose the names. Each
person who signs in to CloudTAK gets a TAK certificate of their own with their
own TAK groups, so TAK Server applies its group rules to that person.

![Keycloak refuses a member of /CloudTAK/Users at the TAK Server web interface](../../docs-site/public/demo/screens/tak-admin-refused.webp)

[![Demo clip: a member of /CloudTAK/Users signs in to CloudTAK and is refused at the TAK web UI](../../docs-site/public/demo/demo-clip-cloudtak-user.jpg)](https://github.com/jonathanagustin/uds-takserver/releases/download/demo-run-44802574418-attempt-1/demo-clip-cloudtak-user.mp4)

## What to set up

1. Decide the TAK group names, one for each team that should see its own data.
2. [Give people access](../how-to/manage-access.md): create the Keycloak groups
   and add each person to the ones they need.
3. Give each device a certificate that names its TAK groups. See
   [Provisioning device certificates](../atak-device.md#provisioning-device-certificates).
4. To let a different Keycloak group into the map, set `CLOUDTAK_SSO_GROUPS`.
   The access guide has the setting.

## How to check it works

Sign in to the map as a member of one team and confirm you see that team's data
and not another team's. A member of `/CloudTAK/Users` alone is refused at
`https://takserver.<domain>/`.

## Limits

- TAK Server checks the signature of a Keycloak token and not its issuer or
  audience. [What TAK does not check](../sso.md#what-tak-does-not-check) lists
  the gaps to plan for.
- Removing a person from a group blocks new sign-ins and does not end a CloudTAK
  session that is already open. A session lasts as long as CloudTAK's refresh
  token, 720 hours by default.
- TAK Server uses one identity provider. A second one is not a failover.

## Related documentation

- [Single sign-on](../sso.md) explains how group names become TAK groups.
- [CloudTAK: who can sign in](../cloudtak.md#who-can-sign-in)
- [A command post and field teams share one map](command-post-and-field-teams.md)
- [All use cases](../use-cases.md)
