# Network Config Set

Clash Verge Rev extend scripts and routing rules that normalize subscription nodes, rebuild proxy groups, rewrite routing rules, and attach external proxy providers.

## Language

**Proxy Matcher**:
A named set of case-insensitive keywords and boundary-checked ASCII codes used to classify, include, exclude, or rank subscription nodes and **External Proxy Provider** nodes (such as geographic regions like `US`/`JP` or protocol attributes like `V6`).
_Avoid_: Region rule, proxy name rule, region map

**Main Proxy Group**:
The single unified outbound `select` group rebuilt by the global extend script to hold all kept, region-ranked subscription nodes (and any attached **External Proxy Providers**).
_Avoid_: Default proxy group, primary policy

**Region Proxy Group**:
A `select` group restricted to nodes classified into one geographic **Proxy Matcher** (such as `US`, `JP`, or `HK`), explicitly configured for whether it participates in default **Service Proxy Group** options and whether **External Proxy Providers** attach to it.
_Avoid_: Area group, country group

**Service Proxy Group**:
A `select` group dedicated to a specific application or service (such as AI, Gemini, TikTok, YouTube, Google, PayPal, or BiliBili) whose options compose the **Main Proxy Group**, eligible **Region Proxy Groups**, or `DIRECT`.
_Avoid_: Select group, app group

**Wrapper Group**:
A group from the original subscription profile whose first proxy entry is a terminal built-in policy (`DIRECT`, `REJECT`, or `REJECT-DROP`), collapsed directly to that policy when rules are rewritten.
_Avoid_: Direct group, reject group

**External Proxy Provider**:
A `proxy-providers` entry supplied by a profile's extend config and attached by the profile extend script to the **Main Proxy Group** and opted-in **Region Proxy Groups** with a source prefix and Mihomo `regexp2` filter.
_Avoid_: External subscription, extra provider

**Shared Rule Set**:
An ordered collection of traffic matching conditions for a service shared by Clash/Mihomo and Quantumult X. Each platform may add its own conditions and route matching traffic through different policies.
_Avoid_: Shared policy, shared **Rule Provider**

**Rule Provider**:
A named `rule-providers` ruleset source referenced by `RULE-SET` routing rules and pruned if unreferenced after rule rewriting.
_Avoid_: Ruleset source
