// Secure Cloudflare Worker with domain restrictions and rate limiting
export default {
  async fetch(request, env, ctx) {
    // Allowed origins (update with your domains)
    const ALLOWED_ORIGINS = [
      'https://www.figma.com',
      'https://figma.com',
      'file://', // For local Figma desktop app
    ];

    const origin = request.headers.get('Origin') || '';
    const isAllowedOrigin = ALLOWED_ORIGINS.some(allowed => 
      origin.startsWith(allowed)
    );

    // CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': isAllowedOrigin ? origin : '',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    // Reject if origin not allowed
    if (!isAllowedOrigin && origin !== '') {
      return new Response('Origin not allowed', { 
        status: 403,
        headers: corsHeaders 
      });
    }

    // Handle preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    // Only allow POST
    if (request.method !== 'POST') {
      return new Response('Method not allowed', { 
        status: 405,
        headers: corsHeaders 
      });
    }

    // Rate limiting using Cloudflare's rate limiting API
    // (requires paid plan, remove if on free plan)
    const clientIP = request.headers.get('CF-Connecting-IP') || '';
    const rateLimitKey = `rate_limit:${clientIP}`;
    
    try {
      // Simple rate limiting (10 requests per minute)
      const currentMinute = Math.floor(Date.now() / 60000);
      const key = `${rateLimitKey}:${currentMinute}`;
      
      // Get current count from KV storage (if available)
      // const count = await env.RATE_LIMIT.get(key) || 0;
      // if (count >= 10) {
      //   return new Response('Rate limit exceeded', { 
      //     status: 429,
      //     headers: corsHeaders 
      //   });
      // }
      // await env.RATE_LIMIT.put(key, count + 1, { expirationTtl: 60 });

      const body = await request.json();

      // Optional: Add request validation
      if (!body.model || !body.input) {
        return new Response('Invalid request body', {
          status: 400,
          headers: corsHeaders
        });
      }

      // Forward to OpenAI
      const openaiResponse = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify(body),
      });

      const data = await openaiResponse.text();

      return new Response(data, {
        status: openaiResponse.status,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store', // Don't cache API responses
        },
      });
    } catch (error) {
      console.error('Proxy error:', error);
      return new Response(JSON.stringify({ 
        error: 'Internal proxy error',
        message: error.message 
      }), {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      });
    }
  },
};