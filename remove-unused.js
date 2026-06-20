const fs = require('fs');

let apiCode = fs.readFileSync('src/api/index.ts', 'utf8');

const apisToRemove = [
  'fetchInterfacesAPI',
  'fetchHotspotServerProfilesAPI',
  'createHotspotServerProfileAPI',
  'fetchSystemResourcesAPI',
  'fetchSystemHealthAPI',
  'fetchWireguardInterfacesAPI',
  'fetchSystemCloudAPI',
  'fetchHotspotServersAPI',
  'getProfileNamesAPI'
];

for (const api of apisToRemove) {
  // Simple regex to match: export const fetchInterfacesAPI = async ... };
  // It stops when it encounters the next export, or EOF.
  // We'll use a regex that matches `export const ${api}` up to the FIRST `export const` or end of string.
  // But that could be tricky. Better to split by `export const `
}

const parts = apiCode.split(/^export const /m);
let newApiCode = parts[0];

for (let i = 1; i < parts.length; i++) {
  let skip = false;
  for (const api of apisToRemove) {
    if (parts[i].startsWith(api)) {
      skip = true;
      break;
    }
  }
  if (!skip) {
    newApiCode += 'export const ' + parts[i];
  }
}

fs.writeFileSync('src/api/index.ts', newApiCode);

let clientCode = fs.readFileSync('src/components/ClientLayout.tsx', 'utf8');

// Remove imports
clientCode = clientCode.replace(/fetchSystemResourcesAPI,\s*/g, '');
clientCode = clientCode.replace(/fetchSystemHealthAPI,\s*/g, '');

// Remove usage in checkStatus
clientCode = clientCode.replace(/const \[res, h, active\] = await Promise\.all\(\[\n\s*fetchSystemResourcesAPI\(\),\n\s*fetchSystemHealthAPI\(\),\n\s*fetchActiveSessionsAPI\(\)\.catch\(\(\) => \[\]\)\n\s*\]\);\n\s*setResources\(res\);\n\s*setHealth\(h\);\n\s*setOnlineCount\(Array\.isArray\(active\) \? active\.length : 0\);/g, 
  `const active = await fetchActiveSessionsAPI().catch(() => []);\n        setOnlineCount(Array.isArray(active) ? active.length : 0);`);

// Do it again for connectRouter
clientCode = clientCode.replace(/const \[res, h, active\] = await Promise\.all\(\[\n\s*fetchSystemResourcesAPI\(\),\n\s*fetchSystemHealthAPI\(\),\n\s*fetchActiveSessionsAPI\(\)\.catch\(\(\) => \[\]\)\n\s*\]\);\n\s*setResources\(res\);\n\s*setHealth\(h\);\n\s*setOnlineCount\(Array\.isArray\(active\) \? active\.length : 0\);/g, 
  `const active = await fetchActiveSessionsAPI().catch(() => []);\n        setOnlineCount(Array.isArray(active) ? active.length : 0);`);

fs.writeFileSync('src/components/ClientLayout.tsx', clientCode);
console.log('Removed unused APIs safely!');
