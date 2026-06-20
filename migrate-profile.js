const fs = require('fs');

const indexTsPath = 'src/api/index.ts';
let code = fs.readFileSync(indexTsPath, 'utf8');

// 1. Extract parseValidity and generateProfileScript functions
const parseValidityMatch = code.match(/const parseValidity = \([\s\S]*?\n};\n\n/);
const generateProfileScriptMatch = code.match(/export const generateProfileScript = \([\s\S]*?\n};\n\n/);

const parseValidityStr = parseValidityMatch ? parseValidityMatch[0].replace('const parseValidity =', 'const parseValidity =') : '';
const generateScriptStr = generateProfileScriptMatch ? generateProfileScriptMatch[0].replace('export const generateProfileScript', 'const generateProfileScript') : '';

// 2. Remove them from index.ts
code = code.replace(parseValidityStr, '');
code = code.replace(generateProfileScriptMatch ? generateProfileScriptMatch[0] : '', '');

// 3. Update createProfileAPI in index.ts
const newCreateProfileAPI = `export const createProfileAPI = async (name: string, validity: string, limitMB?: number, isUnlimited?: boolean, printLabel?: string) => {
  const routerId = await getSelectedRouterId();
  if (!routerId) throw new Error("No router selected");
  const baseUrl = \`\${SERVER_URL}/api/routers/\${routerId}\`;
  const headers = { 'Content-Type': 'application/json' };

  const res = await fetch(\`\${baseUrl}/profiles/add\`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ name, validity, limitMB, isUnlimited, printLabel })
  });

  if (!res.ok) {
    const txt = await res.text();
    console.error("CREATE_PROFILE_ERROR_BODY:", txt);
    throw new Error(\`Failed to create profile (\${res.status}): \${txt.substring(0, 100)}\`);
  }
};
`;

code = code.replace(/export const createProfileAPI = async \([\s\S]*?\n};\n/, newCreateProfileAPI);

fs.writeFileSync(indexTsPath, code);

// 4. Update hotspot.js
const hotspotJsPath = '../Mk-server/routes/hotspot.js';
let hotspotCode = fs.readFileSync(hotspotJsPath, 'utf8');

const newEndpoint = `
// POST Profile (Create with Script Generation)
router.post('/routers/:id/profiles/add', async (req, res) => {
    const { name, validity, limitMB, isUnlimited, printLabel } = req.body;
    const routerConfig = findRouter(req.params.id);
    if (!routerConfig) return res.status(404).json({ error: 'Router not found' });
    const auth = 'Basic ' + Buffer.from(\`\${routerConfig.user}:\${routerConfig.password}\`).toString('base64');
    const baseUrl = \`http://\${routerConfig.host}/rest\`;

${parseValidityStr}
${generateScriptStr}

    try {
        const parts = [];
        if (limitMB !== undefined && limitMB > 0) parts.push(\`LIMIT:\${limitMB}\`);
        if (isUnlimited) parts.push(\`END_BY_USAGE:true\`);
        if (printLabel && printLabel.trim()) parts.push(\`PRINT_LABEL:\${printLabel.trim()}\`);

        const metadataComment = parts.length > 0 ? \`#METADATA:\${parts.join('|')}\\r\\n\` : '';
        const script = metadataComment + (isUnlimited ? '' : generateProfileScript(validity));

        const body = { name, "shared-users": "1" };
        if (script) body["on-login"] = script;

        const addRes = await fetch(\`\${baseUrl}/ip/hotspot/user/profile/add\`, {
            method: 'POST',
            headers: { 'Authorization': auth, 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        if (!addRes.ok) {
            const txt = await addRes.text();
            throw new Error(\`Router returned error: \${txt}\`);
        }
        res.json(await addRes.json());
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

`;

hotspotCode = hotspotCode.replace('module.exports = router;', newEndpoint + 'module.exports = router;');
fs.writeFileSync(hotspotJsPath, hotspotCode);

console.log("Migration script executed successfully!");
