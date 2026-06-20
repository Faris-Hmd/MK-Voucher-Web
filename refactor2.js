const fs = require('fs');

let code = fs.readFileSync('src/api/index.ts', 'utf8');

// Replace proxy REST paths with the new dedicated Mikrotik paths

const replacements = {
  '/rest/ip/hotspot/user/profile/remove': '/hotspot/profiles/remove',
  '/rest/ip/hotspot/user/profile/set': '/hotspot/profiles/set',
  '/rest/ip/hotspot/user/profile': '/hotspot/profiles',
  
  '/rest/ip/hotspot/profile/add': '/hotspot/server-profiles/add',
  '/rest/ip/hotspot/profile': '/hotspot/server-profiles',
  
  '/rest/ip/hotspot/host': '/hotspot/hosts',
  '/rest/ip/hotspot': '/hotspot/servers',
  
  '/rest/interface/wireguard': '/interfaces/wireguard',
  '/rest/interface': '/interfaces',
  
  '/rest/ip/dhcp-server/lease': '/dhcp/leases',
  
  '/rest/system/resource': '/system/resource',
  '/rest/system/health': '/system/health',
  '/rest/system/scheduler': '/system/scheduler',
  '/rest/system/clock': '/system/clock',
  '/rest/system/cloud': '/system/cloud',
};

for (const [oldPath, newPath] of Object.entries(replacements)) {
  code = code.split(oldPath).join(newPath);
}

fs.writeFileSync('src/api/index.ts', code);
console.log("Refactoring complete!");
