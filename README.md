# Deep Research Figma Plugin

A Figma plugin that integrates OpenAI's Deep Research API to help designers conduct AI-powered research and dynamically generate UI components based on research insights.

## Features

- 🔍 **AI-Powered Research**: Connect to OpenAI's Deep Research API for comprehensive web research
- 🎨 **Dynamic UI Generation**: Create Figma components using a simple DSL (Domain Specific Language)
- 🔄 **Interactive Refinement**: Generate UI forms to collect input and refine research queries
- 📊 **Real-time Updates**: See research progress with polling-based status updates

## Setup

1. Clone this repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure your OpenAI API key:
   - Option 1: Direct API (not recommended for production)
     - Edit `src/plugin.ts` and replace `YOUR_OPENAI_API_KEY` with your actual API key
   - Option 2: Cloudflare Worker proxy (recommended)
     - Deploy the proxy using instructions in `DEPLOY_PROXY.md`
     - Update `PROXY_ENDPOINT` in `src/plugin.ts`
     - Set `USE_PROXY = true`

4. Build the plugin:
   ```bash
   npm run build
   ```

5. Load in Figma:
   - Open Figma Desktop
   - Go to Plugins → Development → Import plugin from manifest
   - Select the `manifest.json` file from this directory

## Usage

### Research Mode
1. Enter your research query in the text area
2. Click "Make Prompt" to preview the AI prompt
3. Click "Send to Deep Research" to start the research
4. Wait for results (may take 1-3 minutes)

### UI Generation
Use the DSL to describe UI components:

```
FRAME title:'My UI' layout:vertical gap:12 padding:16
TEXT 'Welcome to my app'
INPUT id:username label:'Username'
INPUT id:email label:'Email'
BUTTON id:submit label:'Submit' action:researchRefine
```

Click "Build UI in Figma" to generate the components.

## DSL Reference

- `FRAME`: Container with layout options
  - `title`: Frame name
  - `layout`: vertical or horizontal
  - `gap`: Spacing between items
  - `padding`: Inner padding

- `TEXT`: Text element
  - First argument: Text content
  - `size`: Font size
  - `bold`: true/false

- `INPUT`: Input field
  - `id`: Unique identifier (required)
  - `label`: Display label

- `BUTTON`: Button element
  - `id`: Unique identifier (required)
  - `label`: Button text (required)
  - `action`: Optional action (e.g., 'researchRefine')

## Development

- `npm run dev`: Watch mode for development
- `npm run build`: Build for production

## Security Notes

- Never commit API keys to version control
- Use the Cloudflare Worker proxy for production deployments
- See `FIGMA_JS_LIMITATIONS.md` for Figma environment constraints

## Architecture

- `src/plugin.ts`: Main plugin logic
- `ui.html`: Plugin UI interface
- `manifest.json`: Figma plugin configuration
- `openai-proxy-worker.js`: Cloudflare Worker for secure API access

## License

MIT