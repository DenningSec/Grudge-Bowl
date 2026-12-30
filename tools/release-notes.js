// node tools/release-notes.js : prints the CHANGELOG.md section for the number in VERSION.
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
const version = fs.readFileSync(path.join(root, "VERSION"), "utf8").trim();
const part = fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8").split(/^## /m).find(s => s.startsWith(`[${version}]`));
if (!part) { console.error("CHANGELOG.md has no section for " + version); process.exit(1); }
console.log(part.slice(part.indexOf("\n") + 1).trim());
