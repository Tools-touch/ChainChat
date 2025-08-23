# Python Server (converted from Node.js)

## Setup
1. Python 3.10+
2. Install deps:
   ```bash
   pip install -r requirements.txt
   ```

## Environment (.env)
Copy `.env` next to `server/index.py` or export as environment variables:

- `PORT` (default `8787`)
- `RPM` per-IP requests per minute for `/chat` (default `60`)
- `DAILY_TOKENS` daily character budget per address (default `20000`)
- `RPC` Ethereum JSON-RPC endpoint
- `CONTRACT` Contract address exposing `isActive(address) -> bool`
- `DEEPSEEK_KEY` DeepSeek API key

### Local testing (no external calls)
Set:
```
export MOCK_CHAIN=1
export MOCK_AI=1
```
Then:
```
python server/index.py
```

## API
- `GET /health` -> `{ ok: true }`
- `GET /access/status?address=0x...` -> `{ ok, active, used, daily_limit }`
- `POST /chat` with header `x-address: 0x...` and body `{ model?, messages, max_tokens?, temperature? }`
  -> `{ ok: true, data }`

