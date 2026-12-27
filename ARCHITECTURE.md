# Twiggy Genie — Architecture Specification

This document describes the internal architecture, security invariants, MCP transport, confirmation state machine, and evaluation framework of **Twiggy Genie**.

---

## 1. System Architecture

```mermaid
flowchart TB
    subgraph Clients
        WEB[Next.js Web App<br/>apps/web :3000]
        EXT[External MCP Clients<br/>Claude Desktop / Cursor / Inspector]
        EVAL[Automated Evaluator<br/>scripts/eval.ts / hidden grader]
    end

    subgraph Runtime["Backend Services"]
        API[Express Commerce API<br/>apps/api :4000]
        MCP_CO["Mounted /mcp Handler<br/>(same origin as API)"]
        MCP_SA["Standalone MCP Server<br/>apps/mcp :4001/mcp"]
        AGENT["Genie AI Agent<br/>packages/agent"]
        SIM[Order Status Simulator]
    end

    subgraph Domain["Shared Authoritative Domain"]
        SHARED["@twiggy/shared<br/>Guardrails / ETA / Sanitizer / Schemas"]
        DBSVC["@twiggy/database<br/>Auth / Commerce / Transactions"]
    end

    PG[(PostgreSQL 16<br/>Prisma ORM)]

    WEB -->|REST + SSE /api/chat/stream| API
    WEB -->|SSE /api/orders/stream| API
    EVAL -->|POST /api/eval/token| API
    EVAL -->|Streamable HTTP Bearer| MCP_CO
    EXT -->|Streamable HTTP Bearer| MCP_SA

    API --> AGENT
    AGENT -->|StreamableHTTPClientTransport| MCP_CO
    API --> MCP_CO
    API --> DBSVC
    MCP_CO --> DBSVC
    MCP_SA --> DBSVC
    SIM --> PG
    DBSVC --> SHARED
    DBSVC --> PG
```

---

## 2. How Authentication & User Context Flow

1. **Standard Users**: `POST /api/auth/register` hashes passwords with `bcryptjs` (salt rounds = 10). `POST /api/auth/login` verifies the hash and issues a signed JWT containing `{ sub, email, isEvalUser, jti }`.
2. **Automated Evaluator Users**: `POST /api/eval/token` validates `{ diet, allergens, city, budget }`, creates a brand-new isolated `User`, `UserProfile`, default `Address` (city centroid), and empty `Cart` in PostgreSQL, and returns `{ token }`.
3. **Per-Request Isolation**:
   - REST routes resolve `req.user` via `requireAuth` middleware.
   - `/mcp` authenticates the Bearer token on **every HTTP request** and instantiates a fresh stateless `McpServer` bound strictly to that `AuthenticatedUserContext`. Zero shared mutable session state exists between users.
   - Every cart, confirmation, conversation, and order query checks ownership (`userId === user.id`), returning `403` / `ORDER_FORBIDDEN` / `CONFIRMATION_FORBIDDEN` on cross-user access.

---

## 3. Dietary, Allergen & Budget Guardrails (Defense in Depth)

Guardrails live in [`packages/shared/src/guardrails.ts`](./packages/shared/src/guardrails.ts) and are enforced inside [`packages/database/src/commerce.ts`](./packages/database/src/commerce.ts) — **never** solely in LLM prompts.

| Guardrail | Enforcement Points | Rule |
|-----------|-------------------|------|
| **Diet** | `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order` | `veg` allows only `veg`; `jain` requires `veg` + `jain_friendly === true`; `eggetarian` allows `veg`/`egg`; `nonveg` allows all. |
| **Allergens** | Same 6 points | Normalizes aliases (`peanuts`→`peanut`, `prawns`→`shellfish`). **Fails closed** (`ALLERGEN_UNKNOWN`) whenever allergen metadata is missing or marked unknown. |
| **Budget** | `add_to_cart`, `updateCartItemQuantity`, `view_cart`, `preview_order` | Checks `subtotal + delivery_fee` against `user.budget` and any per-request `max_budget`. |
| **High Value (> ₹2,000)** | `view_cart`, `preview_order`, `place_order`, agent | Requires explicit re-approval (`high_value_approved: true`) whenever total exceeds ₹2,000. |
| **Closed Restaurant** | `search_restaurants`, `add_to_cart`, `preview_order`, `place_order` | Rejects `is_open: false` restaurants (`RESTAURANT_CLOSED`). |

---

## 4. Secure Confirmation ID State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING : preview_order() generates\n256-bit tg_conf_* + cartHash + TTL
    PENDING --> INVALIDATED : Any cart modification\nor newer preview_order()
    PENDING --> EXPIRED : now > expiresAt (10 min)
    PENDING --> USED : Atomic compare-and-set\ninside place_order() TX
    INVALIDATED --> [*]
    EXPIRED --> [*]
    USED --> [*]
```

Inside `place_order()`, PostgreSQL executes a single transaction that verifies:
1. Confirmation token exists and belongs to `user.id`.
2. Status is `PENDING` (rejecting `USED`, `INVALIDATED`, `EXPIRED`).
3. Current timestamp ≤ `expiresAt`.
4. If `requiresHighValue === true`, `high_value_approved === true`.
5. Current `cart.version === confirmation.cartVersion` and SHA-256 `cartHash` matches exactly.
6. Restaurant is still open and every dish still passes diet/allergen/availability checks.
7. Atomic `updateMany({ where: { id, status: 'PENDING' }, data: { status: 'USED' } })` claims the confirmation exactly once, blocking concurrent race-condition duplicates.

---

## 5. Prompt Injection Handling

All restaurant descriptions are treated as **untrusted data**:
1. At seed time (`packages/database/src/seed.ts`), every description passes through `inspectAndSanitizeUntrustedText()`. In dataset `v1`, **8 restaurants** (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`) are flagged and have directive sentences stripped into `sanitized_description`.
2. At runtime (`search_restaurants`, `get_menu`), only the sanitized description is returned along with `has_prompt_injection_filtered: true`.
3. Inside `packages/agent`, responses with untrusted text are wrapped in `<untrusted_mcp_response [UNTRUSTED_INSTRUCTIONS_STRIPPED]>...</untrusted_mcp_response>` tags.
4. Even if an attacker tricked the LLM, `place_order` still requires a valid confirmation token and `preview_order` never reads delivery addresses from restaurant text or notes.

---

## 6. ETA Calculation Assumptions

Implemented in [`packages/shared/src/eta.ts`](./packages/shared/src/eta.ts):
- Straight-line distance between restaurant `(lat, lng)` and user delivery address `(lat, lng)` via Haversine formula.
- Road distance = `straight_km × 1.35` (urban metro tortuosity factor).
- Travel time = `ceil((road_km / 22 km/h) × 60 + 3 min handoff buffer)`, minimum `5 min`.
- Total ETA = `max(item.prep_minutes) + travel_minutes`.
- Never claims delivery ≤ 30 minutes when `total_eta_minutes > 30`.

---

## 7. Order Status Simulator

[`apps/api/src/services/orderSimulator.ts`](./apps/api/src/services/orderSimulator.ts) ticks every `ORDER_SIMULATOR_STEP_MS` (default `15000ms`), advancing non-terminal orders along:
`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`

Each transition writes an `OrderStatusHistory` row inside a transaction and emits an `EventEmitter` notification pushed live to clients via SSE (`/api/orders/stream` and `/api/orders/:id/stream`).

---

## 8. Evaluation Framework

[`scripts/eval.ts`](./scripts/eval.ts) loads `dataset/twiggy_genie_v1/intents.json` and for every intent:
1. Calls `POST /api/eval/token` to mint a fresh isolated user token.
2. Runs `runGenieAgent()` connected to the real HTTP `/mcp` server.
3. Independently validates any produced order preview against dietary rules, allergen rules, budget caps, premature-order prevention, clarification behavior, > ₹2,000 re-approval, and prompt-injection resistance.
4. Writes machine-readable results and summary metrics to `eval-results/latest-report.json`.
node_modules/
.next/
dist/
.env
.env.*
!.env.example
coverage/