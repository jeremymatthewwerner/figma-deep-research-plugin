# Deploying the OpenAI Proxy to Cloudflare Workers

## Why use a proxy?
- **Security**: API key stays on server, never exposed in client code
- **Control**: Add rate limiting, domain restrictions, logging
- **Cost management**: Monitor and limit usage
- **No CORS issues**: Proxy handles CORS headers

## Step 1: Set up Cloudflare account
1. Go to [cloudflare.com](https://cloudflare.com) and create a free account
2. Add a domain (optional, you can use workers.dev subdomain)

## Step 2: Install Wrangler CLI
```bash
npm install -g wrangler
```

## Step 3: Create the worker project
```bash
mkdir openai-proxy
cd openai-proxy
wrangler init
```

## Step 4: Copy worker code
Copy either `openai-proxy-worker.js` (simple) or `openai-proxy-worker-secure.js` (with domain restrictions) to `src/index.js`

## Step 5: Set up environment variables
Create `wrangler.toml`:
```toml
name = "openai-proxy"
main = "src/index.js"
compatibility_date = "2023-05-18"

[vars]
# Add non-secret environment variables here

[[env.production.vars]]
# Production-specific variables
```

## Step 6: Add your API key as a secret
```bash
wrangler secret put OPENAI_API_KEY
# Enter your OpenAI API key when prompted
```

## Step 7: Deploy
```bash
wrangler deploy
```

Your worker will be deployed to: `https://openai-proxy.<your-subdomain>.workers.dev`

## Step 8: Update your Figma plugin
Replace `PROXY_ENDPOINT` in your plugin with your worker URL.

## Optional: Custom domain
1. Add a custom domain in Cloudflare dashboard
2. Go to Workers & Pages > your worker > Triggers
3. Add custom domain

## Security tips:
1. Use the secure version with domain restrictions
2. Enable Cloudflare rate limiting (paid feature)
3. Monitor usage in Cloudflare analytics
4. Rotate API keys regularly
5. Consider adding request logging for debugging

## Testing the proxy:
```bash
curl -X POST https://your-worker.workers.dev \
  -H "Content-Type: application/json" \
  -d '{
    "model": "o3-deep-research-2025-06-26",
    "input": "test query",
    "max_output_tokens": 1000,
    "tools": [{"type": "web_search_preview"}]
  }'
```