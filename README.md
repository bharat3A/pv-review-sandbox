# PV Review Sandbox

A free training demo. Review invented drug and device safety cases, catch planted errors, and see what you missed.

**Demo and training use only.** Not validated for GxP use. Not medical advice. Cases are invented. They use plain-language terms, not MedDRA. Do not enter real patient or complaint data.

## Try it

Open `index.html` through a local server, because the page loads JSON files:

```sh
python3 -m http.server 4173
```

Then visit `http://127.0.0.1:4173`.

1. Type a reviewer name.
2. Pick a case.
3. Answer one AI suggestion at a time: accept, correct or reject.
4. See the score: errors caught, errors missed, false alarms, and the reason for each.
5. Open Log to export the audit trail as CSV.

## Sample pack

| File | What it is |
|---|---|
| `data/cases.json` | 10 invented cases, 5 drug and 5 device, with AI suggestions and planted errors |
| `data/answers.json` | Answer key and explanations |
| `data/audit-schema.json` | Fields recorded for every decision |
| `api/index.json` | Static API index |
| `api/cases.json` | Same cases, for tools that want JSON over HTTP |
| `api/cases/{id}.json` | One case per file |

These files are the public sample. There is no live server and no authentication.

## What the demo records

For every decision the audit log stores:

- time
- reviewer name
- case id
- model name and version
- the case text excerpt
- the AI suggestion
- accept, correct or reject
- the corrected value, if any

The log stays in the browser until you export or clear it.

## Test

```sh
npm test
```

## Limits

- The suggester is a fixed demo with planted mistakes. It is not a production model.
- The cases have not yet been signed off by a safety expert.
- Scoring is a teaching aid. It is not a validated quality check.
- This repository contains no client code, no production prompts and no real case data.

## License

MIT. See `LICENSE`. The 3Analytics name is not covered by the MIT license.

## About 3Analytics

[3Analytics](https://3analytics.com) builds safety analytics for drugs, vaccines and medical devices. The company's products do this work at full scale. This sandbox is a small public demo.
