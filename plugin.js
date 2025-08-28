"use strict";
// If using TS, compile to plugin.js. Otherwise convert types to JSDoc or use JS directly.
// Polyfill for TextDecoder if not available
if (typeof TextDecoder === 'undefined') {
    // Use 'window' in browser environments, 'self' in workers, or create on global scope
    const globalScope = (function () {
        if (typeof window !== 'undefined')
            return window;
        if (typeof self !== 'undefined')
            return self;
        return {}; // Fallback to empty object
    })();
    globalScope.TextDecoder = class TextDecoder {
        decode(buffer) {
            let result = '';
            for (let i = 0; i < buffer.length; i++) {
                result += String.fromCharCode(buffer[i]);
            }
            return result;
        }
    };
}
figma.showUI(__html__, { width: 520, height: 680 });
console.log('Plugin UI loaded');
// Configuration: Toggle between direct API access and Cloudflare proxy
const USE_PROXY = false; // Set to true to use Cloudflare proxy, false for direct API
// Direct API access (not recommended for production)
const OPENAI_API_KEY = "YOUR_OPENAI_API_KEY"; // Replace with your API key
const OPENAI_DEEP_RESEARCH_ENDPOINT = "https://api.openai.com/v1/responses";
// Cloudflare Worker proxy for secure API access
const PROXY_ENDPOINT = "https://your-worker.your-subdomain.workers.dev"; // <- Replace with your Cloudflare Worker URL
// ---------- Helpers: node creation ----------
function setAutoLayout(frame, direction, gap = 8, padding = 16) {
    frame.layoutMode = direction;
    frame.itemSpacing = gap;
    frame.paddingTop = frame.paddingRight = frame.paddingBottom = frame.paddingLeft = padding;
    frame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
    frame.strokes = [{ type: 'SOLID', color: { r: 0.9, g: 0.9, b: 0.9 } }];
    frame.strokeWeight = 1;
    frame.cornerRadius = 12;
    frame.counterAxisSizingMode = "AUTO";
    frame.primaryAxisSizingMode = "AUTO";
}
function createText(txt, fontSize = 14, bold = false) {
    const node = figma.createText();
    // Load a default font before editing characters
    return figma.loadFontAsync({ family: "Inter", style: bold ? "Bold" : "Regular" })
        .then(() => {
        node.characters = txt;
        node.fontSize = fontSize;
        return node;
    });
}
function createInput(label, id) {
    const wrap = figma.createFrame();
    setAutoLayout(wrap, "VERTICAL", 4, 0);
    wrap.fills = [];
    const labelNode = figma.createText();
    const inputShape = figma.createFrame();
    // label
    // (fire and forget; ensure font later)
    labelNode.characters = label;
    labelNode.fontSize = 12;
    labelNode.opacity = 0.8;
    // input box
    setAutoLayout(inputShape, "HORIZONTAL", 0, 8);
    inputShape.fills = [{ type: 'SOLID', color: { r: 0.98, g: 0.98, b: 0.98 } }];
    inputShape.strokes = [{ type: 'SOLID', color: { r: 0.85, g: 0.85, b: 0.85 } }];
    inputShape.strokeWeight = 1;
    inputShape.cornerRadius = 8;
    inputShape.resizeWithoutConstraints(280, 36);
    // placeholder text
    const placeholder = figma.createText();
    placeholder.characters = "";
    placeholder.opacity = 0.6;
    placeholder.fontSize = 12;
    inputShape.appendChild(placeholder);
    wrap.appendChild(labelNode);
    wrap.appendChild(inputShape);
    // store meta for later reads
    wrap.setPluginData("type", "INPUT");
    wrap.setPluginData("inputId", id);
    inputShape.setPluginData("inputId", id);
    return wrap;
}
function createButton(label, id, action) {
    const button = figma.createFrame();
    setAutoLayout(button, "HORIZONTAL", 8, 10);
    button.fills = [{ type: 'SOLID', color: { r: 0.13, g: 0.13, b: 0.95 } }];
    button.cornerRadius = 12;
    const txt = figma.createText();
    txt.characters = label;
    txt.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
    txt.fontSize = 12;
    button.appendChild(txt);
    button.setPluginData("type", "BUTTON");
    button.setPluginData("buttonId", id);
    if (action)
        button.setPluginData("action", action);
    // clickable behavior via selection + run
    // Note: For proper interaction, users should select the button and re-run the plugin
    // button.reactions = [{
    //   action: { type: "NODE", destinationId: null }, // no page jump
    //   trigger: { type: "ON_CLICK" }
    // }];
    return button;
}
function parseKV(s) {
    const out = {};
    // supports key:value and key:'value with spaces'
    const rx = /(\w+)\s*:\s*(?:'([^']*)'|(\S+))/g;
    let m;
    while ((m = rx.exec(s))) {
        out[m[1]] = (m[2] || m[3] || "").trim();
    }
    return out;
}
function parseDSL(spec) {
    const lines = spec.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const tokens = [];
    for (const line of lines) {
        if (line.startsWith('FRAME')) {
            const kv = parseKV(line.slice('FRAME'.length));
            tokens.push({
                kind: 'FRAME',
                title: kv.title,
                layout: kv.layout || 'vertical',
                gap: kv.gap ? Number(kv.gap) : 8,
                padding: kv.padding ? Number(kv.padding) : 16
            });
        }
        else if (line.startsWith('TEXT')) {
            const m = line.match(/TEXT\s+'([^']*)'(.*)$/);
            const value = m ? m[1] : line.replace(/^TEXT\s+/, '');
            const kv = m ? parseKV(m[2] || '') : {};
            tokens.push({
                kind: 'TEXT',
                value: value,
                size: kv.size ? Number(kv.size) : 14,
                bold: kv.bold === 'true'
            });
        }
        else if (line.startsWith('INPUT')) {
            const kv = parseKV(line.slice('INPUT'.length));
            if (!kv.id)
                throw new Error('INPUT requires id:');
            tokens.push({ kind: 'INPUT', id: kv.id, label: kv.label || kv.id });
        }
        else if (line.startsWith('BUTTON')) {
            const kv = parseKV(line.slice('BUTTON'.length));
            if (!kv.id || !kv.label)
                throw new Error('BUTTON requires id: and label:');
            tokens.push({ kind: 'BUTTON', id: kv.id, label: kv.label, action: kv.action });
        }
        else {
            throw new Error('Unknown DSL line: ' + line);
        }
    }
    return tokens;
}
// ---------- Build UI from tokens ----------
async function buildUI(tokens) {
    const rootFrame = figma.createFrame();
    let layout = "VERTICAL";
    let gap = 12, padding = 16;
    let title = "Generated UI";
    // find FRAME first (optional)
    const frameToken = tokens.find(t => t.kind === 'FRAME');
    if (frameToken) {
        title = frameToken.title || title;
        layout = (frameToken.layout === 'horizontal') ? 'HORIZONTAL' : 'VERTICAL';
        gap = frameToken.gap !== undefined ? frameToken.gap : gap;
        padding = frameToken.padding !== undefined ? frameToken.padding : padding;
    }
    setAutoLayout(rootFrame, layout, gap, padding);
    rootFrame.name = title;
    // sequentially append other tokens
    for (const t of tokens) {
        if (t.kind === 'FRAME')
            continue;
        if (t.kind === 'TEXT') {
            const n = await createText(t.value, t.size, t.bold);
            rootFrame.appendChild(n);
        }
        else if (t.kind === 'INPUT') {
            const n = createInput(t.label || t.id, t.id);
            rootFrame.appendChild(n);
        }
        else if (t.kind === 'BUTTON') {
            const n = createButton(t.label, t.id, t.action);
            rootFrame.appendChild(n);
        }
    }
    // place on canvas
    const { x, y } = figma.viewport.center;
    rootFrame.x = x;
    rootFrame.y = y;
    figma.currentPage.appendChild(rootFrame);
    figma.viewport.scrollAndZoomIntoView([rootFrame]);
    return rootFrame;
}
// Collect input values from generated UI
function readInputs(container) {
    const values = {};
    const walk = (n) => {
        if ('children' in n) {
            for (const c of n.children)
                walk(c);
        }
        if (n.getPluginData('type') === 'INPUT') {
            const id = n.getPluginData('inputId');
            // find first child text node inside input frame for text content (placeholder stands in for value here)
            const inputBox = ('children' in n && n.children[1] && 'children' in n.children[1]) ? n.children[1] : null;
            let value = "";
            if (inputBox && 'children' in inputBox) {
                const tx = inputBox.children.find(k => k.type === 'TEXT');
                value = tx ? tx.characters : "";
            }
            values[id] = value;
        }
    };
    walk(container);
    return values;
}
// Simple way to “set” an input value (e.g., from UI message)
async function setInputValue(container, id, value) {
    const walk = async (n) => {
        if ('children' in n) {
            for (const c of n.children)
                await walk(c);
        }
        if (n.getPluginData('type') === 'INPUT' && n.getPluginData('inputId') === id) {
            const inputBox = ('children' in n && n.children[1] && 'children' in n.children[1]) ? n.children[1] : null;
            if (!inputBox)
                return;
            const tx = inputBox.children.find(k => k.type === 'TEXT');
            if (tx) {
                await figma.loadFontAsync({ family: "Inter", style: "Regular" });
                tx.characters = value;
            }
        }
    };
    await walk(container);
}
// Keep a reference to the last built container
let lastContainer = null;
// Helper to parse SSE (Server-Sent Events) data
function parseSSEChunk(chunk) {
    const events = [];
    const lines = chunk.split('\n');
    for (const line of lines) {
        if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();
            if (data === '[DONE]')
                continue;
            try {
                events.push(JSON.parse(data));
            }
            catch (e) {
                console.error('Error parsing SSE data:', e);
            }
        }
    }
    return events;
}
// Helper to poll for response status
async function pollForResponse(responseId, headers) {
    const pollEndpoint = USE_PROXY ? `${PROXY_ENDPOINT}/${responseId}` : `${OPENAI_DEEP_RESEARCH_ENDPOINT}/${responseId}`;
    const maxPolls = 60; // Poll for up to 5 minutes (60 * 5 seconds)
    let pollCount = 0;
    while (pollCount < maxPolls) {
        const pollRes = await fetch(pollEndpoint, {
            method: "GET",
            headers
        });
        if (!pollRes.ok) {
            throw new Error(`Failed to poll response: ${pollRes.status}`);
        }
        const data = await pollRes.json();
        console.log(`Poll ${pollCount + 1}: Status = ${data.status}`);
        // Check if complete
        if (data.status === 'completed') {
            return data;
        }
        // Update UI with progress
        if (data.output && Array.isArray(data.output)) {
            const searches = data.output
                .filter((item) => item.type === 'web_search_call')
                .map((item) => `🔍 ${(item.action && item.action.query) || 'Searching...'}`);
            if (searches.length > 0) {
                figma.ui.postMessage({
                    type: 'research-response',
                    data: `🔍 Deep research in progress...\n\n${searches.slice(-5).join('\n')}\n\n⏳ Please wait...`
                });
            }
        }
        // Wait 5 seconds before next poll
        await new Promise(resolve => setTimeout(resolve, 5000));
        pollCount++;
    }
    throw new Error('Research timed out after 5 minutes');
}
// ---------- Networking ----------
async function callDeepResearch(prompt) {
    const endpoint = USE_PROXY ? PROXY_ENDPOINT : OPENAI_DEEP_RESEARCH_ENDPOINT;
    const headers = {
        "Content-Type": "application/json",
    };
    // Add auth header only for direct API access
    if (!USE_PROXY) {
        headers["Authorization"] = `Bearer ${OPENAI_API_KEY}`;
    }
    // Update UI to show we're starting
    figma.ui.postMessage({ type: 'research-response', data: '🔍 Starting deep research...' });
    try {
        // Start research in background mode with polling
        const res = await fetch(endpoint, {
            method: "POST",
            headers,
            body: JSON.stringify({
                model: "o3-deep-research-2025-06-26",
                input: prompt,
                stream: false,
                background: true, // Enable background mode for polling
                max_output_tokens: 50000,
                tools: [
                    {
                        type: "web_search_preview"
                    }
                ]
            })
        });
        if (!res.ok) {
            const error = await res.text();
            throw new Error(`OpenAI Deep Research API error ${res.status}: ${error}`);
        }
        const initialResponse = await res.json();
        console.log('Initial response:', initialResponse);
        let data;
        // If we got a response ID and it's in progress, poll for completion
        if (initialResponse.id && (initialResponse.status === 'in_progress' || initialResponse.status === 'pending')) {
            figma.ui.postMessage({
                type: 'research-response',
                data: '🔍 Deep research started!\n⏳ Polling for updates every 5 seconds...'
            });
            data = await pollForResponse(initialResponse.id, headers);
        }
        else {
            // We got an immediate response
            data = initialResponse;
        }
        console.log('Final data:', data);
        // Handle incomplete response
        if (data.status === "incomplete" && data.incomplete_details) {
            if (data.output && Array.isArray(data.output)) {
                const searches = data.output
                    .filter((item) => item.type === 'web_search_call' && item.status === 'completed')
                    .map((item) => `🔍 Searched: "${(item.action && item.action.query) || 'web search'}"`)
                    .join('\n');
                return `Research incomplete (${data.incomplete_details.reason}). The AI performed these searches:\n\n${searches}\n\nPlease try with a more specific query or shorter research topic.`;
            }
        }
        // Look for text content in various places
        if (data.output && Array.isArray(data.output)) {
            const textResponse = data.output.find((item) => item.type === 'text' || item.type === 'message');
            if (textResponse && textResponse.content) {
                return textResponse.content;
            }
        }
        if (data.response && data.response.content) {
            return data.response.content;
        }
        else if (data.content) {
            return data.content;
        }
        else if (data.text && typeof data.text === 'string') {
            return data.text;
        }
        // If no content found, return the full response for debugging
        return `Deep Research completed.\n\nFull response:\n${JSON.stringify(data, null, 2)}`;
    }
    catch (error) {
        console.error('Error in callDeepResearch:', error);
        throw error;
    }
}
// ---------- Message handling ----------
figma.ui.onmessage = async (msg) => {
    console.log('Received message from UI:', msg);
    try {
        if (msg.type === 'research-request') {
            // Call deep research (no streaming in Figma)
            const output = await callDeepResearch(msg.prompt);
            // Ensure we're sending a string, not an object
            const responseText = typeof output === 'string' ? output : JSON.stringify(output, null, 2);
            figma.ui.postMessage({ type: 'research-response', data: responseText });
            // Optional: stash for quick insertion as a TEXT node near the UI
            if (lastContainer) {
                const snippetText = responseText.slice(0, 500);
                const t = await createText(snippetText); // snippet
                lastContainer.appendChild(t);
            }
        }
        if (msg.type === 'build-ui') {
            const tokens = parseDSL(msg.spec);
            lastContainer = await buildUI(tokens);
            // Wire “button actions” to research refine
            // Buttons with action:researchRefine will trigger reading inputs + sending to UI to prompt resend
            for (const child of lastContainer.children) {
                if (child.getPluginData('type') === 'BUTTON' && child.getPluginData('action') === 'researchRefine') {
                    // We can’t add real JS event handlers on canvas nodes.
                    // Instead, we instruct the user: select the button and run the plugin again → it detects selection.
                    child.setPluginData('hint', 'Select this button and re-run plugin to submit inputs.');
                }
            }
        }
    }
    catch (e) {
        figma.ui.postMessage({ type: 'error', message: (e && e.message) || String(e) });
    }
};
// If the user selects a generated button and re-runs the plugin, interpret it:
(async function onRerun() {
    const sel = figma.currentPage.selection[0];
    if (sel && sel.type === 'FRAME' && sel.getPluginData('type') === 'BUTTON') {
        const container = lastContainer || sel.parent;
        if (container && container.type === 'FRAME') {
            const inputs = readInputs(container);
            const synthesizedPrompt = `Refine research with these inputs:
${Object.entries(inputs).map(([k, v]) => `- ${k}: ${v}`).join('\n')}
Please return updated insights and any missing data questions.`;
            try {
                const out = await callDeepResearch(synthesizedPrompt);
                figma.ui.postMessage({ type: 'research-response', data: out });
                // Drop latest result as a text block under the container
                const t = await createText(out.slice(0, 1200));
                container.appendChild(t);
            }
            catch (e) {
                figma.ui.postMessage({ type: 'error', message: (e && e.message) || String(e) });
            }
        }
    }
})();
