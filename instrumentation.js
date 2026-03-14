/**
 * instrumentation.js
 * ==================
 * Agenta.ai OpenTelemetry setup for Node.js.
 *
 * IMPORTANT: This file must be imported FIRST — before any other app code —
 * so the tracer is registered before any spans are created.
 *
 *   import './instrumentation.js';   // ← always first line in agenta_example.js
 *
 * How it works
 * ------------
 * Agenta.ai speaks standard OpenTelemetry (OTel).
 * This file creates an OTel TracerProvider and points it at Agenta's
 * OTLP ingest endpoint:  https://eu.cloud.agenta.ai/api/otlp/v1/traces
 *
 * Every span created with tracer.startActiveSpan() is automatically
 * exported to your Agenta project in real time.
 */

import * as opentelemetry from '@opentelemetry/api';
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node';
import { SimpleSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { Resource } from '@opentelemetry/resources';
import { SEMRESATTRS_SERVICE_NAME } from '@opentelemetry/semantic-conventions';

// ── Read config from environment ──────────────────────────────────────────────
const AGENTA_API_KEY = process.env.AGENTA_API_KEY;
const AGENTA_HOST    = process.env.AGENTA_HOST ?? 'https://eu.cloud.agenta.ai';

if (!AGENTA_API_KEY) {
  throw new Error('AGENTA_API_KEY is not set. Copy .env.example → .env and add your key.');
}

// ── OTLP exporter — sends spans to Agenta ────────────────────────────────────
const exporter = new OTLPTraceExporter({
  url: `${AGENTA_HOST}/api/otlp/v1/traces`,
  headers: {
    // Agenta authenticates via this header
    Authorization: `ApiKey ${AGENTA_API_KEY}`,
  },
});

// ── Tracer provider ───────────────────────────────────────────────────────────
const provider = new NodeTracerProvider({
  resource: new Resource({
    // This name appears as the service label in Agenta's UI
    [SEMRESATTRS_SERVICE_NAME]: 'payflow-agenta-example',
  }),
});

// SimpleSpanProcessor sends each span immediately (good for demos).
// For production use BatchSpanProcessor instead.
provider.addSpanProcessor(new SimpleSpanProcessor(exporter));
provider.register();

// Export the tracer so agenta_example.js can call tracer.startActiveSpan()
export const tracer = opentelemetry.trace.getTracer('payflow');

console.log(`[Agenta] Tracing → ${AGENTA_HOST}`);
