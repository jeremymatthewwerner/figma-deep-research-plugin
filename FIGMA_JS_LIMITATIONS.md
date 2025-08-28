# Figma JavaScript Environment Limitations

## IMPORTANT: Always avoid these modern JavaScript features in Figma plugins:

### 1. **Nullish Coalescing Operator (`??`)**
❌ **Don't use:** `value ?? defaultValue`
✅ **Use instead:** `value !== null && value !== undefined ? value : defaultValue`
✅ **Or simply:** `value || defaultValue` (if falsy values are OK)

### 2. **Optional Chaining (`?.`)**
❌ **Don't use:** `obj?.property`, `obj?.method()`
✅ **Use instead:** `obj && obj.property`, `obj && obj.method && obj.method()`

### 3. **Private Class Fields (`#`)**
❌ **Don't use:** `#privateField`
✅ **Use instead:** `_privateField` (convention) or closures

### 4. **Logical Assignment Operators**
❌ **Don't use:** `x ||= y`, `x &&= y`, `x ??= y`
✅ **Use instead:** `x = x || y`, `x = x && y`

### 5. **Numeric Separators**
❌ **Don't use:** `1_000_000`
✅ **Use instead:** `1000000`

### 6. **BigInt**
❌ **Don't use:** `123n`
✅ **Use instead:** Regular numbers (be aware of precision limits)

### 7. **TextDecoder/TextEncoder**
❌ **Don't use:** `new TextDecoder()`, `new TextEncoder()`
✅ **Use instead:** Native string methods or work with text responses directly

### 8. **Streaming APIs**
❌ **Don't use:** `ReadableStream`, `response.body.getReader()`
✅ **Use instead:** `response.text()` or `response.json()`

### 9. **Global Object**
❌ **Don't use:** `global`, `globalThis`
✅ **Use instead:** Feature detection with `window`, `self`, or `this`

## General Rules:
- Target ES2015/ES6 compatibility
- Avoid features introduced after 2015-2016
- Test in Figma regularly, not just in browser
- When in doubt, use older syntax

## TypeScript Compilation:
Ensure tsconfig.json targets appropriate version:
```json
{
  "compilerOptions": {
    "target": "ES2015", // or "ES6"
    "lib": ["ES2015", "DOM"]
  }
}
```