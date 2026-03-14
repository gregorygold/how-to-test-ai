# Agenta.ai Tracing Example — PayFlow Workshop

A minimal Node.js example showing how to add **Agenta.ai observability**
to a multi-layer LLM pipeline using OpenTelemetry.

## What you'll see in Agenta

Every message creates a **nested trace** with one span per layer:

```
chatPipeline  ← WORKFLOW  (top-level)
├── guard     ← TASK      did it block the message? why?
├── route     ← TASK      which topic was detected?
└── answer    ← LLM       Claude reply + token counts + latency
```

Open **https://eu.cloud.agenta.ai → Observability** and a new trace
appears within a few seconds of each request.

---

## Architecture

This mirrors the PayFlow multi-agent pipeline you've been testing all week:

| Layer | PayFlow file | This example |
|-------|-------------|--------------|
| Safety check | `core/guard.py` | `guard()` in `agenta_example.js` |
| Keyword routing | `core/orchestrator.py` | `route()` |
| LLM call | `core/synthesizer.py` | `answer()` |

---

## Setup (5 minutes)

### 1 · Install dependencies

```bash
npm install
```

### 2 · Get your Agenta API key

1. Go to **https://eu.cloud.agenta.ai**
2. Open **Settings → API Keys**
3. Click **Create new key** and copy it

### 3 · Create your `.env` file

```bash
cp .env.example .env
```

Fill in `.env`:

```
ANTHROPIC_API_KEY=sk-ant-...
AGENTA_API_KEY=<key from step 2>
AGENTA_HOST=https://eu.cloud.agenta.ai
```

### 4 · Run

```bash
npm start
```

The script fires 6 demo questions (one is intentionally blocked by the guard),
then drops into an interactive prompt.

---

## File structure

```
agenta_example/
├── instrumentation.js   ← OTel setup — MUST be imported first
├── agenta_example.js    ← main pipeline (guard → route → answer)
├── package.json
├── .env.example
└── README.md
```

---

## Key concepts

### `tracer.startActiveSpan(name, callback)`

This is the JavaScript equivalent of Python's `@ag.instrument()` decorator.
It creates a span for the duration of the callback function.

```js
function myStep(input) {
  return tracer.startActiveSpan('myStep', span => {
    span.setAttribute('agenta.span.kind', 'TASK');
    span.setAttribute('input.value', input);

    const result = doSomething(input);

    span.setAttribute('output.value', result);
    span.end();   // ← always call span.end()!
    return result;
  });
}
```

For async functions, the callback can be `async`:

```js
async function myLLMCall(prompt) {
  return tracer.startActiveSpan('myLLMCall', async span => {
    span.setAttribute('agenta.span.kind', 'LLM');
    // ... await API call ...
    span.end();
    return result;
  });
}
```

### Span kinds

| `agenta.span.kind` | Use for |
|--------------------|---------|
| `"WORKFLOW"` | Top-level function that wraps the whole pipeline |
| `"TASK"` | Individual processing steps (guard, router) |
| `"LLM"` | Direct LLM API calls — shows token counts in Agenta |

### Nesting is automatic

Because `tracer.startActiveSpan()` uses Node's async context propagation,
any span started inside another span's callback automatically becomes its child.
You don't need to pass parent span IDs manually.

### `instrumentation.js`

Sets up the OTel `TracerProvider` and points it at Agenta's OTLP ingest:

```
https://eu.cloud.agenta.ai/api/otlp/v1/traces
```

Authentication uses an `Authorization: ApiKey <key>` header.

---

## Extending this example

**Add a new layer** — wrap any function with `tracer.startActiveSpan()`:

```js
function retrieveContext(query, topic) {
  return tracer.startActiveSpan('retrieveContext', span => {
    span.setAttribute('agenta.span.kind', 'TASK');
    span.setAttribute('input.query', query);
    span.setAttribute('input.topic', topic);

    const docs = searchDocuments(query, topic);  // your retrieval logic

    span.setAttribute('output.count', docs.length);
    span.end();
    return docs;
  });
}
```

**Connect to the full PayFlow app** — import this tracer into the existing
Express handlers in `app/api/chat.js` and wrap the guard / orchestrator /
synthesizer calls using the same pattern.
