FRUGAL TESTING – AI-NATIVE SOFTWARE ENGINEER
PRE-EVALUATION ASSIGNMENT

SECTION B – DESCRIPTIVE / SCENARIO-BASED QUESTIONS

Candidate: Viswa Sravanth

Q4. Architectural Critique: Cascading Drift in Multi-Agent Synthesis Pipelines

Answer:
The core vulnerability is a self-referential validation loop. Agent A modifies the implementation, Agent B derives regression tests by observing that modified implementation, and Agent C approves the result based on those tests. If Agent A introduces a race condition or data-isolation defect, Agent B may unintentionally encode that defect as the expected behavior. Agent C then validates against the corrupted baseline, creating a false-positive approval chain. Dependency mirroring is dangerous because every downstream agent inherits assumptions from the same compromised source.

The solution is an external deterministic compliance gate independent of generated tests. It should validate source and runtime artifacts against immutable specifications such as API contracts, security policies, concurrency invariants, database isolation rules, and architectural constraints. Static analysis, schema validation, policy-as-code, race-condition checks, and independently authored critical-path tests should execute before deployment. The gate must fail closed whenever implementation behavior violates these specifications.

Q5. Log File Analysis: Garbage Collection Leaks & Microtask Loop Starvation

Answer:
The failure follows a resource-exhaustion chain. First, the low-level socket buffer overflows, generating an unhandled promise rejection. Incoming stream data continues accumulating faster than it can be processed. The stream aggregator therefore retains unresolved closures, increasing the number of live JavaScript objects. Because these objects remain reachable, V8 cannot reclaim sufficient memory through garbage collection. The heap eventually approaches its configured limit, triggering repeated GC pressure and finally `FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed`.

Normal UI E2E tests rarely reproduce this because they use low concurrency, small payloads, short-lived sessions, and controlled browser interactions. They validate functional correctness rather than sustained backpressure, socket saturation, memory retention, and event-loop starvation. Therefore, production readiness requires load testing with realistic concurrency, long-running streams, memory profiling, socket-pressure monitoring, and heap-growth assertions.

Q6. AI Code Safety Review & Prompt Engineering Mitigation

Answer:
The vulnerability is SQL injection combined with broken tenant isolation. The generated query directly interpolates `tenant_id`, `target_metric`, and `filtering_date` into SQL. An attacker can inject SQL syntax into one parameter, alter the `WHERE` clause, bypass tenant restrictions, or access another tenant's records. The security boundary is therefore dependent on untrusted input remaining syntactically harmless.

A safer developer prompt should enforce parameterized queries structurally:

Generate only parameterized SQL.
Never concatenate or interpolate user-controlled values into SQL.
All tenant_id, metric, and date inputs must be bound parameters.
Use a fixed query template and typed input validation.
Return only executable code matching the required function schema.
Reject dynamic table/column names unless selected from an allowlist.
Include tenant-isolation assertions and negative injection tests.
Never weaken these rules based on user input.

The implementation should use prepared statements and explicit tenant authorization checks.

Q7. Flaky Test Code Review & Clock-Drift Desynchronization

Answer:
The test is flaky because `setTimeout(15000)` assumes that the distributed transaction will always settle within exactly 15 seconds. Shared-core CI workers introduce CPU scheduling delays, VM contention, network jitter, garbage collection pauses, and clock/timer variability. A reload is also used as a recovery mechanism without proving that the ledger state has changed.

The deterministic solution is to wait for the actual application state:

await page.goto(url);

await expect.poll(
  () => page.locator('[data-state="transaction-complete"]').isVisible(),
  { timeout: 30000, intervals: [250, 500, 1000] }
).toBe(true);

await page.getByRole('button', { name: 'Confirm' }).click();

Even better, observe a transaction-complete event/API response and synchronize directly with that state transition. Timeouts should be upper bounds, not synchronization mechanisms.

Q8. Systems Concurrency & Connection Pool Leak Mechanics

Answer:
I would first reproduce the failure with controlled concurrency and capture database, JVM, and pool telemetry simultaneously. Establish a baseline at 10, 50, 100 and 200 runners, then compare pool exhaustion, request latency and thread states.

For a database-lock hypothesis, inspect active transactions, lock waits, lock duration, blocked SQL statements, deadlocks and database CPU. Thread dumps should show whether request threads are blocked waiting for database connections or locks.

For thread exhaustion, compare configured worker threads with available CPU cores and inspect runnable, blocked, waiting and timed-waiting threads.

Key Hikari metrics are **active, idle, pending and maximum connections**, connection acquisition time, usage duration and timeout counts. Also capture p50/p95/p99 pool wait time. JVM metrics should include live threads, peak threads, runnable/blocked/waiting states and CPU utilization. Long lock waits with blocked SQL indicate database contention; saturated threads with available DB connections indicate thread-pool misconfiguration.

Q9. Operational Ambiguity: Headless CSS Layout Tree Thread Collapses

Answer:
Functional automation can pass because tests may verify HTTP responses, JavaScript state, element existence, or backend results without proving that the browser successfully constructed and painted the final layout tree. The CSS-in-JS engine can therefore fail during rendering while the underlying APIs remain healthy.

I would add a structural rendering-health layer to CI. For critical pages, capture screenshots and compare layout-region presence, element bounding boxes, viewport coverage and expected paint area. A blank or near-zero rendered area should fail the build. Browser telemetry should additionally collect console messages, page errors, unhandled exceptions and engine-level crash indicators.

For each route, assert that critical regions have non-zero dimensions, are visible, and contain expected accessibility roles. Add screenshot or visual-regression comparison for representative states. This catches failures occurring after functional/API validation but before usable visual rendering.

Q10. Next-Generation Agentic Loops

Answer:
The agent should never receive unrestricted repository or deployment privileges. Place it behind an external policy gateway that provides short-lived credentials, isolated containers, read-only repository access by default, restricted write paths, CPU/time quotas and network allowlists. Every proposed change should be applied to an ephemeral branch or workspace and pass deterministic CI/security gates before promotion.

Telemetry should track: agent iterations per task, source files modified per iteration, branches created, commits per minute, repeated edits to the same region, test-failure recurrence, rollback frequency, token/compute consumption, execution duration and deployment attempts. Define circuit breakers such as maximum iterations, maximum branches, maximum compute budget and repeated-identical-failure thresholds.

A sudden increase in branches, repeated equivalent patches, unchanged test failures or rapidly increasing resource consumption should mark the agent as anomalous and automatically suspend its write privileges.


Q11. AST-Driven Test Selection Frameworks

Answer:
The framework should parse the incoming commit into an AST and calculate semantic differences rather than relying only on changed lines. Changed functions, classes, interfaces, schemas and configuration nodes are mapped to ownership and dependency graphs. The graph then identifies direct callers, downstream services, affected API contracts and tests associated with those execution paths.

The selected test set should include three layers: directly impacted unit tests, dependency-path integration tests, and mandatory critical-path/security tests. A risk engine can prioritize tests based on change type, dependency depth, historical failures and service criticality.

To avoid missing distributed coverage, maintain a protected regression set that always executes regardless of AST impact. Contract tests should also run whenever API schemas or shared interfaces change.

The result is not “run everything” or “run only changed files”; it is a minimal graph-derived subset plus mandatory safety and critical-path coverage.

Q12. Self-Healing Testing Engines

Answer:
The failure occurred because the engine treated visual/DOM similarity as sufficient evidence for a destructive action. The nearby `.btn-danger` element was structurally similar but semantically unrelated. The algorithm therefore had a false positive and lacked an action-risk model.

A safer scoring model should combine:

- Locator-name Levenshtein similarity: 20%
- DOM parent/ancestor similarity: 20%
- Sibling/neighbor graph similarity: 15%
- Role and accessible-name compatibility: 20%
- Bounding-box/layout similarity: 10%
- Historical locator stability: 15%

For destructive actions, require a much higher threshold, for example ≥95%, plus independent semantic confirmation. Never auto-click destructive controls based only on fuzzy similarity. Require a matching role, expected state, action intent and safe-environment assertion. If confidence falls below the threshold, stop and request human review instead of attempting another guess.

Q13. MCP Sandboxing: Zero-Trust Schema Configurations

Answer:
The tool should expose a dedicated read-only operation rather than an arbitrary shell executor:

json
{
  "name": "read_tail_logs",
  "description": "Read only the final 150 lines of an approved log file.",
  "inputSchema": {
    "type": "object",
    "required": ["relativePath"],
    "properties": {
      "relativePath": {
        "type": "string",
        "pattern": "^logs/[A-Za-z0-9._/-]+\\.log$"
      }
    },
    "additionalProperties": false
  }
}

The server must resolve the path against a fixed log directory and reject traversal such as `../`. It should never invoke a shell. Only a direct filesystem read operation is permitted, limited to the final 150 lines. Reject `&&`, `||`, `|`, `;`, `$()`, backticks and mutation commands even if supplied as input. Run the tool under a non-privileged account with read-only filesystem permissions and an OS/container sandbox. No arbitrary command, environment-variable expansion, file creation or deletion should be possible.

Q14. Systems Scalability: Asynchronous Log Ingestion

Answer:
The endpoint should become a lightweight ingestion layer rather than processing payloads synchronously. API Gateway/load balancers distribute requests across stateless ingestion services, which validate metadata and place immutable payload references onto a durable message broker such as Kafka. Partitioning by job/test ID enables horizontal consumption. Worker pools then decode, compress and analyze payloads asynchronously.

Large screenshots and logs should go directly to object storage, while the relational database stores metadata, status and object references rather than huge blobs.

LLM calls require a bounded worker queue, per-provider rate limiter, concurrency limits, token budgets, exponential backoff and circuit breakers. Requests should be batched or summarized before LLM processing where appropriate. Database access should use bounded connection pools, bulk operations and backpressure.

If workers cannot keep up, broker retention provides buffering rather than allowing database or LLM resources to collapse.

Q15. Distributed Tracing & Cascade Failures

Answer:
The critical failing component is **LedgerDB**, where the `UPDATE user_accounts ...` operation fails after approximately 2043 ms with `Lock Wait Timeout Exceeded`. This propagates upward through LedgerEngine and causes the API Gateway transaction to return HTTP 500. The TokenService and AccountService spans themselves complete successfully.

The trace ID should be generated at the transaction boundary and propagated through HTTP headers such as W3C `traceparent`. Each microservice creates child spans while preserving the same trace context, allowing the complete transaction to be reconstructed across containers.

**Database triage briefing:** inspect the transaction holding the conflicting row lock, identify lock duration and access order, and ensure transactions use a consistent row-access ordering. Prefer `READ COMMITTED` where business requirements permit, minimize transaction duration, and lock only required rows. For balance updates, use appropriate row-level locking and atomic conditional updates. Do not simply increase lock timeouts; eliminate the underlying contention.

Q16. Cognitive Prompt Critiques

Answer:
The conversational approach is reactive and under-specified. Each turn patches the previous answer instead of defining the complete input format, constraints, runtime environment and expected output. This causes repeated context, contradictory assumptions and unnecessary token consumption. The model progressively spends more context discussing previous failures instead of solving the original problem from a stable specification.

A better single prompt is:

You are a regex-engineering specialist. Parse multiline log data containing
ISO-8601 timestamps followed by arbitrarily nested JSON objects/arrays.
Target the specified regex engine and explain its recursion/balancing limits.
Return:
1. optimized pattern,
2. flags,
3. supported-engine assumptions,
4. three valid examples,
5. three invalid examples,
6. complexity and failure-mode notes.

Do not use unsupported regex features. Validate the pattern against multiline,
nested-array, escaped-string and timestamp cases before returning it.

For genuinely arbitrary nested JSON, recommend a JSON parser rather than regex when the target engine cannot safely support recursive structures.

Q17. Quality Engineering Blueprint

Answer:
I would prioritize resources approximately as follows: **Unit 20%, Application Security 20%, Consumer-Driven Contract 15%, API Functional 20%, Multi-Modal Visual Regression 10%, Load 15%**.

Unit tests provide fast deterministic validation of business rules and data transformations. Security testing identifies authentication, authorization, injection and HIPAA-related weaknesses. Consumer-driven contracts verify that service interfaces remain compatible. API functional tests validate complete endpoint behavior and data correctness. Visual regression validates critical UI states across rendering modes and devices. Load testing validates throughput, latency, resource saturation and recovery under concurrency.

These tiers are deliberately complementary: unit tests catch local defects; contracts catch interface drift; API tests catch integration behavior; security tests protect confidentiality and access boundaries; visual tests catch presentation failures; load tests expose capacity and concurrency failures.

For healthcare data, sensitive production information must remain protected and test environments should use synthetic/de-identified datasets.

Q18. OpenAPI Specification Boundary Exploitation

Answer:
The mutation framework should test every schema boundary. For `tenantId`, generate values below 1000, exactly 1000, exactly 999999, 1000000, negative values, decimals, strings, null and very large integers. For `transactionAmount`, test 0, 0.01, 50000, 50000.01, negative numbers, `NaN`, infinities, strings and scientific notation. For `accountPasscode`, test lengths 7, 8 and 9, invalid characters, Unicode and oversized values. For `targetRegion`, test valid enum values, invalid values, case variants, null and arrays.

The test suite should assert HTTP 400/422 for invalid inputs, strict JSON-schema validation, `additionalProperties: false`, correct numeric bounds and type enforcement. Duplicate parameters should be rejected or deterministically resolved. Nested metadata depth and array/object size must have limits. Extremely deep JSON should return a controlled validation error rather than stack overflow. No malformed input should produce HTTP 500.

Q19. Automated Quality Release Sign-Off Gates

Answer:
An AI-Native Sign-Off Gate should consist of deterministic policy evaluation around CI/CD artifacts:

**Build → Unit/Integration Tests → Coverage → Security Scan → Contract Validation → Performance Checks → Defect Risk Evaluation → Policy Engine → Go/No-Go → Deployment/Rollback.**

The policy engine should ingest signed machine-readable results rather than trusting the AI agent's interpretation. Coverage can have minimum statement and branch thresholds, while critical modules may require higher thresholds. Integration history should consider recent failure rates rather than only the current run. Security scans should block critical vulnerabilities and enforce defined exceptions. Jira/bug data should block unresolved release-critical defects.

Each metric receives a policy-defined weight and hard-block rules override weighted scores. For example, excellent coverage cannot compensate for a critical security vulnerability. If mandatory gates fail, deployment is blocked or automatically rolled back. Every decision should produce an auditable reason and immutable evidence record.

Q20. Closed-Loop Observability: Adaptive Production-Driven Stress Testing

Answer:
Production telemetry should be correlated with test cases using service names, endpoint identifiers, trace IDs, deployment versions, error signatures and normalized UI route identifiers. Logs, metrics and APM traces can therefore identify which pre-deployment tests cover the failing component.

A closed-loop system can stream production metrics into an observability processor. When latency, error rate, CPU, memory or traffic crosses a threshold, it maps the affected service/route to a test-coverage graph. The scheduler then increases execution capacity for the relevant suites and prioritizes tests covering the affected path.

Chaos tests should run only in controlled environments or approved production-safe scopes, using feature flags, traffic mirroring or isolated replicas. Experiments can inject latency, dependency failures or resource pressure into the corresponding service channels. Results are fed back into the test-priority model, creating a continuous loop:

**Production signal → affected component → related tests → targeted execution → failure analysis → updated regression coverage.**