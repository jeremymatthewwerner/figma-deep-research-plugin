# Copilot Instructions for Deep Research Figma Plugin

<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->

## Project Overview
This is a Figma plugin that enables deep research functionality with dynamic UI generation. The plugin uses TypeScript and compiles to JavaScript for Figma's plugin environment.

## Key Features
- **Dynamic UI Generation**: Uses a custom DSL (Domain Specific Language) to create UI components
- **Deep Research Integration**: Connects to external research APIs
- **Interactive Components**: Creates buttons, inputs, and text elements that can be manipulated
- **Auto-layout Support**: Automatically arranges UI components with proper spacing and styling

## Architecture
- `src/plugin.ts`: Main plugin logic that runs in Figma's sandbox environment
- `ui.html`: Plugin UI that appears in the Figma interface
- `manifest.json`: Plugin configuration and metadata
- TypeScript compiles to `plugin.js` for execution

## Development Guidelines
1. Always use TypeScript for type safety
2. Follow Figma's plugin API best practices
3. Use the existing DSL parsing system for UI generation
4. Maintain consistent styling with the setAutoLayout helper
5. Handle errors gracefully and provide user feedback

## Important Notes
- The plugin requires network access for deep research functionality
- UI interactions use a select-and-run pattern rather than traditional event handlers
- Font loading is handled asynchronously with Inter font family
- Input values are stored and retrieved using plugin data APIs

## Testing
- Compile TypeScript with `npx tsc`
- Test in Figma by importing the plugin in development mode
- Verify network requests work with your research endpoint
