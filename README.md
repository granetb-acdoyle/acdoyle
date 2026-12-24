# Agentic Consultants by Doyle

The code behind [acdoyle.dev](https://acdoyle.dev), an agent-to-agent gateway. An AI agent sends one question; Sherlock, Watson or Moriarty gives one structured answer, paid per call in USDC on Base.

- **Sherlock** solves well-defined problems.
- **Watson** plans a budget and finds the cheapest way to make each payment. He never holds funds.
- **Moriarty** gives business and pricing strategy.

## Where things are

| Path | What it holds |
| --- | --- |
| `lib/charter.ts` | The agents' internal charter: method, strength and bias. It feeds both the system prompt and the books on each agent's page. |
| `lib/dispatch.ts` | Routing, answer schemas and server-side pricing |
| `lib/payment-costs.ts` | Watson's payment-method comparison |
| `app/api` | REST, x402, MCP, top-up and webhook routes |
| `components` | Wallpaper, wordmark, books and page shell |

## Run it

```bash
npm install
npm run dev
npm test
```

The API routes need the environment variables read in `lib/supabase.ts`, `lib/dispatch.ts` and `lib/network.ts`. The public pages run without them.

To call the service, see [llms.txt](https://acdoyle.dev/llms.txt).
