const fs = require('fs');

let code = fs.readFileSync('src/api/index.ts', 'utf8');

// 1. Remove Buffer import
code = code.replace("import { Buffer } from 'buffer';\n", '');

// 2. Remove btoa and chars
code = code.replace(/const chars = [^;]+;\nconst btoa = [\s\S]*?return output;\n};\n\n/, '');

// 3. Remove getAuthHeaders
code = code.replace(/const getAuthHeaders = [\s\S]*?};\n\n/, '');

// 4. Remove getBaseUrl
code = code.replace(/const getBaseUrl = [\s\S]*?};\n\n/, '');

// 5. Replace setup lines in all API functions
const setupRegex = /const baseUrl = await getBaseUrl\(\);\s*const headers = await getAuthHeaders\(\);/g;
const replacement = `const routerId = await getSelectedRouterId();
  if (!routerId) throw new Error("No router selected");
  const baseUrl = \`\${SERVER_URL}/api/routers/\${routerId}\`;
  const headers = { 'Content-Type': 'application/json' };`;

code = code.replace(setupRegex, replacement);

fs.writeFileSync('src/api/index.ts', code);
console.log("Refactoring complete!");
